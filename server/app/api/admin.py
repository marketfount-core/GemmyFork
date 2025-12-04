from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import crud, schemas, models
from ..database import get_db
from ..dependencies import get_current_user

router = APIRouter()

@router.post("/admin/add-credits", response_model=schemas.AdminCreditResponse, tags=["Admin"])
def add_credits_to_user(
    request: schemas.AdminCreditRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """
    (DEV ONLY) Adds credits to a user's available balance.
    """
    # TODO: Implement true Admin Role check here in the next phase
    user = crud.get_user_by_email(db, email=request.email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    user.silver_credits_available += request.amount
    db.add(user)
    db.commit()
    db.refresh(user)
    
    return schemas.AdminCreditResponse(
        email=user.email,
        new_available_balance=user.silver_credits_available
    )

@router.post("/admin/reset-pending", tags=["Admin"])
def reset_pending_credits(email: str, db: Session = Depends(get_db)):
    user = crud.get_user_by_email(db, email)
    if user:
        user.silver_credits_pending = 0
        db.commit()
    return {"status": "reset"}