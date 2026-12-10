"""Twelve-Factor Configuration (Factor III) loader for SpaceBook backend."""

import os
from pathlib import Path

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover
    load_dotenv = None

BASE_DIR = Path(__file__).resolve().parent
ENV_FILE = BASE_DIR / ".env"


def _load_env_file(env_path: Path) -> None:
    """Load key=value pairs from .env into os.environ without overwriting existing env vars."""
    if load_dotenv is not None:
        load_dotenv(dotenv_path=env_path, override=False)
        return
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def load_config(env_path: Path = ENV_FILE) -> dict:
    """Read runtime configuration strictly from environment variables."""
    _load_env_file(env_path)
    data_file_raw = os.environ.get("SPACEBOOK_DATA_FILE", str(BASE_DIR / "data.json"))
    return {
        "APP_ENV": os.environ.get("APP_ENV", "development"),
        "HOST": os.environ.get("SPACEBOOK_HOST", "0.0.0.0"),
        "PORT": int(os.environ.get("SPACEBOOK_PORT", "5000")),
        "DEBUG": os.environ.get("SPACEBOOK_DEBUG", "true").lower() in ("1", "true", "yes"),
        "CORS_ORIGIN": os.environ.get("SPACEBOOK_CORS_ORIGIN", "*"),
        "DATA_FILE": Path(data_file_raw),
    }
