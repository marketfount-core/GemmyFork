from sqlalchemy.orm import Session
from . import models, schemas, security
from sqlalchemy.exc import IntegrityError
from .models import App, UserAppEntitlement
from typing import List
import uuid

def get_user_by_email(db: Session, email: str) -> models.User | None:
    """
    Fetches a single user by their email address.
    """
    return db.query(models.User).filter(models.User.email == email).first()

def create_user(db: Session, user: schemas.UserCreate) -> models.User:
    """
    Creates a new user in the database.
    Also grants entitlement to the default 'Lead Profiler' app.
    """
    # Hash the password before storing it
    hashed_password = security.get_password_hash(user.password)

    # Create a new User model instance
    db_user = models.User(
        email=user.email,
        hashed_password=hashed_password,
        
        # Initialize new users with starting credits.
        # These columns are in our 'users' table schema. 
        silver_credits_available=1000,  # Default starting balance
        silver_credits_pending=0
    )

    # Add to the session, commit, and refresh
    db.add(db_user)
    db.commit()
    db.refresh(db_user)

    # --- Grant default app entitlement ---
    try:
        # Find the Lead Profiler app
        lead_profiler_app = db.query(App).filter(App.name == "Lead Profiler").one_or_none()
        
        if lead_profiler_app:
            # Create the entitlement
            new_entitlement = UserAppEntitlement(
                user_id=db_user.id,
                app_id=lead_profiler_app.id
            )
            db.add(new_entitlement)
            db.commit()
            print(f"Successfully granted 'Lead Profiler' entitlement to new user {db_user.email}")
        else:
            # This is a server-level warning if the app wasn't seeded
            print("WARNING: 'Lead Profiler' app not found. Could not grant entitlement.")
            
    except Exception as e:
        # We don't want to fail the user creation if this part fails,
        # so we just log the error.
        print(f"ERROR: Could not grant 'Lead Profiler' entitlement: {e}")
        # Rollback the entitlement attempt, but the user is already created.
        db.rollback()
    return db_user

# --- Find a User by their ID --- 
def get_user_by_id(db: Session, user_id: str) -> models.User | None:
    """
    Fetches a single user by their ID.
    The ID is expected as a string and will be converted to UUID.
    """
    try:
        # Convert string ID to UUID object for querying
        user_uuid = uuid.UUID(user_id) 
        return db.query(models.User).filter(models.User.id == user_uuid).first()
    except ValueError:
        # Handle cases where the string is not a valid UUID
        return None

# --- USER APP ENTITLEMENT FUNCTIONS ---
def get_all_apps(db: Session) -> List[models.App]:
    """
    Fetches all apps from the database.
    """
    return db.query(models.App).all()

def get_user_entitlements(db: Session, user_id: uuid.UUID) -> List[uuid.UUID]:
    """
    Fetches a list of app_ids that the user is entitled to.
    """
    # Query for the app_id column from the entitlements table
    entitlement_rows = db.query(models.UserAppEntitlement.app_id).filter(
        models.UserAppEntitlement.user_id == user_id
    ).all()
    
    # The query returns a list of tuples, e.g., [(uuid1,), (uuid2,)]
    # We flatten this into a simple list: [uuid1, uuid2]
    return [entitlement[0] for entitlement in entitlement_rows]

# --- ADD CREDITS FUNCTION ---
def add_credits_to_user(db: Session, user_id: str, amount: int):
    """
    Atomically adds a specified amount of credits to a user's
    'silver_credits_available' balance.
    
    This uses a 'SELECT ... FOR UPDATE' to lock the user row,
    preventing race conditions.
    """
    if amount <= 0:
        raise ValueError("Amount to add must be positive.")
    
    try:
        # 1. Begin a transaction (though FastAPI's Depends(get_db) helps)
        # 2. Get the user and lock the row
        user = db.query(models.User).filter(models.User.id == user_id).with_for_update().one_or_none()
        
        if not user:
            raise ValueError(f"User with id {user_id} not found.")
            
        # 3. Perform the update
        user.silver_credits_available += amount
        
        # 4. Add to session and commit
        db.add(user)
        db.commit()
        
        # 5. Refresh to get the updated state (optional but good)
        db.refresh(user)
        
        return user
        
    except Exception as e:
        # 6. Rollback in case of any error
        db.rollback()
        logging.error(f"Error in add_credits_to_user for {user_id}: {e}")
        raise e
    
# --- RELEASE PENDING CREDITS ---    
def release_pending_credits(db: Session, user_id: str, amount: int):
    """
    Atomically moves credits from 'pending' back to 'available'.
    Used when a job is cancelled or fails.
    """
    if amount <= 0:
        raise ValueError("Amount must be positive.")

    try:
        user = db.query(models.User).filter(models.User.id == user_id).with_for_update().one_or_none()
        
        if not user:
            raise ValueError(f"User {user_id} not found.")
            
        # Ensure we don't reduce pending below zero (sanity check)
        if user.silver_credits_pending < amount:
            # This logic corrects "drift" if it happens, but ideally shouldn't be reached
            amount = user.silver_credits_pending 
            
        user.silver_credits_pending -= amount
        user.silver_credits_available += amount
        
        db.add(user)
        db.commit()
        db.refresh(user)
        return user
        
    except Exception as e:
        db.rollback()
        raise e
    
def commit_credits(db: Session, user_id: str, amount: int):
    """
    Finalizes a transaction: Removes credits from 'pending'.
    (They were already removed from 'available' during reservation).
    """
    try:
        user = db.query(models.User).filter(models.User.id == user_id).with_for_update().one_or_none()
        if not user:
            raise ValueError(f"User {user_id} not found.")
            
        # We just decrement pending. Available was already decremented at start.
        if user.silver_credits_pending < amount:
             user.silver_credits_pending = 0 # Safety clamp
        else:
             user.silver_credits_pending -= amount
             
        db.add(user)
        db.commit()
        db.refresh(user)
        return user
    except Exception as e:
        db.rollback()
        raise e
    
def add_gold_credits_to_user(db: Session, user_id: str, amount: int):
    """
    Atomically adds Gold Credits (Licenses) to a user's balance.
    """
    if amount <= 0:
        raise ValueError("Amount must be positive.")
    
    try:
        user = db.query(models.User).filter(models.User.id == user_id).with_for_update().one_or_none()
        if not user:
            raise ValueError(f"User {user_id} not found.")
            
        # Handle NULL case for old users
        if user.gold_credits is None:
            user.gold_credits = 0
            
        user.gold_credits += amount
        
        db.add(user)
        db.commit()
        db.refresh(user)
        return user
    except Exception as e:
        db.rollback()
        raise e
    
# --- GET APP BY ID ---
def get_app_by_id(db: Session, app_id: str):
    return db.query(models.App).filter(models.App.id == app_id).one_or_none()