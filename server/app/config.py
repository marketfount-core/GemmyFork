from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    # Load the .env file
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding='utf-8')

    # Database settings
    DATABASE_URL: str

    # JWT settings
    SECRET_KEY: str
    ALGORITHM: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15  # Per blueprint [cite: 35]
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30    # Per blueprint [cite: 36]

# Create a single, cached instance of the settings
settings = Settings()