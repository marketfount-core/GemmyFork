from sqlalchemy.orm import Session
from . import models
import uuid

# --- Custom Exceptions ---
# We use custom exceptions so our endpoint can catch them
# and return a proper HTTP error to the user.

class InsufficientCreditsError(Exception):
    """Raised when a user does not have enough available credits."""
    pass

class CreditReservationError(Exception):
    """Raised when credits cannot be finalized or refunded."""
    pass


def reserve_credits(db: Session, user_id: uuid.UUID, app_id: uuid.UUID) -> int:
    """
    Atomically reserves credits for a job.
    Moves credits from 'available' to 'pending'.
    
    Returns:
        The integer cost of the app.
        
    Raises:
        InsufficientCreditsError: If the user's balance is too low.
        Exception: For any other database error.
    """
    try:
        # 1. Lock the user row for this transaction to prevent race conditions.
        # 'with_for_update=True' tells the DB "I am about to update this,
        # don't let anyone else touch it until I'm done."
        user = db.query(models.User).filter(models.User.id == user_id).with_for_update().one()
        
        # 2. Get the app's cost
        app = db.query(models.App).filter(models.App.id == app_id).one_or_none()
        if not app:
            raise ValueError(f"App with id {app_id} not found.")
            
        cost = app.silver_credits_per_run
        
        # 3. Check the balance
        if user.silver_credits_available < cost:
            raise InsufficientCreditsError("You do not have enough Silver Credits to run this app.")
            
        # 4. Perform the atomic update
        user.silver_credits_available -= cost
        user.silver_credits_pending += cost
        
        db.add(user)
        db.commit()
        db.refresh(user)
        
        return cost
        
    except Exception as e:
        # If anything fails (balance check, DB error), roll back the transaction.
        db.rollback()
        # Re-raise the exception to be handled by the caller.
        raise e

def finalize_credits(db: Session, user_id: uuid.UUID, cost: int):
    """
    Atomically finalizes a transaction after a SUCCESSFUL job.
    Deducts credits from the 'pending' balance.
    """
    try:
        user = db.query(models.User).filter(models.User.id == user_id).with_for_update().one()
        
        if user.silver_credits_pending < cost:
            # This should ideally never happen, but we check just in case.
            raise CreditReservationError("Pending balance is less than job cost. Cannot finalize.")
            
        user.silver_credits_pending -= cost
        
        db.add(user)
        db.commit()
        
    except Exception as e:
        db.rollback()
        raise e # Let the Celery task log this error

def refund_credits(db: Session, user_id: uuid.UUID, cost: int):
    """
    Atomically refunds credits after a FAILED job.
    Moves credits from 'pending' back to 'available'.
    """
    try:
        user = db.query(models.User).filter(models.User.id == user_id).with_for_update().one()

        if user.silver_credits_pending < cost:
            # This should also never happen.
            raise CreditReservationError("Pending balance is less than job cost. Cannot refund.")

        user.silver_credits_pending -= cost
        user.silver_credits_available += cost
        
        db.add(user)
        db.commit()

    except Exception as e:
        db.rollback()
        raise e # Let the Celery task log this error