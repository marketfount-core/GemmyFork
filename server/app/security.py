# server/app/security.py
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta, timezone
from .config import settings

# 1. Password Hashing
# -------------------
# Pin bcrypt version as per developer note 
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain-text password against a hashed one."""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Hashes a plain-text password."""
    return pwd_context.hash(password)


# 2. JWT Creation & Decoding
# --------------------------

def create_access_token(data: dict) -> str:
    """Creates a new, short-lived access token."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})

    # Add a 'type' claim for security
    to_encode.update({"type": "access"})

    # Use the ACCESS token secret key
    encoded_jwt = jwt.encode(
        to_encode, 
        settings.JWT_SECRET_KEY,  # <--- CORRECTED
        algorithm=settings.ALGORITHM
    )
    return encoded_jwt

def create_refresh_token(data: dict) -> str:
    """Creates a new, long-lived refresh token."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})

    # Add a 'type' claim for security
    to_encode.update({"type": "refresh"})

    # Use the REFRESH token secret key
    encoded_jwt = jwt.encode(
        to_encode, 
        settings.JWT_REFRESH_SECRET_KEY, # <--- CORRECTED
        algorithm=settings.ALGORITHM
    )
    return encoded_jwt

def decode_access_token(token: str) -> dict | None:
    """
    Decodes an access token. Returns the payload if valid, None if invalid.
    """
    try:
        # Use the ACCESS token secret key
        payload = jwt.decode(
            token, 
            settings.JWT_SECRET_KEY, # <--- CORRECTED
            algorithms=[settings.ALGORITHM]
        )
        
        # Verify the 'type' claim
        if payload.get("type") == "access":
            return payload
        return None # Invalid token type
        
    except JWTError:
        # This catches expired tokens, invalid signatures, etc.
        return None

def decode_refresh_token(token: str) -> dict | None:
    """
    Decodes a refresh token. Returns the payload if valid, None if invalid.
    """
    try:
        # Use the REFRESH token secret key
        payload = jwt.decode(
            token, 
            settings.JWT_REFRESH_SECRET_KEY, # <--- CORRECTED
            algorithms=[settings.ALGORITHM]
        )
        
        # Verify the 'type' claim
        if payload.get("type") == "refresh":
            return payload
        return None # Invalid token type

    except JWTError:
        return None