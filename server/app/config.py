from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    # Load the .env file and IGNORE any extra "ghost" variables
    model_config = SettingsConfigDict(
        env_file=".env", 
        env_file_encoding='utf-8', 
        extra='ignore'
    )

    # === Database settings ===
    DATABASE_URL: str

    # === Redis settings ===
    REDIS_URL: str 

    # === JWT settings ===
    
    # Secret key for short-lived access tokens
    JWT_SECRET_KEY: str 
    
    # Separate, strong secret key for long-lived refresh tokens
    JWT_REFRESH_SECRET_KEY: str 
    
    # Algorithm to use for signing
    ALGORITHM: str
    
    # Token lifespans, as specified in the blueprint
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # The permanent database ID for the Lead Profiler app
    LEAD_PROFILER_APP_ID: str = "f47ac10b-58cc-4372-a567-0e02b2c3d479"

# Create a single, cached instance of the settings
settings = Settings()