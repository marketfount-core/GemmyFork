from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session, declarative_base
from .config import settings
from contextlib import contextmanager

# Create the SQLAlchemy engine using DATABASE_URL
engine = create_engine(
    settings.DATABASE_URL, pool_pre_ping=True
)

# Create a configured "SessionLocal" class
SessionLocal = sessionmaker(
    autocommit=False, autoflush=False, bind=engine
)

# Create the Base class for our models to inherit from
Base = declarative_base()

# Dependency to get a DB session
def get_db() -> Session:
    """
    FastAPI dependency to get a database session per request.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# --- CELERY SESSION FUNCTION ---
@contextmanager
def get_db_session() -> Session:
    """
    Provides a standalone database session for Celery workers.
    """
    db = SessionLocal()
    try:
        yield db
        db.commit() # Commit changes if the session yields successfully
    except Exception:
        db.rollback() # Rollback on error
        raise
    finally:
        db.close()