"""Twelve-Factor App Configuration Loader (Factor III: Config).

Reads settings strictly from environment variables. During local development,
if a `.env` file exists in the repository root, `python-dotenv` loads it
before reading `os.environ` without modifying source code.
"""

from dataclasses import dataclass
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"


@dataclass(frozen=True)
class AppConfig:
    app_name: str
    app_env: str
    campus_name: str
    group_name: str
    host: str
    port: int
    cors_allow_origin: str
    log_level: str
    auto_approve_roles: tuple
    seed_demo_data: bool
    config_source: str

    def to_public_dict(self) -> dict:
        """Safe runtime configuration exposed to the frontend via GET /api/config."""
        return {
            "app_name": self.app_name,
            "app_env": self.app_env,
            "campus_name": self.campus_name,
            "group_name": self.group_name,
            "host": self.host,
            "port": self.port,
            "log_level": self.log_level,
            "auto_approve_roles": list(self.auto_approve_roles),
            "api_base_url": "/api",
            "config_source": self.config_source,
            "persistence": "in-memory JSON/Dict store (12-Factor stateless sample)",
        }


def _parse_bool(raw: str, default: bool = True) -> bool:
    val = str(raw or "").strip().lower()
    if val in ("1", "true", "yes", "on"):
        return True
    if val in ("0", "false", "no", "off"):
        return False
    return default


def load_config() -> AppConfig:
    env_loaded = load_dotenv(dotenv_path=ENV_FILE, override=False)
    config_source = ".env + os.environ" if env_loaded else "os.environ (defaults)"

    app_env = os.environ.get("APP_ENV", "development").strip().lower()
    if app_env not in ("development", "staging", "production"):
        app_env = "development"

    port_raw = os.environ.get("SERVER_PORT", os.environ.get("PORT", "8080"))
    try:
        port = int(port_raw)
    except ValueError as exc:
        raise ValueError(f"Invalid SERVER_PORT value: {port_raw}") from exc

    roles_raw = os.environ.get("AUTO_APPROVE_ROLES", "admin,lecturer")
    roles = tuple(r.strip().lower() for r in roles_raw.split(",") if r.strip())

    return AppConfig(
        app_name=os.environ.get("APP_NAME", "RoomSync").strip() or "RoomSync",
        app_env=app_env,
        campus_name=os.environ.get("CAMPUS_NAME", "Universitas Telkom Purwokerto").strip(),
        group_name=os.environ.get("GROUP_NAME", "ayam geprek bu iem").strip(),
        host=os.environ.get("SERVER_HOST", os.environ.get("HOST", "127.0.0.1")).strip(),
        port=port,
        cors_allow_origin=os.environ.get("CORS_ALLOW_ORIGIN", "*").strip() or "*",
        log_level=os.environ.get("LOG_LEVEL", "DEBUG" if app_env == "development" else "INFO").strip().upper(),
        auto_approve_roles=roles or ("admin", "lecturer"),
        seed_demo_data=_parse_bool(os.environ.get("SEED_DEMO_DATA", "true"), default=True),
        config_source=config_source,
    )
