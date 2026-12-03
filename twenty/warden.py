import sqlite3

from twenty import catalog, llm, settings, vault
from twenty.accounts import AccountError, Limiter
from twenty.db import Database, stamp

KEY_MAX = 400
ADDRESS_MAX = 300

PROVIDERS: dict[str, dict] = {
    "practice": {"name": "Practice mode", "chat": "fake", "key": "none",
                 "about": "Free, and needs no key. The Warden answers common questions from its own notes, but it can "
                          "miss unusual ones that an AI would understand."},
    "openai": {"name": "OpenAI", "chat": "openai", "key": "required", "key_url": "https://platform.openai.com/api-keys",
               "about": "Your own OpenAI key, with one of three models. Each shows what a game costs on average."},
}
CHAT_NAMES = {"fake": "Practice mode", "openai": "OpenAI"}

lookups = Limiter(limit=20, seconds=5 * 60)


class WardenError(AccountError):
    pass


def provider(provider_id: str) -> dict:
    found = PROVIDERS.get(provider_id)
    if found is None:
        raise WardenError("Choose one of the listed AI services.", 422)
    return found


def clean_model(model: str) -> str:
    model = (model or "").strip() or settings.DEFAULT_MODEL
    if not catalog.allowed(model):
        raise WardenError("Choose one of the listed models.", 422)
    return model


def saved(db: Database, user_id: int) -> sqlite3.Row | None:
    return db.one("SELECT * FROM wardens WHERE user_id = ?", (user_id,))


def saved_key(row: sqlite3.Row) -> str | None:
    if not row["api_key"]:
        return ""
    try:
        return vault.unseal(row["api_key"])
    except vault.VaultError:
        return None


def chosen_key(db: Database, user_id: int, provider_id: str, info: dict, api_key: str) -> str:
    if info["key"] == "none":
        return ""
    api_key = (api_key or "").strip()
    if api_key:
        if len(api_key) > KEY_MAX or any(char.isspace() for char in api_key):
            raise WardenError("That API key does not look right. Paste it again, without spaces.", 422)
        return api_key
    row = saved(db, user_id)
    if row is not None and row["provider"] == provider_id:
        key = saved_key(row)
        if key:
            return key
    raise WardenError(f"Enter your {info['name']} API key.", 422)


def chat_config(provider_id: str, model: str, api_key: str) -> dict:
    if PROVIDERS[provider_id]["chat"] == "fake":
        return {"provider": "fake", "model": "fake", "api_key": "", "base_url": ""}
    return {"provider": "openai", "model": model, "api_key": api_key, "base_url": ""}


def config_for(db: Database, user_id: int) -> dict | None:
    row = saved(db, user_id)
    if row is None or row["provider"] not in PROVIDERS:
        return None
    if row["provider"] == "openai" and not catalog.allowed(row["model"]):
        return None
    key = saved_key(row)
    if key is None:
        return None
    return chat_config(row["provider"], row["model"], key)


def count_lookup(user_id: int) -> None:
    if lookups.blocked(str(user_id)):
        raise WardenError("Too many tries with the AI service. Wait a few minutes and try again.", 429)
    lookups.record(str(user_id))


def save(db: Database, user_id: int, provider_id: str, model: str, api_key: str, base_url: str = "") -> dict:
    info = provider(provider_id)
    if provider_id == "practice":
        model, key = "", ""
    else:
        model = clean_model(model)
        key = chosen_key(db, user_id, provider_id, info, api_key)
        count_lookup(user_id)
        try:
            llm.check(chat_config(provider_id, model, key))
        except llm.Offline as err:
            raise WardenError(f"Not saved. {err}", 400) from None
    db.run("INSERT INTO wardens (user_id, provider, model, api_key, base_url, updated_at) VALUES (?, ?, ?, ?, '', ?) "
           "ON CONFLICT(user_id) DO UPDATE SET provider = excluded.provider, model = excluded.model, "
           "api_key = excluded.api_key, base_url = '', updated_at = excluded.updated_at",
           (user_id, provider_id, model, vault.seal(key) if key else "", stamp()))
    return status(db, user_id)


def clear(db: Database, user_id: int) -> dict:
    db.run("DELETE FROM wardens WHERE user_id = ?", (user_id,))
    return status(db, user_id)


def models(db: Database, user_id: int, provider_id: str, api_key: str = "", base_url: str = "") -> list[str]:
    provider(provider_id)
    return [model["id"] for model in catalog.MODELS] if provider_id == "openai" else []


def label(config: dict) -> str:
    if config["provider"] == "fake":
        return "Practice mode"
    return f"{CHAT_NAMES.get(config['provider'], config['provider'])} · {config['model']}"


def key_hint(key: str) -> str:
    return f"…{key[-4:]}" if len(key) >= 12 else "saved"


def status(db: Database, user_id: int) -> dict:
    computer = settings.llm_settings()
    row = saved(db, user_id)
    mine = None
    if row is not None:
        key = saved_key(row)
        mine = {"provider": row["provider"], "model": row["model"], "base_url": "",
                "key_hint": key_hint(key) if key else None, "key_lost": key is None, "updated_at": row["updated_at"]}
    own = config_for(db, user_id)
    active = own or computer
    return {"mine": mine,
            "active": {"label": label(active), "practice": active["provider"] == "fake",
                       "source": "you" if own else "computer"},
            "computer": {"label": label(computer), "practice": computer["provider"] == "fake"},
            "models": catalog.MODELS,
            "providers": [{"id": provider_id, **{name: value for name, value in info.items() if name != "chat"}}
                          for provider_id, info in PROVIDERS.items()]}
