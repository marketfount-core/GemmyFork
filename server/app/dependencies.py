# server/app/dependencies.py
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from . import security, crud, schemas, models
from .database import get_db

# This tells FastAPI that the token should be sent via a Bearer token
# and that it can use the '/login' endpoint to fetch one.
http_bearer_scheme = HTTPBearer(
    description="Your JSON Web Token (JWT). Get one from the /login endpoint."
)

def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(http_bearer_scheme), 
    db: Session = Depends(get_db)
) -> models.User:
    """
    Dependency to get the current authenticated user.
    Decodes the access token, validates it, and fetches the user from the DB.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    # 1. Get the token from the credentials
    token = creds.credentials

    # 2. Decode the access token
    payload = security.decode_access_token(token)
    if payload is None:
        raise credentials_exception
        
    # 3. Get the user ID ('sub') from the payload
    user_id = payload.get("sub")
    if user_id is None:
        raise credentials_exception
        
    # 4. Fetch the user from the database
    user = crud.get_user_by_id(db, user_id=user_id)
    if user is None:
        # User not found, which means the token is for a deleted user
        raise credentials_exception
        
    # 5. Return the user object
    return user