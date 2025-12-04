import uuid
from sqlalchemy import Column, String, Integer, TIMESTAMP, func, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import declarative_base
from sqlalchemy.dialects.postgresql import JSONB # Use JSONB for Postgres

# This is the base class our models will inherit from
Base = declarative_base()

# --- USER MODEL ---
class User(Base):
    __tablename__ = "users"

    # id (Primary Key, UUID)
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    # email (VARCHAR, unique, indexed for performance)
    email = Column(String, unique=True, index=True, nullable=False)

    # hashed_password (VARCHAR)
    hashed_password = Column(String, nullable=False)

    # Timestamps (TIMESTAMP with timezone)
    created_at = Column(TIMESTAMP(timezone=True), server_default=func.now())
    updated_at = Column(TIMESTAMP(timezone=True), onupdate=func.now())

    # Silver Credits
    silver_credits_available = Column(Integer, nullable=False, default=0)
    silver_credits_pending = Column(Integer, nullable=False, default=0)

# --- APPS MODEL ---
class App(Base):
    """
    Model for the apps available in the MarketPlace.
    """
    __tablename__ = "apps"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False, unique=True, index=True)
    description = Column(String, nullable=False)
    
    # Silver Credits per App Run
    silver_credits_per_run = Column(Integer, nullable=False, server_default="0")
    
    # Versioning
    version = Column(String, nullable=False)
    min_client_version = Column(String, nullable=False)

    # The Universal App Recipe
    ui_definition = Column(JSONB, nullable=True)
    
    # Timestamps
    created_at = Column(TIMESTAMP(timezone=True), server_default=func.now())
    updated_at = Column(TIMESTAMP(timezone=True), onupdate=func.now())

# --- USER APP ENTITLEMENTS MODEL ---
class UserAppEntitlement(Base):
    """
    Join table linking users to the apps they are entitled to.
    """
    __tablename__ = "user_app_entitlements"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    app_id = Column(UUID(as_uuid=True), ForeignKey("apps.id"), nullable=False, index=True)
    
    # Timestamps
    created_at = Column(TIMESTAMP(timezone=True), server_default=func.now())
    
    # Ensure a user can only have an entitlement for an app once
    __table_args__ = (
        UniqueConstraint('user_id', 'app_id', name='_user_app_uc'),
    )