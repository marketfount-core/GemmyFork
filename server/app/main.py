import logging
from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy.orm import Session
from . import crud, schemas, models, security, services
from .database import engine, get_db
from .redis_client import add_to_deny_list, is_in_deny_list
from datetime import timedelta
from .config import settings
from .tasks import simple_test_task, run_lead_profiler_task # <-- Import test task
from pydantic import BaseModel # <-- Import BaseModel for our response
from .celery_app import celery as celery_app # <-- Import the Celery app instance
from celery.result import AsyncResult # <-- Import Celery's result checker
from .dependencies import get_current_user
from .services import InsufficientCreditsError # <-- Import our custom exception
from fastapi.middleware.cors import CORSMiddleware

# Initialize the FastAPI app
app = FastAPI(
    title="MarketFount Dynamics API",
    description="Backend API for the MarketFount Dynamics desktop application.",
    version="1.0.0"
)

# Define the origins that are allowed to make requests
origins = [
    "http://localhost:5173",  # The default Vite dev server
]

# Add the CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods
    allow_headers=["*"],  # Allow all headers
)

# --- REGISTER ENDPOINT ---

@app.post("/users/register", response_model=schemas.UserOut, status_code=status.HTTP_201_CREATED, tags=["Auth"])
def register_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    """
    Registers a new user.
    """
    # 1. Check if user already exists
    db_user = crud.get_user_by_email(db, email=user.email)
    if db_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    # 2. If not, create the new user
    new_user = crud.create_user(db, user=user)

    # 3. Return the new user's data (will be filtered by UserOut)
    return new_user

# --- LOGIN ENDPOINT ---

@app.post("/login", response_model=schemas.Token, tags=["Auth"])
def login_for_access_token(
    form_data: schemas.UserLogin, 
    db: Session = Depends(get_db)
):
    # 1. Find the user by their email
    user = crud.get_user_by_email(db, email=form_data.email)
    
    # 2. Verify the user exists AND the password is correct
    # We check both in one 'if' to prevent user enumeration attacks.
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            # This header is part of the OAuth2 standard
            headers={"WWW-Authenticate": "Bearer"}, 
        )
        
    # 3. Create the data payload for the tokens
    token_data = {"sub": str(user.id)}
    
    # 4. Generate the tokens using our security functions
    access_token = security.create_access_token(data=token_data)
    refresh_token = security.create_refresh_token(data=token_data)
    
    # 5. Return the tokens in the response
    return schemas.Token(
        access_token=access_token,
        refresh_token=refresh_token
    )

