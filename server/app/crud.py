from sqlalchemy.orm import Session
from . import models, schemas, security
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