import re
import secrets

from twenty import settings

MAX_QUESTIONS = 20
HINT_AFTER = 10
MAX_LINE = 200

SECRETS = [
    {"id": "elephant", "name": "elephant", "aliases": ["elephants"], "category": "animal",
     "facts": ["it is an animal", "it is very big", "it has a trunk", "it has four legs", "it is grey",
               "it has large ears", "it eats plants", "it lives in Africa or Asia"]},
    {"id": "penguin", "name": "penguin", "aliases": ["penguins"], "category": "animal",
     "facts": ["it is an animal", "it is a bird", "it cannot fly", "it swims in the sea", "it is black and white",
               "it lives where it is cold", "it eats fish"]},
    {"id": "pizza", "name": "pizza", "aliases": ["pizzas"], "category": "food",
     "facts": ["it is a food", "it is round and flat", "it is baked in an oven", "it has cheese on top",
               "it has tomato sauce", "it is cut into slices", "it comes from Italy"]},
    {"id": "banana", "name": "banana", "aliases": ["bananas"], "category": "food",
     "facts": ["it is a food", "it is a fruit", "it is yellow", "it is long and curved", "it has a peel",
               "it grows on trees", "it is sweet", "it grows in warm places"]},
    {"id": "bicycle", "name": "bicycle", "aliases": ["bicycles", "bike", "bikes", "cycle"], "category": "object",
     "facts": ["it is an object", "it has two wheels", "it has pedals", "you ride it", "it has a chain",
               "it has handlebars", "it is a way to travel", "it needs no fuel"]},
    {"id": "guitar", "name": "guitar", "aliases": ["guitars"], "category": "object",
     "facts": ["it is an object", "it is a musical instrument", "it has strings", "it is often made of wood",
               "you play it with your fingers", "it makes music", "it has a long neck"]},
    {"id": "umbrella", "name": "umbrella", "aliases": ["umbrellas", "brolly"], "category": "object",
     "facts": ["it is an object", "it keeps you dry", "it is used in the rain", "it opens and closes",
               "it has a handle", "you hold it over your head", "it can fold up"]},
    {"id": "pyramid", "name": "pyramid", "aliases": ["pyramids"], "category": "place",
     "facts": ["it is a place", "it is very old", "it is in Egypt", "it is made of stone", "it has a pointed top",
               "kings were buried inside", "it stands in the desert"]},
    {"id": "moon", "name": "moon", "aliases": ["moons"], "category": "place",
     "facts": ["it is a place", "it is in space", "it goes around the earth", "it shines at night",
               "it has craters", "people have walked on it", "it is round", "it has no air"]},
    {"id": "telescope", "name": "telescope", "aliases": ["telescopes"], "category": "object",
     "facts": ["it is an object", "it makes far things look closer", "it is used to look at stars",
               "it has lenses", "it is a long tube", "scientists use it", "it is used at night"]},
]

BY_ID = {secret["id"]: secret for secret in SECRETS}

SMALL_WORDS = {"a", "an", "the", "is", "it", "its", "it's", "does", "do", "did", "have", "has", "had", "can",
               "could", "be", "are", "was", "were", "of", "to", "in", "on", "at", "for", "with", "or", "and",
               "you", "your", "i", "me", "my", "this", "that", "what", "which", "kind", "thing", "something",
               "there", "very", "much", "any", "some", "usually", "often", "ever", "made", "like"}


class BadMove(Exception):
    pass


def pick_secret() -> str:
    return secrets.choice(SECRETS)["id"]


def clean_line(text: str) -> str:
    line = settings.clean_text(text or "")
    if not 2 <= len(line) <= MAX_LINE:
        raise BadMove(f"Write 2 to {MAX_LINE} characters.")
    return line


def normal(text: str) -> str:
    words = re.sub(r"[^a-z0-9]+", " ", settings.clean_text(text).lower()).strip()
    return re.sub(r"^(a|an|the) ", "", words)


def names(secret_id: str) -> list[str]:
    secret = BY_ID[secret_id]
    return [secret["name"], *secret["aliases"]]


def is_correct(secret_id: str, guess: str) -> bool:
    return normal(guess) in names(secret_id)


def mentions_secret(secret_id: str, text: str) -> bool:
    pattern = r"\b(" + "|".join(re.escape(name) for name in names(secret_id)) + r")\b"
    return re.search(pattern, text, re.IGNORECASE) is not None


def fallback_hint(secret_id: str) -> str:
    facts = [fact for fact in BY_ID[secret_id]["facts"][1:] if not mentions_secret(secret_id, fact)]
    fact = secrets.choice(facts)
    return fact[0].upper() + fact[1:] + "."


def stem(word: str) -> str:
    return word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss") else word


def meaningful_words(text: str) -> set[str]:
    return {stem(word) for word in re.findall(r"[a-z']+", text.lower()) if word not in SMALL_WORDS}

