from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import timedelta

from .. import crud, schemas, models, security
from ..database import get_db
from ..redis_client import add_to_deny_list, is_in_deny_list
from ..config import settings
from ..dependencies import get_current_user

router = APIRouter()

# --- REGISTER ---
@router.post("/users/register", response_model=schemas.UserOut, status_code=status.HTTP_201_CREATED, tags=["Auth"])
def register_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = crud.get_user_by_email(db, email=user.email)
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    return crud.create_user(db, user=user)

# --- LOGIN ---
@router.post("/login", response_model=schemas.Token, tags=["Auth"])
def login_for_access_token(form_data: schemas.UserLogin, db: Session = Depends(get_db)):
    user = crud.get_user_by_email(db, email=form_data.email)
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    token_data = {"sub": str(user.id)}
    access_token = security.create_access_token(data=token_data)
    refresh_token = security.create_refresh_token(data=token_data)
    
    return schemas.Token(access_token=access_token, refresh_token=refresh_token)

# --- REFRESH ---
@router.post("/refresh", response_model=schemas.Token, tags=["Auth"])
async def refresh_access_token(request: schemas.RefreshTokenRequest, db: Session = Depends(get_db)):
    if await is_in_deny_list(request.refresh_token):
        raise HTTPException(status_code=401, detail="Refresh token has already been used")
    
    payload = security.decode_refresh_token(request.refresh_token)
    if payload is None:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token")
        
    user_id = payload.get("sub")
    if not crud.get_user_by_id(db, user_id=user_id):
        raise HTTPException(status_code=401, detail="User not found")
        
    token_data = {"sub": str(user_id)}
    new_access_token = security.create_access_token(data=token_data)
    new_refresh_token = security.create_refresh_token(data=token_data)

    expires_in_seconds = int(timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS).total_seconds())
    await add_to_deny_list(request.refresh_token, expires_in=expires_in_seconds)
    
    return schemas.Token(access_token=new_access_token, refresh_token=new_refresh_token)

# --- USER PROFILE ---
@router.get("/users/me/profile", response_model=schemas.UserProfile, tags=["Users"])
def get_user_profile(current_user: models.User = Depends(get_current_user)):
    return current_user