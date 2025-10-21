from sqlalchemy.orm import Session
from . import models, schemas, security

def get_user_by_email(db: Session, email: str):
    """
    Fetches a single user by their email address.
    """
    return db.query(models.User).filter(models.User.email == email).first()

def create_user(db: Session, user: schemas.UserCreate):
    """
    Creates a new user in the database.
    """
    # Hash the password before storing it
    hashed_password = security.get_password_hash(user.password)

    # Create a new User model instance
    db_user = models.User(
        email=user.email,
        hashed_password=hashed_password
        # Credits default to 0 per our model
    )

    # Add to the session, commit, and refresh
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user