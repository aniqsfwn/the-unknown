import re

from twenty import rules

ALL = {secret["id"] for secret in rules.SECRETS}


def topic(pattern: str, yes: str = "", sometimes: str = "") -> tuple[re.Pattern, dict[str, str]]:
    answers = {secret_id: "no" for secret_id in ALL}
    answers.update({secret_id: "sometimes" for secret_id in sometimes.split()})
    answers.update({secret_id: "yes" for secret_id in yes.split()})
    return re.compile(pattern), answers


TOPICS = [
    topic(r"\b(animals?|creatures?|beasts?|wildlife)\b", "elephant penguin"),
    topic(r"\bmammals?\b", "elephant"),
    topic(r"\bbirds?\b|\bfeathers?\b|\bbeaks?\b", "penguin"),
    topic(r"\b(a|an) (fish|reptile|insect|bug|snake|dog|cat|horse|monkey)\b"),
    topic(r"\b(is it|it is) (a |an )?(person|human|man|woman|child|people)\b"),
    topic(r"\b(foods?|edible|eat it|eat them|eaten|tastes?|tasty|snacks?|meals?|dish|delicious|ingredients?|cook|cooked|cooking|nutritious)\b",
          "pizza banana"),
    topic(r"\bfruits?\b", "banana"),
    topic(r"\bvegetables?\b"),
    topic(r"\b(a|an) plant\b|\bplant based\b", "", "banana"),
    topic(r"\b(objects?|items?|tools?|devices?|gadgets?|equipment|machines?)\b", "bicycle guitar umbrella telescope"),
    topic(r"\b(places?|locations?|landmarks?|destinations?|site)\b|\b(visit|go to|travel to|been to) it\b",
          "pyramid moon"),
    topic(r"\b(buildings?|structures?|monuments?|tombs?|graves?|buried|burial|kings?|pharaohs?|mumm(y|ies))\b", "pyramid"),
    topic(r"\b(alive|living|life|organism|breathes?|breathing|born|dies?)\b", "elephant penguin"),
    topic(r"\b(grows?|growing)\b", "elephant penguin banana"),
    topic(r"\b(made by|built by|created by|invented|man made|manmade|human made|handmade|manufactured|artificial|factory|"
          r"people make|humans make|people built|humans built|people made|humans made)\b",
          "pizza bicycle guitar umbrella pyramid telescope"),
    topic(r"\b(natural|nature|naturally)\b", "elephant penguin banana moon"),
    topic(r"\b(big|bigger|large|larger|huge|giant|enormous|massive|tall|taller|heavy|heavier)\b", "elephant pyramid moon", "telescope"),
    topic(r"\b(small|smaller|tiny|little|fits? in (your|a|my) (hand|pocket|bag))\b", "banana", "pizza umbrella penguin"),
    topic(r"\b(carry|carried|hold|holding|pick it up|portable|lift)\b", "banana pizza umbrella guitar", "telescope bicycle"),
    topic(r"\b(outdoors?|outside|in the wild|wild)\b", "elephant penguin pyramid bicycle umbrella moon", "banana telescope guitar"),
    topic(r"\b(indoors?|in (a|the|your) (house|home|kitchen|room)|at home|household)\b", "pizza banana guitar",
          "telescope umbrella bicycle"),
    topic(r"\b(space|sky|planets?|orbits?|orbiting|universe)\b", "moon", "telescope"),
    topic(r"\b(stars?|astronom\w*)\b", "telescope"),
    topic(r"\b(night|dark)\b", "moon telescope"),
    topic(r"\b(sea|ocean|swims?|swimming)\b", "penguin", "elephant"),
    topic(r"\b(rain|rains|raining|rainy|dry|weather|storms?|wet)\b", "umbrella", "penguin"),
    topic(r"\b(cold|ice|icy|snow|snowy|antarctic\w*|freezing|frozen|polar)\b", "penguin", "moon"),
    topic(r"\b(eaten|served|cooked|best|baked) (hot|warm)\b|\bhot (food|meal|dish)\b", "pizza"),
    topic(r"(?<!eaten )(?<!served )(?<!cooked )(?<!best )(?<!baked )\b(hot|warm|heat|tropical|sunny|humid)\b(?! (food|meal|dish))",
          "banana pyramid elephant", "pizza moon"),
    topic(r"\b(desert|sand|sandy)\b", "pyramid"),
    topic(r"\begypt\w*\b", "pyramid"),
    topic(r"\bafrica\w*\b", "elephant pyramid", "banana penguin"),
    topic(r"\basia\w*\b", "elephant banana"),
    topic(r"\b(italy|italian)\b", "pizza"),
    topic(r"\bon (the |our )?(earth|planet)\b", " ".join(sorted(ALL - {"moon"}))),
    topic(r"\b(metal|metallic|steel|iron|alumin\w*)\b", "bicycle telescope", "umbrella guitar"),
    topic(r"\b(wood|wooden|timber)\b", "guitar"),
    topic(r"\b(stone|stones|rock|rocks|rocky|bricks?)\b", "pyramid moon"),
    topic(r"\b(glass|lens|lenses|mirrors?)\b", "telescope"),
    topic(r"\bplastic\b", "", "umbrella bicycle telescope"),
    topic(r"\b(fabric|cloth|cotton|nylon|waterproof)\b", "umbrella"),
    topic(r"\b(dough|bread|baked?|baking|oven|cheese|cheesy|tomato\w*|sauce|crust|toppings?|slices?)\b", "pizza"),
    topic(r"\b(peel|peeled|peeling)\b", "banana"),
    topic(r"\bskin\b", "banana elephant", "penguin"),
    topic(r"\b(sweet|sugar|sugary|dessert)\b", "banana"),
    topic(r"\b(salt|salty|savou?ry)\b", "pizza"),
    topic(r"\b(soft|squishy)\b", "banana pizza", "elephant penguin"),
    topic(r"\b(hard|solid)\b", "pyramid moon bicycle guitar telescope", "umbrella"),
    topic(r"\b(electric\w*|electronic\w*|battery|batteries|plug|plugged|powered|engine|motor|computers?|screens?|digital)\b",
          "", "guitar telescope bicycle"),
    topic(r"\b(transport\w*|ride|riding|vehicle|get around|commut\w*|wheels?|pedals?|way to travel|used (for|to) travel)\b",
          "bicycle"),
    topic(r"\b(music|musical|strings?|strum\w*|songs?|tunes?|melod\w*)\b", "guitar"),
    topic(r"\binstruments?\b", "guitar", "telescope"),
    topic(r"\b(play|plays|played|playing)\b", "guitar", "bicycle"),
    topic(r"\b(sounds?|noise|noisy|loud)\b", "guitar elephant penguin", "bicycle"),
    topic(r"\b(look at|see far|far away|far things|closer|magnif\w*|zoom|observe|observing|observation)\b", "telescope"),
    topic(r"\b(shines?|shining|glows?|glowing|bright|light up|reflects? light|lights? at night)\b", "moon"),
    topic(r"\b(fly|flies|flying|flight)\b"),
    topic(r"\b(wings?|flippers?)\b", "penguin"),
    topic(r"\b(legs?|feet|paws?)\b", "elephant penguin"),
    topic(r"\b(walked on|stood on|landed on|visited|been there|go there|tourists?)\b", "moon pyramid"),
    topic(r"\b(trunk|tusks?)\b", "elephant"),
    topic(r"\bears?\b", "elephant", "penguin"),
    topic(r"\btails?\b", "elephant penguin"),
    topic(r"\b(chains?|handlebars?|bells?|saddle|tyres?|tires?|spokes?|brakes?)\b", "bicycle"),
    topic(r"\b(neck|frets?)\b", "guitar", "elephant penguin"),
    topic(r"\bhandles?\b", "umbrella", "bicycle"),
    topic(r"\b(opens?|closes?|folds?|folding|collaps\w*)\b", "umbrella", "telescope"),
    topic(r"\b(tubes?|cylinder\w*)\b", "telescope"),
    topic(r"\b(craters?|dust|dusty)\b", "moon", "pyramid"),
    topic(r"\b(pointed|pointy|triangle\w*|triangular)\b", "pyramid"),
    topic(r"\b(round|circle|circular|sphere|spherical|ball)\b", "pizza moon", "telescope"),
    topic(r"\bflat\b", "pizza"),
    topic(r"\b(long|curved?|bends?)\b", "banana telescope", "guitar"),
    topic(r"\b(air|atmosphere|oxygen)\b", "pyramid"),
    topic(r"\byellow\b", "banana", "pizza"),
    topic(r"\b(grey|gray|silver)\b", "elephant moon", "bicycle telescope"),
    topic(r"\b(black|white)\b", "penguin", "moon bicycle guitar umbrella telescope"),
    topic(r"\b(red|orange)\b", "", "pizza bicycle umbrella guitar"),
    topic(r"\b(brown|beige|tan|golden)\b", "", "guitar pyramid pizza"),
    topic(r"\bgreen\b", "", "banana"),
    topic(r"\b(ancient|thousands? of years|very old|prehistoric)\b", "pyramid moon", "elephant penguin"),
    topic(r"\b(hundreds? of years|centuries|long ago|old|history|historic\w*|in the past)\b",
          "pyramid moon umbrella guitar telescope pizza banana elephant penguin", "bicycle"),
    topic(r"\b(modern|new|recent\w*|technology|high tech)\b", "", "bicycle telescope"),
    topic(r"\b(buy|bought|sell|sold|shops?|stores?|supermarket|money|expensive|cheap|cost|costs|price)\b",
          "pizza banana bicycle guitar umbrella telescope"),
    topic(r"\b(dangerous|danger|hurt|harm\w*|bites?|kill|weapon|sharp)\b", "", "elephant"),
    topic(r"\b(famous|well known)\b", "pyramid moon", "elephant penguin pizza"),
    topic(r"\b(only one|one of a kind|unique)\b", "moon", "pyramid"),
    topic(r"\b(use|uses|used|using|useful)\b", "bicycle guitar umbrella telescope", "pizza banana pyramid"),
    topic(r"\b(drinks?|liquid|juice)\b"),
    topic(r"\bmeat\b", "", "pizza"),
    topic(r"\b(vegetarian|vegan)\b", "banana", "pizza"),
    topic(r"\b(herbivor\w*|eats? plants|eat grass|eats grass|eats leaves)\b", "elephant"),
    topic(r"\b(does it eat|do they eat|it eats|eats|feeds?|feeding|hungry|prey|hunts?|hunting)\b", "elephant penguin"),
    topic(r"\bfish\b", "penguin"),
    topic(r"\b(plants?|grass|leaves)\b", "elephant", "banana"),
    topic(r"\btrees?\b", "banana", "guitar"),
    topic(r"\b(pets?|domestic\w*|tame)\b", "", "elephant"),
    topic(r"\bzoos?\b", "elephant penguin"),
    topic(r"\b(farms?|farmed|farming|plantations?)\b", "banana", "pizza"),
]

