# server/app/config.py
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    # Load the .env file using Pydantic v2's model_config
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding='utf-8')

    # === Database settings ===
    DATABASE_URL: str

    # === JWT settings ===
    
    # Secret key for short-lived access tokens
    JWT_SECRET_KEY: str 
    
    # Separate, strong secret key for long-lived refresh tokens
    JWT_REFRESH_SECRET_KEY: str 
    
    # Algorithm to use for signing
    ALGORITHM: str
    
    # Token lifespans, as specified in the blueprint [cite: 57, 58]
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

# Create a single, cached instance of the settings
settings = Settings()