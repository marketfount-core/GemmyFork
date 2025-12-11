import uuid
from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Any, List, Optional, Dict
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
    gold_credits: int = 0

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
    lead_full_name: str
    company: str
    industry: Optional[str] = None

# --- TASK SCHEMAS ---
class TaskRequest(BaseModel):
    x: int
    y: int

class TaskResponse(BaseModel):
    job_id: str
    status: str

# --- MARKETPLACE SCHEMA ---
class AppDetails(BaseModel):
    """
    Public-facing details for an app in the MarketPlace.
    Based on blueprint section 5.1
    """
    id: uuid.UUID
    name: str
    description: str
    silver_credits_per_run: int
    version: str
    min_client_version: str
    ui_definition: Optional[Dict[str, Any]] = None
    price_gold: int = 0
    partner_id: Optional[uuid.UUID] = None

    
    # Use Pydantic v2's syntax to load from our ORM model
    model_config = ConfigDict(from_attributes=True)

class MarketPlaceResponse(BaseModel):
    """
    The complete response for the /apps/MarketPlace endpoint.
    """
    all_apps: List[AppDetails]
    user_entitlements: List[uuid.UUID]

# --- USER PROFILE w CREDITS SCHEMA ---
class UserProfile(BaseModel):
    """
    Public-facing user profile information,
    including credit balance.
    """
    id: uuid.UUID
    email: EmailStr
    silver_credits_available: int
    silver_credits_pending: int
    gold_credits: int = 0

    class Config:
        from_attributes = True

# --- Schemas for Stripe Payments ---

class CheckoutSessionCreate(BaseModel):
    """
    Defines the shape for a request to create a checkout session.
    We will add 'price_id' here in the future if we support
    multiple products, but for now, the default is fine.
    """
    # 'silver' or 'gold'
    product_type: str = "silver"

class CheckoutSessionResponse(BaseModel):
    """
    The response sent to the client, containing the URL
    to the Stripe checkout page.
    """
    session_url: str

# --- LEAD PROFILER RESULT SCHEMAS ---

class LeadProfileData(BaseModel):
    full_name: str
    company: str
    role: str
    time_in_role: str
    location: str
    email_guess: str
    linkedin_url: str
    company_url: str
    summary: str
    key_insights: List[str]
    pain_points: List[str]
    confidence_score: int
    disc_type: str
    ice_breaker: str

class LeadProfilerResult(BaseModel):
    profile: LeadProfileData