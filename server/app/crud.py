from sqlalchemy.orm import Session
from . import models, schemas, security
import uuid

def get_user_by_email(db: Session, email: str) -> models.User | None:
    """
    Fetches a single user by their email address.
    """
    return db.query(models.User).filter(models.User.email == email).first()

def create_user(db: Session, user: schemas.UserCreate) -> models.User:
    """
    Creates a new user in the database.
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