# --- REFRESH ENDPOINT ---
@app.post("/refresh", response_model=schemas.Token, tags=["Auth"])
async def refresh_access_token(
    request: schemas.RefreshTokenRequest,
    db: Session = Depends(get_db)
):
    # --- Pre-flight: Check Deny List First ---
    if await is_in_deny_list(request.refresh_token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token has already been used",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # 1. Decode the refresh token using the REFRESH_SECRET_KEY
    payload = security.decode_refresh_token(request.refresh_token)
    
    if payload is None:
        # This means the token is invalid, expired, or not a refresh token
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    # 2. Verify the user still exists
    user = crud.get_user_by_id(db, user_id=user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    # 3. Issue NEW tokens (Refresh Token Rotation)
    token_data = {"sub": str(user.id)}
    new_access_token = security.create_access_token(data=token_data)
    new_refresh_token = security.create_refresh_token(data=token_data)

    # 4. Add OLD token to deny list
    # We set it to expire when the token was supposed to expire
    expires_in_seconds = int(timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS).total_seconds())
    await add_to_deny_list(request.refresh_token, expires_in=expires_in_seconds)
    
    return schemas.Token(
        access_token=new_access_token,
        refresh_token=new_refresh_token
    )

# --- USER PROFILE (ME) ENDPOINT ---
@app.get("/users/me/profile", response_model=schemas.UserProfile, tags=["Users"])
def get_user_profile(
    current_user: models.User = Depends(get_current_user)
):
    """
    Fetches the profile for the currently authenticated user,
    including their credit balance.
    """
    # FastAPI will automatically filter the 'current_user' object
    # to match the fields defined in the 'schemas.UserProfile' model.
    return current_user

# --- TEST TASK ENDPOINT ---
@app.post("/test-task", response_model=schemas.TaskResponse, status_code=202)
def run_test_task(request: schemas.TaskRequest):
    """
    Enqueues a simple test task.
    Does not wait for the task to finish.
    """
    # 'delay()' is the Celery method to enqueue the task
    task = simple_test_task.delay(request.x, request.y)
    
    # Return the job_id to the client 
    return schemas.TaskResponse(job_id=task.id, status="Queued")

# --- JOB STATUS ENDPOINT ---
@app.get("/api/job/status/{job_id}", response_model=schemas.JobStatusResponse)
def get_job_status(job_id: str):
    """
    Fetches the status and result of a Celery task.
    """
    task_result = AsyncResult(job_id, app=celery_app)
    
    status = task_result.status
    result = None
    
    if task_result.successful():
        status = "SUCCESS" # Use the blueprint's "Success" term
        result = task_result.get()
    elif task_result.failed():
        status = "FAILED"
        # Log the full, detailed error for our own debugging
        logging.error(f"Job {job_id} failed: {task_result.info}")
        # Return a safe, generic message to the client
        result = "Task failed due to an internal error."
    
    return schemas.JobStatusResponse(
        job_id=job_id,
        status=status,
        result=result
    )

# --- ADMIN CREDITS ENDPOINT ---
@app.post("/admin/add-credits", response_model=schemas.AdminCreditResponse)
def add_credits_to_user(
    request: schemas.AdminCreditRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    (DEV ONLY) Adds credits to a user's available balance.
    """
    user = crud.get_user_by_email(db, email=request.email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    user.silver_credits_available += request.amount
    db.add(user)
    db.commit()
    db.refresh(user)
    
    return schemas.AdminCreditResponse(
        email=user.email,
        new_available_balance=user.silver_credits_available
    )

# --- LEAD PROFILER ENDPOINT ---
@app.post("/apps/lead-profiler/run", response_model=schemas.TaskResponse, status_code=202)
def run_lead_profiler(
    request: schemas.LeadProfilerRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Runs the Lead Profiler app.
    1. Authenticates the user.
    2. Atomically reserves credits.
    3. Enqueues the job.
    4. Returns a job_id.
    """
    
    # 1. Find the App to get its cost
    app = db.query(models.App).filter(models.App.id == settings.LEAD_PROFILER_APP_ID).one_or_none()
    if not app:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead Profiler app not found."
        )

    # 2. Atomically reserve credits
    try:
        cost = services.reserve_credits(
            db=db, 
            user_id=current_user.id, 
            app_id=app.id
        )
    except InsufficientCreditsError as e:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An error occurred while reserving credits: {e}"
        )

    # 3. Enqueue the task
    task = run_lead_profiler_task.delay(
        user_id_str=str(current_user.id),
        lead_full_name=request.lead_full_name,
        company=request.company,
        cost=cost
    )
    
    # 4. Return the job_id
    return schemas.TaskResponse(job_id=task.id, status="Queued")

# --- MARKETPLACE ENDPOINT ---
@app.get("/apps/MarketPlace", response_model=schemas.MarketPlaceResponse)
def get_marketplace(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    Fetches the list of all available apps and the user's
    personal app entitlements.
    """
    
    # 1. Fetch all apps from the database
    all_apps = crud.get_all_apps(db)
    
    # 2. Fetch the current user's entitlements
    entitlements = crud.get_user_entitlements(db, user_id=current_user.id)
    
    # 3. Return them in the response model
    return schemas.MarketPlaceResponse(
        all_apps=all_apps,
        user_entitlements=entitlements
    )