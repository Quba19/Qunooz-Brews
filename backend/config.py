"""Backend configuration and .env loader.

Reads environment variables safely on the server side only.
"""

from __future__ import annotations

import hashlib
import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _load_dotenv(dotenv_path: Path) -> None:
    if not dotenv_path.exists():
        return
    for raw_line in dotenv_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def _resolve_app_secret() -> str:
    explicit = os.environ.get("APP_SECRET", "").strip()
    if explicit:
        return explicit
    # On serverless (e.g. Vercel), keep a deterministic deployment-scoped fallback so
    # signed session tokens remain valid across separate cold-start instances.
    vercel_seed = os.environ.get("VERCEL_PROJECT_ID") or os.environ.get("VERCEL_GIT_REPO_ID")
    if os.environ.get("VERCEL") or vercel_seed:
        seed = f"qunooz-brews:{vercel_seed or 'vercel-default'}"
        return hashlib.sha256(seed.encode("utf-8")).hexdigest()
    return secrets.token_hex(32)


_load_dotenv(BASE_DIR / ".env")


class Settings:
    """Server-side configuration values."""

    HOST: str = os.environ.get("HOST", "127.0.0.1")
    PORT: int = int(os.environ.get("PORT", "8000"))
    DB_PATH: Path = (BASE_DIR / os.environ.get("DB_PATH", "database/coffee_corner.db")).resolve()
    SCHEMA_PATH: Path = BASE_DIR / "database" / "schema_sqlite.sql"
    STATIC_DIR: Path = BASE_DIR / "static"

    # Stable fallback on Vercel serverless; ephemeral per-boot locally if unset
    APP_SECRET: str = _resolve_app_secret()

    GEMINI_API_KEY: str = os.environ.get("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"

    DEMO_MODE: bool = os.environ.get("DEMO_MODE", "true").lower() in ("1", "true", "yes", "on")

    @property
    def gemini_configured(self) -> bool:
        return bool(self.GEMINI_API_KEY)


settings = Settings()
