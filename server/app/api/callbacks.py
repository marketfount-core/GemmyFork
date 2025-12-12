import logging
import json
from fastapi import APIRouter, HTTPException, Request, Depends, status
from sqlalchemy.orm import Session
from ..database import get_db
from .. import crud, models
from ..redis_client import redis_client
from ..utils.security_utils import verify_hmac_signature, generate_hmac_signature, verify_timestamp
from ..celery_app import celery

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/api/callbacks/{job_id}", tags=["Partners"])
async def partner_callback(job_id: str, request: Request, db: Session = Depends(get_db)):
    """
    Receives the finished result from a Partner's automation.
    Production Version: Secure, Clean Logging.
    """
    # 1. Retrieve Job Metadata
    meta_json = await redis_client.get(f"job_meta:{job_id}")
    if not meta_json:
        logger.warning(f"Callback received for unknown job: {job_id}")
        raise HTTPException(status_code=404, detail="Job not found or expired")
    
    meta = json.loads(meta_json)
    
    # 2. Get Raw Body & Signature
    try:
        raw_body = await request.body()
        body_bytes = raw_body # Pass raw bytes to verifier (permissive check handles stripping)
        received_signature = request.headers.get("X-MarketFount-Signature")
    except Exception:
        raise HTTPException(status_code=400, detail="Read error")
        
    # 3. Verify Signature (Security Gate)
    # RESTORED: Read secret from Redis/DB metadata
    if not verify_hmac_signature(meta['secret'], body_bytes, received_signature):
        logger.error(f"Invalid signature for job {job_id}")
        raise HTTPException(status_code=403, detail="Invalid signature")

    # 4. Parse JSON
    try:
        payload = json.loads(body_bytes)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON body")

    # --- SECURITY: REPLAY PROTECTION (NEW) ---
    # We verify the timestamp exists and is fresh.
    # Note: Make.com/Partners MUST send a 'timestamp' field in their response JSON.
    req_timestamp = payload.get("timestamp")
    
    if req_timestamp is None:
        # For backward compatibility during migration, we might log a warning instead of failing.
        # But for strict security, we fail.
        logger.warning(f"Job {job_id} rejected: Missing timestamp.")
        raise HTTPException(status_code=400, detail="Missing timestamp in payload")
    
    # Ensure timestamp is a float/int (handle string inputs if necessary)
    try:
        ts_float = float(req_timestamp)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid timestamp format")

    if not verify_timestamp(ts_float):
        logger.warning(f"Job {job_id} rejected: Stale timestamp ({req_timestamp}). Potential Replay Attack.")
        raise HTTPException(status_code=403, detail="Request expired (Replay Protection)")

    # 5. Process Result
    app_status = payload.get("status")
    result_data = payload.get("result")
    
    if app_status == "success":
        crud.commit_credits(db, meta['user_id'], meta['cost'])
        
        # Record Ledger
        gross = meta['cost']
        fee = int(gross * 0.10)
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
        
        # Update Celery
        task = celery.AsyncResult(job_id)
        task.backend.store_result(job_id, result=result_data, state='SUCCESS')
        logger.info(f"Job {job_id} completed successfully via callback.")
        
    else:
        crud.release_pending_credits(db, meta['user_id'], meta['cost'])
        
        task = celery.AsyncResult(job_id)
        task.backend.store_result(
            job_id,
            result=payload.get("error", "Partner job failed"),
            state='FAILED'
        )
        logger.warning(f"Job {job_id} failed via callback.")

    # Cleanup
    await redis_client.delete(f"job_meta:{job_id}")
    
    return {"status": "accepted"}