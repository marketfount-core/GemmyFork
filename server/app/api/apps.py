import logging
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from celery.result import AsyncResult

from .. import crud, schemas, models, services
from ..database import get_db
from ..dependencies import get_current_user
from ..config import settings
from ..tasks import run_lead_profiler_task, simple_test_task
from ..celery_app import celery as celery_app

router = APIRouter()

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
        cost = services.reserve_credits(db=db, user_id=current_user.id, app_id=app.id)
    except services.InsufficientCreditsError as e:
        raise HTTPException(status_code=402, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reserving credits: {e}")

    task = run_lead_profiler_task.delay(
        user_id_str=str(current_user.id),
        lead_full_name=request.lead_full_name,
        company=request.company,
        cost=cost
    )
    
    return schemas.TaskResponse(job_id=task.id, status="Queued")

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
    task = simple_test_task.delay(request.x, request.y)
    return schemas.TaskResponse(job_id=task.id, status="Queued")