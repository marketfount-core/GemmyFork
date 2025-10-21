import uuid
from pydantic import BaseModel, EmailStr
from datetime import datetime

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