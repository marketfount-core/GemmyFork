import uuid
from pydantic import BaseModel, EmailStr
from typing import Any
from datetime import datetime

# --- ADMIN CREDIT SCHEMAS ---

class AdminCreditRequest(BaseModel):
    email: EmailStr
    amount: int

class AdminCreditResponse(BaseModel):
    email: EmailStr
    new_available_balance: int

# --- User Schemas ---

# Base properties for a user (shared)
class UserBase(BaseModel):
    email: EmailStr

# Schema for creating a new user (input)
# This will require an email and a password
class UserCreate(UserBase):
    password: str

# Schema for reading a user (output)
# This will be sent back from the API
# We must NOT include the hashed_password
class UserOut(UserBase):
    id: uuid.UUID
    created_at: datetime
    silver_credits_available: int
    silver_credits_pending: int

    # This tells Pydantic to read the data 
    # even if it's not a dict (e.g., an ORM model)
    class Config:
        from_attributes = True

# --- Login Schemas ---

class UserLogin(BaseModel):
    """Schema for user login input."""
    email: EmailStr  # Pydantic validates this is a valid email format
    password: str

class Token(BaseModel):
    """Schema for the authentication token response."""
    access_token: str
    refresh_token: str
    token_type: str = "bearer"

class TokenData(BaseModel):
    """
    Schema for the data encoded inside a JWT.
    'sub' (subject) is the standard claim for the user's ID.
    """
    sub: str | None = None

# --- Refresh Token Schema ---
class RefreshTokenRequest(BaseModel):
    """Schema for the refresh token request body."""
    refresh_token: str

# --- Job Status Schema ---
class JobStatusResponse(BaseModel):
    job_id: str
    status: str
    result: Any | None = None # 'Any' allows this to hold any data type

# --- LEAD PROFILER Schema ---
class LeadProfilerRequest(BaseModel):
    """Schema for the Lead Profiler app input."""
    lead_full_name: str
    company: str

# --- TASK SCHEMAS ---
class TaskRequest(BaseModel):
    x: int
    y: int

class TaskResponse(BaseModel):
    job_id: str
    status: str