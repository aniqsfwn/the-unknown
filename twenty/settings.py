import json
import logging
import os
import re
import sys
import threading
from pathlib import Path

from dotenv import load_dotenv

from twenty import vault

GAME_NAME = "The Unknown"
GAME_FOLDER = "TheUnknown" if os.name == "nt" else "the-unknown"
DEFAULT_MODEL = "gpt-6-luna"
FROZEN = bool(getattr(sys, "frozen", False))
ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
SAVED_NAMES = ("LLM_PROVIDER", "LLM_MODEL", "LLM_API_KEY", "LLM_BASE_URL", "SMTP_HOST", "SMTP_PORT", "SMTP_USER",
               "SMTP_PASSWORD", "MAIL_FROM")
SECRET_NAMES = ("LLM_API_KEY", "SMTP_PASSWORD")
TRUE = ("1", "true", "yes")

if not FROZEN:
    load_dotenv(ROOT / ".env")

logging.basicConfig(level=logging.WARNING, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

saved_lock = threading.Lock()
saved_values: dict[str, str] | None = None


def config_dir() -> Path:
    override = os.environ.get("TQ_CONFIG_DIR", "").strip()
    if override:
        return Path(override)
    if os.name == "nt":
        return Path(os.environ.get("APPDATA") or Path.home() / "AppData" / "Roaming") / GAME_FOLDER
    return Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config") / GAME_FOLDER


def settings_file() -> Path:
    return config_dir() / "settings.json"


def read_saved() -> dict[str, str]:
    try:
        raw = json.loads(settings_file().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}
    values = {}
    for name, value in raw.items() if isinstance(raw, dict) else ():
        if name not in SAVED_NAMES or not isinstance(value, str) or not value:
            continue
        if name in SECRET_NAMES:
            try:
                value = vault.unseal(value)
            except vault.VaultError:
                continue
        values[name] = value
    return values


def saved() -> dict[str, str]:
    global saved_values
    with saved_lock:
        if saved_values is None:
            saved_values = read_saved()
        return dict(saved_values)


def forget_saved() -> None:
    global saved_values
    with saved_lock:
        saved_values = None


def save(values: dict[str, str]) -> None:
    global saved_values
    clean = {name: str(value).strip() for name, value in values.items() if name in SAVED_NAMES and str(value).strip()}
    stored = {name: vault.seal(value) if name in SECRET_NAMES else value for name, value in clean.items()}
    folder = config_dir()
    folder.mkdir(parents=True, exist_ok=True)
    path = settings_file()
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(stored, indent=2), encoding="utf-8")
    if os.name != "nt":
        os.chmod(folder, 0o700)
        os.chmod(temporary, 0o600)
    os.replace(temporary, path)
    with saved_lock:
        saved_values = clean


def from_environment(name: str) -> str:
    return os.environ.get(name, "").strip()


def setting(name: str, default: str | None = None) -> str:
    value = from_environment(name) or saved().get(name, "")
    if value:
        return value
    if default is None:
        raise RuntimeError(f"{name} is not set. Add it to .env, or enter it in the game's first-run settings.")
    return default


def player_model() -> str:
    from twenty import catalog
    model = saved().get("LLM_MODEL", "")
    return model if catalog.allowed(model) else DEFAULT_MODEL


def llm_settings() -> dict:
    key = setting("LLM_API_KEY", "")
    provider = setting("LLM_PROVIDER", "openai" if key else "fake").lower()
    model = from_environment("LLM_MODEL") or (player_model() if provider == "openai" else "fake")
    return {"provider": provider, "model": model, "api_key": key, "base_url": setting("LLM_BASE_URL", "")}


def setup_done() -> bool:
    return bool(setting("LLM_API_KEY", "") or from_environment("LLM_PROVIDER"))


def mail_ready() -> bool:
    return bool(setting("SMTP_HOST", ""))


def mail_outbox() -> bool:
    return setting("MAIL_OUTBOX", "false").lower() in TRUE


def prices() -> dict | None:
    names = ("OPENAI_PRICE_INPUT_PER_M", "OPENAI_PRICE_OUTPUT_PER_M")
    values = [setting(name, "") for name in names]
    if not all(values):
        return None
    try:
        return {"input": float(values[0]), "output": float(values[1])}
    except ValueError:
        raise RuntimeError(f"{' and '.join(names)} must be numbers. Fix them in .env") from None


def data_dir() -> Path:
    override = from_environment("TQ_DATA_DIR")
    if override:
        return Path(override)
    return config_dir() / "data" if FROZEN else ROOT / "data"


def data_path(name: str) -> Path:
    return data_dir() / name


def page_dir() -> Path:
    return ROOT / "page" if FROZEN else ROOT / "frontend" / ".output" / "public"


def app_url() -> str:
    return setting("APP_URL", "http://localhost:3000").rstrip("/")


def secure_cookies() -> bool:
    return setting("COOKIE_SECURE", "false").lower() in TRUE


def is_fake() -> bool:
    return llm_settings()["provider"] == "fake"


def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", "", text)).strip()
