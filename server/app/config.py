# server/app/config.py
from pydantic_settings import BaseSettings, SettingsConfigDict
import os

# Get the directory where this config.py file is located
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Go ONE level up to the 'server' directory
SERVER_DIR = os.path.dirname(BASE_DIR) # <--- FIX #1 (Removed one os.path.dirname)

# Define the path to the .env file in the 'server' directory
ENV_FILE_PATH = os.path.join(SERVER_DIR, '.env')

class Settings(BaseSettings):
    """
    Main application settings. Loads from .env file.
    """
    
    # --- Database ---
    DATABASE_URL: str
    
    # --- Redis (for token deny list) ---
    REDIS_URL: str  # <--- FIX #2 (Re-added this missing variable)
    
    # --- Auth & JWT ---
    JWT_SECRET_KEY: str
    JWT_REFRESH_SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    
    # --- Celery & Redis ---
    CELERY_BROKER_URL: str
    CELERY_RESULT_BACKEND: str
    
    # --- App-Specific ---
    LEAD_PROFILER_APP_ID: str # UUID for the Lead Profiler app
    
    # --- Stripe Payments ---
    STRIPE_API_KEY: str
    STRIPE_WEBHOOK_SECRET: str
    STRIPE_PRICE_ID: str # The default price for 100 Silver Credits
    CLIENT_URL: str # Base URL of the client (e.g., http://localhost:5173)

    model_config = SettingsConfigDict(
        env_file=ENV_FILE_PATH,
        extra='ignore'
    )

# Create a single, cached instance to be used by the app
settings = Settings()