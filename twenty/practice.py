import json
import re

from twenty import knowledge
from twenty import rules


def reply(system: str, user: str) -> str:
    found = re.search(r"The secret is ([a-z]+)\.", system)
    secret_id = found.group(1) if found else ""
    if "one-sentence hint" in system and secret_id in rules.BY_ID:
        return json.dumps({"hint": rules.fallback_hint(secret_id)})
    return json.dumps({"answer": knowledge.answer(secret_id, user)})
