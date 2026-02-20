"""Application configuration settings"""

from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    """Application settings loaded from environment variables"""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False
    )
    
    # Server Configuration
    host: str = "0.0.0.0"
    port: int = 8000
    environment: str = "development"
    debug: bool = True
    
    # Security
    secret_key: str = "change-this-secret-key-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    
    # MongoDB Configuration
    mongodb_url: str = "mongodb://localhost:27017"
    mongodb_db_name: str = "meetings_recorder"
    
    # PostgreSQL Configuration
    postgres_user: str = "postgres"
    postgres_password: str = "postgres"
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    postgres_db: str = "meetings_auth"
    
    @property
    def postgres_url(self) -> str:
        """Generate PostgreSQL connection URL"""
        return f"postgresql+asyncpg://{self.postgres_user}:{self.postgres_password}@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
    
    # File Storage
    upload_dir: str = "./uploads"
    max_upload_size_mb: int = 500
    
    # AI Models Configuration
    asr_model_name: str = "Qwen/Qwen2-Audio-7B-Instruct"
    asr_model_path: str = "./models/qwen3-asr"
    asr_device: str = "cuda"
    
    # Local LLM Configuration
    llm_api_base: str = "http://localhost:11434/v1"
    llm_model_name: str = "mistral"
    llm_api_key: str = "sk-xxx"
    
    # Frontend Configuration
    frontend_url: str = "http://localhost:3000"
    cors_origins: List[str] = ["http://localhost:3000", "http://localhost:3001"]


# Global settings instance
settings = Settings()
