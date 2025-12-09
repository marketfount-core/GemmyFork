import logging
import json
from fastapi import APIRouter, HTTPException, Request, Depends, status
from sqlalchemy.orm import Session
from ..database import get_db
from .. import crud, models
from ..redis_client import redis_client
from ..utils.security_utils import verify_hmac_signature
from ..celery_app import celery

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/api/callbacks/{job_id}", tags=["Partners"])
async def partner_callback(job_id: str, request: Request, db: Session = Depends(get_db)):
    """
    Receives the finished result from a Partner's automation.
    Verifies signature, commits credits, records ledger, and updates Celery state.
    """
    # 1. Retrieve Job Metadata from Redis
    meta_json = redis_client.get(f"job_meta:{job_id}")
    if not meta_json:
        logger.warning(f"Callback received for unknown or expired job: {job_id}")
        raise HTTPException(status_code=404, detail="Job not found or expired")
    
    meta = json.loads(meta_json)
    
    # 2. Get Payload & Signature
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON")
        
    signature = request.headers.get("X-MarketFount-Signature")
    
    # 3. Verify Signature (Security Gate)
    if not verify_hmac_signature(meta['secret'], payload, signature):
        logger.error(f"Invalid signature for job {job_id}")
        raise HTTPException(status_code=403, detail="Invalid signature")

    # 4. Process Result
    app_status = payload.get("status")
    result_data = payload.get("result")
    
    if app_status == "success":
        # A. Commit Credits (Charge User)
        crud.commit_credits(db, meta['user_id'], meta['cost'])
        
        # B. Record Ledger Entry (Pay Partner)
        # Calculate splits (e.g. 10% platform fee)
        # Note: We store values in 'credits' for now.
        gross = meta['cost']
        fee = int(gross * 0.10) # 10% Fee
        net = gross - fee
        
        ledger_entry = models.PartnerLedger(
            partner_id=meta['partner_id'],
            job_id=job_id,
            app_id=meta['app_id'],
            gross_credits=gross,
            marketfount_fee_credits=fee,
            net_partner_credits=net
        )
        db.add(ledger_entry)
        db.commit()
        
        # C. Wake Up Client (Update Celery State)
        # We manually write the SUCCESS state to the Celery backend
        task = celery.AsyncResult(job_id)
        # This is the magic that tells useJobManager "It's done!"
        task.backend.store_result(
            job_id,
            result=result_data,
            state='SUCCESS'
        )
        
    else:
        # Failure Case
        crud.release_pending_credits(db, meta['user_id'], meta['cost'])
        
        task = celery.AsyncResult(job_id)
        task.backend.store_result(
            job_id,
            result=payload.get("error", "Partner job failed"),
            state='FAILED'
        )

    # Cleanup Redis
    redis_client.delete(f"job_meta:{job_id}")
    
    return {"status": "accepted"}