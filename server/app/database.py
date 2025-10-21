from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, session
from .config import settings

# Create the SQLAlchemy engine using our DATABASE_URL
# We add "pool_pre_ping=True" to check connections before use
engine = create_engine(
    settings.DATABASE_URL, pool_pre_ping=True
)

# Create a configured "SessionLocal" class
SessionLocal = sessionmaker(
    autocommit=False, autoflush=False, bind=engine
)

# Dependency to get a DB session
def get_db():
    """
    FastAPI dependency to get a database session per request.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()