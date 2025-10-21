from fastapi import FastAPI, Depends, HTTPException, status
from sqlalchemy.orm import Session
from . import crud, schemas, models
from .database import get_db

# Initialize the FastAPI app
app = FastAPI(
    title="MarketFount Dynamics API",
    description="Backend API for the MarketFount Dynamics desktop application.",
    version="1.0.0"
)

@app.post("/users/register", response_model=schemas.UserOut, status_code=status.HTTP_201_CREATED)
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