STRENGTH = {"no": 0, "sometimes": 1, "yes": 2}
VAGUE = {"interesting", "good", "nice", "cool", "special", "important", "normal", "common", "fun", "boring", "weird",
         "strange", "real", "thing", "stuff"}


def normal(question: str) -> str:
    return " " + re.sub(r"[^a-z0-9]+", " ", question.lower()).strip() + " "


def named(text: str) -> set[str]:
    return {secret["id"] for secret in rules.SECRETS
            if any(re.search(rf"\b{re.escape(name)}\b", text) for name in rules.names(secret["id"]))}


def from_facts(secret_id: str, text: str) -> str:
    words = rules.meaningful_words(text)
    if not words:
        return "unclear"
    facts = rules.BY_ID[secret_id]["facts"]
    negative = [fact for fact in facts if re.search(r"\b(cannot|can't|not|no)\b", fact)]
    positive = [fact for fact in facts if fact not in negative]
    if words & rules.meaningful_words(" ".join(positive)):
        return "yes"
    return "unclear" if words <= VAGUE else "no"


def answer(secret_id: str, question: str) -> str:
    if secret_id not in rules.BY_ID:
        return "unclear"
    text = normal(question)
    asked, _, compared = text.partition(" than ")
    if secret_id in named(f" {compared} "):
        return "no"
    mentioned = named(asked)
    if mentioned:
        return "yes" if secret_id in mentioned else "no"
    matched = [answers[secret_id] for pattern, answers in TOPICS if pattern.search(text)]
    if not matched:
        return from_facts(secret_id, question)
    if " or " in text and len(matched) > 1:
        return "unclear"
    return min(matched, key=STRENGTH.get)
