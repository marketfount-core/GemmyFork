import uuid
from sqlalchemy import Column, String, Integer, DateTime, ForeignKey, Boolean, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    
    # --- CURRENCY ---
    silver_credits_available = Column(Integer, default=0) # Usage (Gas)
    silver_credits_pending = Column(Integer, default=0)   # Reserved for running jobs
    gold_credits = Column(Integer, default=0)             # License (Ownership) currency
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    entitlements = relationship("UserAppEntitlement", back_populates="user")
    licenses = relationship("UserAppLicense", back_populates="user")


class Partner(Base):
    """
    Represents a Creator (like Doug) who publishes apps on the platform.
    This is the entity you will pay via Stripe Connect.
    """
    __tablename__ = "partners"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)   # e.g. "AutomationPro Inc."
    email = Column(String, nullable=False, unique=True)
    
    # Financials
    stripe_connect_id = Column(String, nullable=True) # The destination for payouts
    
    # Security
    # We use this secret to sign every request we send to the Partner's webhook.
    # They verify this signature to know the request came from MarketFount.
    webhook_signing_secret = Column(String, nullable=True) 
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    apps = relationship("App", back_populates="partner")
    ledger_entries = relationship("PartnerLedger", back_populates="partner")


class App(Base):
    __tablename__ = "apps"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    description = Column(String, nullable=False)
    version = Column(String, nullable=False)
    min_client_version = Column(String, nullable=False)
    
    # The Universal App Engine Recipe (JSON)
    ui_definition = Column(JSONB, nullable=True)
    
    # --- PARTNER CONFIGURATION ---
    partner_id = Column(UUID(as_uuid=True), ForeignKey("partners.id"), nullable=True)
    
    # Connectivity
    webhook_url = Column(String, nullable=True) # The URL of the Partner's n8n/Make workflow
    
    # Economics
    price_gold = Column(Integer, default=0)     # Cost to UNLOCK (One-time)
    silver_credits_per_run = Column(Integer, default=0) # Cost to RUN (Recurring)
    
    # Relationships
    partner = relationship("Partner", back_populates="apps")
    entitlements = relationship("UserAppEntitlement", back_populates="app")
    licenses = relationship("UserAppLicense", back_populates="app")


class UserAppEntitlement(Base):
    """
    LEGACY: Originally used for "access control" or free default apps.
    We keep this for backward compatibility.
    """
    __tablename__ = "user_app_entitlements"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    app_id = Column(UUID(as_uuid=True), ForeignKey("apps.id"), nullable=False)
    
    user = relationship("User", back_populates="entitlements")
    app = relationship("App", back_populates="entitlements")


class UserAppLicense(Base):
    """
    NEW: Represents a "Purchase". 
    If a record exists here, the user has paid Gold Credits to unlock this app.
    This allows us to separate "Available in Store" vs "Owned in Library".
    """
    __tablename__ = "user_app_licenses"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    app_id = Column(UUID(as_uuid=True), ForeignKey("apps.id"), nullable=False)
    
    purchased_at = Column(DateTime(timezone=True), server_default=func.now())
    price_paid_gold = Column(Integer, nullable=False) # Record history of price paid
    
    user = relationship("User", back_populates="licenses")
    app = relationship("App", back_populates="licenses")


class PartnerLedger(Base):
    """
    The Financial Record. 
    Every time a Partner App runs, we record the split here.
    This table is the basis for your monthly Stripe payouts.
    """
    __tablename__ = "partner_ledger"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    partner_id = Column(UUID(as_uuid=True), ForeignKey("partners.id"), nullable=False)
    
    # Traceability
    job_id = Column(String, nullable=False) # The Celery Task ID
    app_id = Column(UUID(as_uuid=True), ForeignKey("apps.id"), nullable=False)
    
    # Money (Always Integer Cents/Credits)
    gross_credits = Column(Integer, nullable=False)         # Total paid by user
    marketfount_fee_credits = Column(Integer, nullable=False) # Your 10% cut
    net_partner_credits = Column(Integer, nullable=False)     # Partner's earnings
    
    # Status
    is_settled = Column(Boolean, default=False) # True if we have transferred $$ to Partner
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    partner = relationship("Partner", back_populates="ledger_entries")