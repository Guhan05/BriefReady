from pathlib import Path
from typing import List, Optional
import secrets
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


_BACKEND_DIR = Path(__file__).resolve().parents[2]
_ROOT_DIR = Path(__file__).resolve().parents[3]


def _resolve_env_files() -> List[str]:
    candidates = [_ROOT_DIR / ".env", _BACKEND_DIR / ".env", Path(".env")]
    seen = set()
    files: List[str] = []
    for path in candidates:
        resolved = str(path.resolve()) if path.exists() else str(path)
        if path.exists() and resolved not in seen:
            seen.add(resolved)
            files.append(str(path))
    return files or [".env"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        case_sensitive=True,
        env_file=_resolve_env_files(),
        env_file_encoding="utf-8-sig",
        extra="allow",
    )

    # App
    APP_NAME: str = "BriefReady"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    API_V1_STR: str = "/api/v1"

    # Security
    SECRET_KEY: str = secrets.token_urlsafe(32)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # Rate Limiting
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_AUTH_LOGIN: str = "10/minute"
    RATE_LIMIT_AUTH_REGISTER: str = "5/minute"
    RATE_LIMIT_API_DEFAULT: str = "100/minute"

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/briefready"

    # OpenAI
    OPENAI_API_KEY: Optional[str] = None
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_MAX_TOKENS: int = 4000

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    # File upload
    MAX_FILE_SIZE: int = 10 * 1024 * 1024  # 10MB
    ALLOWED_EXTENSIONS: List[str] = [".pdf", ".docx", ".txt", ".md"]

    # Security Headers
    FORCE_HTTPS: bool = False
    HSTS_MAX_AGE: int = 31536000

    # Audit Logging
    AUDIT_LOG_ENABLED: bool = True
    AUDIT_LOG_RETENTION_DAYS: int = 365

    # Password Policy
    PASSWORD_MIN_LENGTH: int = 12
    PASSWORD_REQUIRE_UPPERCASE: bool = True
    PASSWORD_REQUIRE_LOWERCASE: bool = True
    PASSWORD_REQUIRE_NUMBERS: bool = True
    PASSWORD_REQUIRE_SPECIAL: bool = True

    @field_validator("OPENAI_API_KEY", mode="before")
    @classmethod
    def clean_openai_api_key(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = str(v).strip().strip('"').strip("'")
        if not cleaned or cleaned == "sk-your-openai-key-here":
            return None
        return cleaned


settings = Settings()
