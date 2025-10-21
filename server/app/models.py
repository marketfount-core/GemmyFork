import uuid
from sqlalchemy import Column, String, Integer, TIMESTAMP, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.ext.declarative import declarative_base

# This is the base class our models will inherit from
Base = declarative_base()

class User(Base):
    __tablename__ = "users"

    # Per blueprint: id (Primary Key, UUID) [cite: 26]
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    # Per blueprint: email (VARCHAR, unique, indexed for performance) [cite: 27]
    email = Column(String, unique=True, index=True, nullable=False)

    # Per blueprint: hashed_password (VARCHAR) [cite: 28]
    hashed_password = Column(String, nullable=False)

    # Per blueprint: created_at (TIMESTAMP with timezone) [cite: 29]
    created_at = Column(
        TIMESTAMP(timezone=True), server_default=func.now(), nullable=False
    )

    # Per blueprint: updated_at (TIMESTAMP with timezone) [cite: 30]
    updated_at = Column(
        TIMESTAMP(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Per blueprint: silver_credits_available (INTEGER) [cite: 31]
    silver_credits_available = Column(Integer, nullable=False, default=0)

    # Per blueprint: silver_credits_pending (INTEGER) [cite: 32]
    silver_credits_pending = Column(Integer, nullable=False, default=0)