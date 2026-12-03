import json
import re
import sqlite3
import urllib.request

from twenty import llm
from twenty import settings
from twenty import vault
from twenty.accounts import AccountError, Limiter
from twenty.db import Database, stamp

KEY_MAX = 400
MODEL_NAME = re.compile(r"[\w.:/@+-]{1,120}")
ADDRESS = re.compile(r"https?://[^\s/?#]+[^\s]*")
ADDRESS_MAX = 300
MODELS_MAX = 200
LOOKUP_TIMEOUT = 15
OPENAI_URL = "https://api.openai.com/v1"
NOT_CHAT = ("embed", "tts", "whisper", "dall-e", "image", "audio", "realtime", "transcribe", "moderation", "search",
            "computer-use", "davinci", "babbage", "sora", "veo", "imagen", "codex", "live")

PROVIDERS: dict[str, dict] = {
    "practice": {"name": "Practice mode", "chat": "fake", "key": "none", "address": "none",
                 "about": "Free, and needs no key. The Warden answers common questions from its own notes, but "
                          "it can miss unusual ones that an AI would understand."},
    "google": {"name": "Google Gemini", "chat": "google_genai", "key": "required", "address": "none",
               "key_url": "https://aistudio.google.com/apikey",
               "about": "Get a key at Google AI Studio. Some Gemini models can be used free of charge."},
    "openai": {"name": "OpenAI", "chat": "openai", "key": "required", "address": "none",
               "key_url": "https://platform.openai.com/api-keys",
               "about": "Get a key on the OpenAI platform. Paid per use."},
    "anthropic": {"name": "Anthropic Claude", "chat": "anthropic", "key": "required", "address": "none",
                  "key_url": "https://console.anthropic.com/settings/keys",
                  "about": "Get a key in the Anthropic console. Paid per use."},
    "ollama": {"name": "Ollama on this computer", "chat": "ollama", "key": "none", "address": "optional",
               "default_address": "http://127.0.0.1:11434", "key_url": "https://ollama.com/download",
               "about": "Free and private: the AI runs on this computer. Install Ollama and download a model first."},
    "compatible": {"name": "Another OpenAI-compatible service", "chat": "openai", "key": "optional",
                   "address": "required",
                   "about": "OpenRouter, Groq, DeepSeek, LM Studio and others. Enter the service's API address, "
                            "for example https://openrouter.ai/api/v1."},
}
CHAT_NAMES = {"fake": "Practice mode", "openai": "OpenAI", "anthropic": "Anthropic Claude",
              "google_genai": "Google Gemini", "ollama": "Ollama"}

lookups = Limiter(limit=20, seconds=5 * 60)


class WardenError(AccountError):
    pass


def provider(provider_id: str) -> dict:
    found = PROVIDERS.get(provider_id)
    if found is None:
        raise WardenError("Choose one of the listed AI services.", 422)
    return found


def clean_model(model: str) -> str:
    model = (model or "").strip()
    if not MODEL_NAME.fullmatch(model):
        raise WardenError("Choose a model from the list, or type its exact name.", 422)
    return model


def clean_address(info: dict, address: str) -> str:
    if info["address"] == "none":
        return ""
    address = settings.clean_text(address or "").rstrip("/")
    if not address:
        if info["address"] == "required":
            raise WardenError("Enter the service's API address, for example https://openrouter.ai/api/v1.", 422)
        return info.get("default_address", "")
    if len(address) > ADDRESS_MAX or not ADDRESS.fullmatch(address):
        raise WardenError("The address must start with http:// or https://.", 422)
    return address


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
    if info["key"] == "required":
        raise WardenError(f"Enter your {info['name']} API key.", 422)
    return ""


def chat_config(provider_id: str, model: str, api_key: str, base_url: str) -> dict:
    info = PROVIDERS[provider_id]
    if info["chat"] == "fake":
        return {"provider": "fake", "model": "fake", "api_key": "", "base_url": ""}
    if provider_id == "compatible" and not api_key:
        api_key = "not-needed"
    return {"provider": info["chat"], "model": model, "api_key": api_key, "base_url": base_url}


def config_for(db: Database, user_id: int) -> dict | None:
    row = saved(db, user_id)
    if row is None or row["provider"] not in PROVIDERS:
        return None
    key = saved_key(row)
    if key is None:
        return None
    return chat_config(row["provider"], row["model"], key, row["base_url"])


def count_lookup(user_id: int) -> None:
    if lookups.blocked(str(user_id)):
        raise WardenError("Too many tries with the AI service. Wait a few minutes and try again.", 429)
    lookups.record(str(user_id))


