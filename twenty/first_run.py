import re
import smtplib
import socket

from twenty import catalog, llm, mailer, settings
from twenty.accounts import EMAIL, AccountError, Limiter

KEY_URL = "https://platform.openai.com/api-keys"
KEY_MAX = 400
HOST_NAME = re.compile(r"[a-zA-Z0-9.-]{3,253}")
MAIL_SERVERS = {
    "gmail.com": ("smtp.gmail.com", 587), "googlemail.com": ("smtp.gmail.com", 587),
    "outlook.com": ("smtp-mail.outlook.com", 587), "hotmail.com": ("smtp-mail.outlook.com", 587),
    "live.com": ("smtp-mail.outlook.com", 587), "msn.com": ("smtp-mail.outlook.com", 587),
    "yahoo.com": ("smtp.mail.yahoo.com", 587), "ymail.com": ("smtp.mail.yahoo.com", 587),
}
MAIL_NAMES = ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "MAIL_FROM")

tries = Limiter(limit=20, seconds=5 * 60)


class SetupError(AccountError):
    pass


def key_hint(key: str) -> str:
    return f"…{key[-4:]}" if len(key) >= 12 else "saved"


def mail_server(address: str) -> tuple[str, int] | None:
    return MAIL_SERVERS.get(address.rpartition("@")[2].lower())


def status() -> dict:
    llm_config = settings.llm_settings()
    key = llm_config["api_key"]
    address = settings.setting("SMTP_USER", "")
    return {
        "done": settings.setup_done(),
        "key_hint": key_hint(key) if key else None,
        "key_from": "environment" if settings.from_environment("LLM_API_KEY") else "settings" if key else None,
        "model": llm_config["model"] if llm_config["provider"] == "openai" and catalog.allowed(llm_config["model"]) else settings.DEFAULT_MODEL,
        "models": catalog.MODELS,
        "default_model": settings.DEFAULT_MODEL,
        "email": address or None,
        "mail_host": settings.setting("SMTP_HOST", "") or None,
        "mail_port": int(settings.setting("SMTP_PORT", "587")) if settings.mail_ready() else None,
        "reset": mailer.reset_available(),
        "key_url": KEY_URL,
        "servers": {domain: {"host": host, "port": port} for domain, (host, port) in MAIL_SERVERS.items()},
    }


def count_try() -> None:
    if tries.blocked("setup"):
        raise SetupError("Too many tries. Wait a few minutes and try again.", 429)
    tries.record("setup")


def clean_key(api_key: str) -> str:
    key = (api_key or "").strip() or settings.setting("LLM_API_KEY", "")
    if not key:
        raise SetupError("Paste your OpenAI API key.", 422)
    if len(key) > KEY_MAX or any(char.isspace() for char in key):
        raise SetupError("That key does not look right. Copy it again, without spaces.", 422)
    return key


def clean_model(model: str) -> str:
    model = (model or "").strip() or settings.DEFAULT_MODEL
    if not catalog.allowed(model):
        raise SetupError("Choose one of the listed models.", 422)
    return model


def check_key(key: str, model: str) -> None:
    try:
        llm.check({"provider": "openai", "model": model, "api_key": key, "base_url": ""})
    except llm.Offline as err:
        raise SetupError(str(err), 400) from None


def test_key(api_key: str, model: str) -> dict:
    count_try()
    check_key(clean_key(api_key), clean_model(model))
    return {"ok": True, "detail": "The key works."}


def mail_settings(address: str, password: str, host: str, port: int | None) -> tuple[str, str, str, int]:
    address = settings.clean_text(address or "").lower()
    if not EMAIL.fullmatch(address):
        raise SetupError("Enter a valid email address, or press Skip email.", 422)
    if not password and address == settings.setting("SMTP_USER", "").lower():
        password = settings.setting("SMTP_PASSWORD", "")
    password = (password or "").replace(" ", "")
    if not password:
        raise SetupError("Enter the email app password, or press Skip email.", 422)
    guessed = mail_server(address)
    host = (host or "").strip() or (guessed[0] if guessed else "")
    port = port or (guessed[1] if guessed else 587)
    if not HOST_NAME.fullmatch(host):
        raise SetupError("Enter your provider's mail server, for example smtp.example.com.", 422)
    if not 1 <= port <= 65535:
        raise SetupError("The port is a number from 1 to 65535.", 422)
    return address, password, host, port


def mail_problem(err: Exception) -> str:
    if isinstance(err, smtplib.SMTPAuthenticationError):
        return "The mail server refused the address and app password. Check the app password."
    if isinstance(err, (socket.gaierror, ConnectionError, TimeoutError, socket.timeout)):
        return "Could not reach the mail server. Check the server and port."
    return f"The mail server returned an error ({type(err).__name__})."


def test_email(address: str, password: str, host: str, port: int | None) -> dict:
    count_try()
    address, password, host, port = mail_settings(address, password, host, port)
    try:
        mailer.send_test(address, host, port, password)
    except (smtplib.SMTPException, OSError) as err:
        raise SetupError(mail_problem(err), 400) from None
    return {"ok": True, "detail": f"A test email was sent to {address}."}


def save(api_key: str, model: str, address: str, password: str, host: str, port: int | None, skip_email: bool) -> dict:
    count_try()
    key, model = clean_key(api_key), clean_model(model)
    check_key(key, model)
    values = settings.saved()
    values.update({"LLM_PROVIDER": "openai", "LLM_MODEL": model, "LLM_API_KEY": key})
    values.pop("LLM_BASE_URL", None)
    if skip_email or not (address or "").strip():
        for name in MAIL_NAMES:
            values.pop(name, None)
    else:
        address, password, host, port = mail_settings(address, password, host, port)
        values.update({"SMTP_HOST": host, "SMTP_PORT": str(port), "SMTP_USER": address, "SMTP_PASSWORD": password,
                       "MAIL_FROM": f"{settings.GAME_NAME} <{address}>"})
    settings.save(values)
    return status()
