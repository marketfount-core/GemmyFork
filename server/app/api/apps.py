import httpx
import logging
import time
import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from celery.result import AsyncResult
from pydantic import BaseModel, HttpUrl
from ..utils.security_utils import generate_hmac_signature
from .. import crud, schemas, models, credit_service
from ..database import get_db
from ..dependencies import get_current_user
from ..config import settings
from ..celery_app import celery as celery_app
from fastapi import Body
from typing import Dict, Any

from ..tasks import run_lead_profiler_task

router = APIRouter()

# --- HELPER PROXY (Dynamic Selects) ---

class HelperProxyRequest(BaseModel):
    app_id: str
    target_url: str
    context: Dict[str, Any] = {} # e.g. { "cookie": "..." }

@router.post("/apps/proxy-helper", tags=["Apps"])
def proxy_app_helper(
    request: HelperProxyRequest,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Proxies a lightweight request to a Partner's Helper Webhook.
    Used for Dynamic Selects (e.g. "Get List of LinkedIn Pages").
    """
    # 1. Verify App & Partner
    app = crud.get_app_by_id(db, request.app_id)
    if not app or not app.partner:
        raise HTTPException(status_code=404, detail="App or Partner not found")

    # 2. Prepare Payload for Partner
    payload = {
        "user_id": str(current_user.id),
        "context": request.context,
        "timestamp": time.time()
    }

    # 3. Sign Request (Security)
    # We use the Partner's Secret so they know this inquiry is authorized by us
    signature = generate_hmac_signature(app.partner.webhook_signing_secret, payload)

    # 4. Forward to Partner
    try:
        with httpx.Client(timeout=5.0) as client:
            response = client.post(
                request.target_url,
                json=payload,
                headers={
                    "X-MarketFount-Signature": signature,
                    "Content-Type": "application/json"
                }
            )
            response.raise_for_status()
            
            # Partner MUST return a list of {label, value}
            return response.json()
            
    except httpx.HTTPStatusError as e:
        # Pass through the partner's error message if possible
        raise HTTPException(status_code=e.response.status_code, detail="Partner helper failed")
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Proxy failed: {e}")

# --- PURCHASE APP (Gold Credits) ---
@router.post("/apps/{app_id}/purchase", status_code=201, tags=["Store"])
def purchase_app(
    app_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Unlocks a Premium App in exchange for Gold Credits.
    Now includes PARTNER LEDGER recording (Fixes "Gold Theft" vulnerability).
    """
    # 1. Get App
    app = crud.get_app_by_id(db, app_id)
    if not app:
        raise HTTPException(status_code=404, detail="App not found")
        
    if app.price_gold <= 0:
        raise HTTPException(status_code=400, detail="This app is free. No purchase required.")

    # 2. Check if already owned
    existing_license = db.query(models.UserAppLicense).filter(
        models.UserAppLicense.user_id == current_user.id,
        models.UserAppLicense.app_id == app.id
    ).first()
    
    if existing_license:
        # Idempotent success: You already own it, no charge.
        return {"status": "success", "message": "Already owned"}

    # 3. Check Balance
    if current_user.gold_credits < app.price_gold:
        raise HTTPException(
            status_code=402, 
            detail=f"Insufficient Gold Credits. Required: {app.price_gold}, Available: {current_user.gold_credits}"
        )

    # 4. Process Transaction (Atomic)
    try:
        # Deduct Gold
        current_user.gold_credits -= app.price_gold
        
        # Issue License
        new_license = models.UserAppLicense(
            user_id=current_user.id,
            app_id=app.id,
            price_paid_gold=app.price_gold
        )
        db.add(new_license)
        
        # --- LEDGER RECORDING ---
        if app.partner_id:
            gross = app.price_gold
            fee = int(gross * 0.10) # 10% Platform Fee
            net = gross - fee
            
            ledger_entry = models.PartnerLedger(
                partner_id=app.partner_id,
                job_id=f"LICENSE-{new_license.id}", # Unique ID for this purchase
                app_id=app.id,
                gross_credits=gross,
                marketfount_fee_credits=fee,
                net_partner_credits=net,
                is_settled=False
            )
            db.add(ledger_entry)
        # ----------------------------------------
        
        db.commit()
        db.refresh(current_user)
        
        return {
            "status": "success", 
            "new_balance": current_user.gold_credits,
            "license_id": str(new_license.id)
        }
        
    except Exception as e:
        db.rollback()
        logging.error(f"Purchase failed for user {current_user.id}: {e}")
        raise HTTPException(status_code=500, detail="Transaction failed")

# --- MARKETPLACE ---
@router.get("/apps/MarketPlace", response_model=schemas.MarketPlaceResponse, tags=["Apps"])
def get_marketplace(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Fetches the list of all available apps and the user's entitlements.
    """
    all_apps = crud.get_all_apps(db)
    entitlements = crud.get_user_entitlements(db, user_id=current_user.id)
    return schemas.MarketPlaceResponse(all_apps=all_apps, user_entitlements=entitlements)

# --- LEAD PROFILER ---
@router.post("/apps/lead-profiler/run", response_model=schemas.TaskResponse, status_code=202, tags=["Apps"])
def run_lead_profiler(
    request: schemas.LeadProfilerRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Runs the Lead Profiler app. Checks credits, reserves them, and enqueues the task.
    """
    app = db.query(models.App).filter(models.App.id == settings.LEAD_PROFILER_APP_ID).one_or_none()
    if not app:
        raise HTTPException(status_code=404, detail="Lead Profiler app not found.")

    try:
        cost = credit_service.reserve_credits(db=db, user_id=current_user.id, app_id=app.id)
    except credit_service.InsufficientCreditsError as e:
        raise HTTPException(status_code=402, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reserving credits: {e}")

    task = run_lead_profiler_task.delay(
        user_id_str=str(current_user.id),
        lead_full_name=request.lead_full_name,
        company=request.company,
        industry=request.industry,
        cost=cost
    )
    
    return schemas.TaskResponse(job_id=task.id, status="Queued")

# --- BACKEND CANCELLATION ---
@router.post("/api/jobs/{job_id}/cancel", response_model=schemas.JobStatusResponse, tags=["Apps"])
def cancel_job(
    job_id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Cancels a running or queued job and refunds credits.
    """
    task_result = AsyncResult(job_id, app=celery_app)
    
    # 1. Check if already done
    if task_result.ready():
        return schemas.JobStatusResponse(
            job_id=job_id, 
            status=task_result.status, 
            result="Cannot cancel: Job already finished."
        )

    # 2. Revoke the task (Kill it)
    task_result.revoke(terminate=True)
    
    # 3. Refund Credits
    REFUND_AMOUNT = 100
    
    try:
        crud.release_pending_credits(db, str(current_user.id), REFUND_AMOUNT)
        logging.info(f"Job {job_id} cancelled. {REFUND_AMOUNT} credits released from pending.")
    except Exception as e:
        logging.error(f"Failed to release credits for job {job_id}: {e}")
    
    return schemas.JobStatusResponse(job_id=job_id, status="CANCELLED", result="Job cancelled by user.")

# --- JOB STATUS ---
@router.get("/api/job/status/{job_id}", response_model=schemas.JobStatusResponse, tags=["Apps"])
def get_job_status(job_id: str):
    """
    Fetches the status and result of a Celery task.
    """
    task_result = AsyncResult(job_id, app=celery_app)
    status_str = task_result.status
    result = None
    
    if task_result.successful():
        status_str = "SUCCESS"
        result = task_result.get()
    elif task_result.failed():
        status_str = "FAILED"
        logging.error(f"Job {job_id} failed: {task_result.info}")
        result = "Task failed due to an internal error."
    
    return schemas.JobStatusResponse(job_id=job_id, status=status_str, result=result)

# --- TEST TASK (Preserved for Dev) ---
@router.post("/test-task", response_model=schemas.TaskResponse, status_code=202, tags=["Apps"])
def run_test_task(request: schemas.TaskRequest):
    from ..tasks import simple_test_task # Import here to avoid circular
    task = simple_test_task.delay(request.x, request.y)
    return schemas.TaskResponse(job_id=task.id, status="Queued")

# --- GENERIC PARTNER DISPATCHER ---

def validate_dispatch_inputs(app_ui_def: dict, inputs: dict):
    """
    Security check for partner payloads.
    1. Size Limit (Prevent DoS)
    2. Schema Validation (Prevent garbage data)
    """
    # 1. Size Check (100KB Limit)
    try:
        input_str = json.dumps(inputs)
        if len(input_str.encode('utf-8')) > 102400: # 100KB
            raise HTTPException(status_code=413, detail="Payload too large (Max 100KB). Use File Inputs for large data.")
    except TypeError:
        raise HTTPException(status_code=400, detail="Invalid input format.")

    # 2. Schema Check
    if not app_ui_def:
        return # Legacy apps or no schema defined
        
    defined_inputs = app_ui_def.get('inputs', [])
    for inp in defined_inputs:
        key = inp.get('key')
        required = inp.get('required', False)
        
        if required and key not in inputs:
             raise HTTPException(status_code=400, detail=f"Missing required input field: '{key}'")

@router.post("/apps/dispatch/{app_id}", response_model=schemas.TaskResponse, tags=["Apps"])
def dispatch_partner_app(
    app_id: str,
    inputs: Dict[str, Any], # Accepts dynamic JSON payload
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    The Universal Socket. 
    Client sends Inputs -> Server relays to Partner via Webhook.
    Now secured with Input Validation and Payload Limits.
    """
    # 1. Get App Configuration
    app = crud.get_app_by_id(db, app_id)
    if not app:
        raise HTTPException(status_code=404, detail="App not found")
        
    if not app.partner_id or not app.webhook_url:
        raise HTTPException(status_code=400, detail="This is not a configured Partner App.")

    # --- SECURITY: INPUT VALIDATION ---
    validate_dispatch_inputs(app.ui_definition, inputs)
    # ----------------------------------

    # 2. Check & Reserve Silver Credits
    cost = app.silver_credits_per_run
    
    try:
        credit_service.reserve_credits(db, current_user.id, app.id)
    except credit_service.InsufficientCreditsError as e:
        raise HTTPException(status_code=402, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reserving credits: {e}")

    # 3. Dispatch the Proxy Task
    from ..tasks import run_webhook_app_task
    
    task = run_webhook_app_task.delay(
        user_id_str=str(current_user.id),
        app_id_str=str(app.id),
        inputs=inputs,
        cost=cost
    )
    
    return schemas.TaskResponse(job_id=task.id, status="Queued")