def save(db: Database, user_id: int, provider_id: str, model: str, api_key: str, base_url: str) -> dict:
    info = provider(provider_id)
    if provider_id == "practice":
        model, key, base_url = "", "", ""
    else:
        model, base_url = clean_model(model), clean_address(info, base_url)
        key = chosen_key(db, user_id, provider_id, info, api_key)
        count_lookup(user_id)
        try:
            llm.check(chat_config(provider_id, model, key, base_url))
        except llm.Offline as err:
            raise WardenError(f"Not saved. {err}", 400) from None
    db.run("INSERT INTO wardens (user_id, provider, model, api_key, base_url, updated_at) VALUES (?, ?, ?, ?, ?, ?) "
           "ON CONFLICT(user_id) DO UPDATE SET provider = excluded.provider, model = excluded.model, "
           "api_key = excluded.api_key, base_url = excluded.base_url, updated_at = excluded.updated_at",
           (user_id, provider_id, model, vault.seal(key) if key else "", base_url, stamp()))
    return status(db, user_id)


def clear(db: Database, user_id: int) -> dict:
    db.run("DELETE FROM wardens WHERE user_id = ?", (user_id,))
    return status(db, user_id)


def fetch(url: str, headers: dict) -> dict:
    request = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "TheUnknown/1.0",
                                                   **headers})
    with urllib.request.urlopen(request, timeout=LOOKUP_TIMEOUT) as response:
        return json.loads(response.read(4_000_000).decode("utf-8"))


def chat_models(names: list[str]) -> list[str]:
    return [name for name in names if name and not any(word in name.lower() for word in NOT_CHAT)]


def openai_models(key: str, base_url: str) -> list[str]:
    data = fetch(f"{base_url or OPENAI_URL}/models", {"Authorization": f"Bearer {key}"} if key else {})
    return sorted(set(chat_models([item.get("id", "") for item in data.get("data", [])])))


def anthropic_models(key: str, base_url: str) -> list[str]:
    data = fetch("https://api.anthropic.com/v1/models?limit=1000", {"x-api-key": key, "anthropic-version": "2023-06-01"})
    return [item["id"] for item in data.get("data", []) if item.get("id")]


def google_models(key: str, base_url: str) -> list[str]:
    data = fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", {"x-goog-api-key": key})
    names = [item.get("name", "").removeprefix("models/") for item in data.get("models", [])
             if "generateContent" in item.get("supportedGenerationMethods", [])]
    return sorted(set(chat_models(names)), reverse=True)


def ollama_models(key: str, base_url: str) -> list[str]:
    data = fetch(f"{base_url}/api/tags", {})
    return sorted(item["name"] for item in data.get("models", []) if item.get("name"))


LISTERS = {"openai": openai_models, "compatible": openai_models, "anthropic": anthropic_models,
           "google": google_models, "ollama": ollama_models}


def models(db: Database, user_id: int, provider_id: str, api_key: str, base_url: str) -> list[str]:
    info = provider(provider_id)
    if provider_id not in LISTERS:
        return []
    base_url = clean_address(info, base_url)
    key = chosen_key(db, user_id, provider_id, info, api_key)
    count_lookup(user_id)
    try:
        names = LISTERS[provider_id](key, base_url)
    except Exception as err:
        raise WardenError(f"Could not get the list of models. {llm.explain(err)}", 400) from None
    return names[:MODELS_MAX]


def label(config: dict) -> str:
    if config["provider"] == "fake":
        return "Practice mode"
    name = CHAT_NAMES.get(config["provider"], config["provider"])
    if config["provider"] == "openai" and config.get("base_url"):
        name = "OpenAI-compatible service"
    return f"{name} · {config['model']}"


def key_hint(key: str) -> str:
    return f"…{key[-4:]}" if len(key) >= 12 else "saved"


def status(db: Database, user_id: int) -> dict:
    computer = settings.llm_settings()
    row = saved(db, user_id)
    mine = None
    if row is not None:
        key = saved_key(row)
        mine = {"provider": row["provider"], "model": row["model"], "base_url": row["base_url"],
                "key_hint": key_hint(key) if key else None, "key_lost": key is None, "updated_at": row["updated_at"]}
    own = config_for(db, user_id)
    active = own or computer
    return {"mine": mine,
            "active": {"label": label(active), "practice": active["provider"] == "fake",
                       "source": "you" if own else "computer"},
            "computer": {"label": label(computer), "practice": computer["provider"] == "fake"},
            "providers": [{"id": provider_id, **{name: value for name, value in info.items() if name != "chat"}}
                          for provider_id, info in PROVIDERS.items()]}
