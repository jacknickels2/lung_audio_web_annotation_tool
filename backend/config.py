import os
from pydantic_settings import BaseSettings
from dotenv import load_dotenv

# Load .env from project root
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))


class Settings(BaseSettings):
    SECRET_KEY: str = "change-me-to-a-random-secret-key-in-production"
    DATABASE_URL: str = "sqlite:///./data/annotations.db"
    ADMIN_USERNAME: str = "admin"
    ADMIN_PASSWORD: str = "admin123"
    AI_API_ENABLED: bool = False
    AI_API_URL: str = "http://localhost:8001/predict"
    AI_API_TIMEOUT: int = 30
    BACKEND_PORT: int = 8000
    FRONTEND_PORT: int = 3000
    UPLOAD_DIR: str = "data/audio"
    CORS_ORIGINS: str = "*"  # Comma-separated list or *

    class Config:
        env_file = "../.env"
        extra = "ignore"


settings = Settings()
