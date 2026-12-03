import logging
import re
import time
import urllib.error
from contextlib import contextmanager
from contextvars import ContextVar

from langchain.chat_models import init_chat_model
from pydantic import BaseModel, ValidationError

from twenty import practice
from twenty import settings
from twenty.meter import meter

log = logging.getLogger("llm")

ACTIVE: ContextVar[dict | None] = ContextVar("warden", default=None)

REASONS = {
    400: "The AI service turned the request down. Check the API key and the model name.",
    401: "The AI service refused the API key.",
    403: "The AI service refused the API key, or this key may not use that model.",
    404: "The AI service does not know that model, or the address is wrong.",
    429: "The AI service is limiting this key: too many requests, or its credit has run out.",
}


class BadReply(Exception):
    pass


class Offline(Exception):
    def __init__(self, message: str, key_refused: bool = False):
        super().__init__(message)
        self.key_refused = key_refused
        self.source = "computer"


def current() -> dict:
    return ACTIVE.get() or settings.llm_settings()


@contextmanager
def using(config: dict | None):
    token = ACTIVE.set(config)
    try:
        yield
    finally:
        ACTIVE.reset(token)


def status_of(err: BaseException) -> int | None:
    for value in (getattr(err, "status_code", None), getattr(err, "code", None), getattr(err, "status", None)):
        if isinstance(value, int) and 100 <= value < 600:
            return value
    return None


def chain_of(err: BaseException) -> list[BaseException]:
    chain = []
    while err is not None and err not in chain and len(chain) < 6:
        chain.append(err)
        err = err.__cause__ or err.__context__
    return chain


def refused_key(err: BaseException) -> bool:
    return any(status_of(item) in (401, 403) for item in chain_of(err))


def explain(err: BaseException) -> str:
    chain = chain_of(err)
    for item in chain:
        status = status_of(item)
        if status in REASONS:
            return REASONS[status]
        if status and status >= 500:
            return "The AI service is having trouble right now. Try again in a minute."
    for item in chain:
        name = type(item).__name__
        if isinstance(item, (urllib.error.URLError, ConnectionError, TimeoutError)) or "Connect" in name or "Timeout" in name:
            return "Could not reach the AI service. Check the address and your internet connection."
    return f"The AI service returned an error ({type(err).__name__})."


def get_llm(config: dict | None = None, timeout: int = 60):
    config = config or current()
    options = {"timeout": timeout}
    if config["api_key"]:
        options["api_key"] = config["api_key"]
    if config["base_url"]:
        options["base_url"] = config["base_url"]
    return init_chat_model(model=config["model"], model_provider=config["provider"], **options)


def check(config: dict) -> None:
    if config["provider"] == "fake":
        return
    try:
        get_llm(config, timeout=25).invoke([("human", "Reply with the single word: ready")])
    except Exception as err:
        log.warning("Connection check failed (%s)", type(err).__name__)
        raise Offline(explain(err), refused_key(err)) from err


def ask(system: str, user: str) -> str:
    started = time.perf_counter()
    config = current()
    if config["provider"] == "fake":
        text = practice.reply(system, user)
        meter.record(time.perf_counter() - started, 0, 0)
        return text
    message = get_llm(config).invoke([("system", system), ("human", user)])
    usage = message.usage_metadata or {}
    meter.record(time.perf_counter() - started, usage.get("input_tokens", 0), usage.get("output_tokens", 0))
    return message.text


def ask_json(system: str, user: str, shape: type[BaseModel], tries: int = 2) -> BaseModel:
    fields = ", ".join(shape.model_fields)
    system = f"{system}\nReply with only a JSON object with the fields {fields}."
    failure = None
    for attempt in range(1, tries + 1):
        try:
            reply = ask(system, user)
        except Exception as err:
            failure = err
            log.warning("Attempt %s: model call failed (%s)", attempt, type(err).__name__)
            continue
        failure = None
        try:
            found = re.search(r"\{.*\}", reply, re.DOTALL)
            if found:
                return shape.model_validate_json(found.group(0))
            log.warning("Attempt %s: no JSON object in the reply", attempt)
        except ValidationError as err:
            log.warning("Attempt %s: reply did not match %s (%s errors)", attempt, shape.__name__, err.error_count())
    if failure is not None:
        raise Offline(explain(failure), refused_key(failure)) from failure
    raise BadReply(f"No valid {shape.__name__} after {tries} tries")
