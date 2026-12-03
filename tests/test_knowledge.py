import pytest

from twenty import knowledge
from twenty import rules
from twenty.investigation import question_insight


@pytest.mark.parametrize("secret, question, expected", [
    ("elephant", "Is it alive?", "yes"),
    ("penguin", "Is it alive?", "yes"),
    ("telescope", "Is it alive?", "no"),
    ("penguin", "Can it fly?", "no"),
    ("moon", "Was it made by people?", "no"),
    ("pizza", "Was it made by people?", "yes"),
    ("pyramid", "Was it built by humans?", "yes"),
    ("elephant", "Is it bigger than a person?", "yes"),
    ("penguin", "Is it bigger than a person?", "no"),
    ("elephant", "Is it bigger than an elephant?", "no"),
    ("moon", "Is it bigger than an elephant?", "yes"),
    ("banana", "Can you eat it?", "yes"),
    ("guitar", "Can you eat it?", "no"),
    ("banana", "Is it a fruit?", "yes"),
    ("pizza", "Is it a fruit?", "no"),
    ("bicycle", "Is it made of metal?", "yes"),
    ("guitar", "Is it made of wood?", "yes"),
    ("bicycle", "Is it used for travel?", "yes"),
    ("umbrella", "Is it used in the rain?", "yes"),
    ("telescope", "Is it used to look at stars?", "yes"),
    ("moon", "Is it in space?", "yes"),
    ("moon", "Does it have air?", "no"),
    ("penguin", "Does it eat fish?", "yes"),
    ("penguin", "Is it a fish?", "no"),
    ("elephant", "Does it eat plants?", "yes"),
    ("penguin", "Does it eat plants?", "no"),
    ("pyramid", "Is it in Egypt?", "yes"),
    ("pizza", "Does it come from Italy?", "yes"),
    ("elephant", "Does it have a trunk?", "yes"),
    ("bicycle", "Does it have wheels?", "yes"),
    ("guitar", "Does it have strings?", "yes"),
    ("pizza", "Is it a pizza?", "yes"),
    ("banana", "Is it a pizza?", "no"),
    ("elephant", "Is it a big animal?", "yes"),
    ("penguin", "Is it a big animal?", "no"),
    ("guitar", "Is it a musical instrument?", "yes"),
    ("telescope", "Is it a musical instrument?", "no"),
    ("umbrella", "Does it open and close?", "yes"),
    ("moon", "Have people walked on it?", "yes"),
    ("pizza", "Is it an animal or a food?", "unclear"),
    ("guitar", "Is it interesting?", "unclear"),
    ("guitar", "Does it have a beard?", "no"),
    ("pizza", "Is it eaten hot?", "yes"),
    ("banana", "Is it eaten hot?", "no"),
    ("banana", "Does it grow somewhere warm?", "yes"),
    ("elephant", "Does it live somewhere hot?", "yes"),
    ("penguin", "Does it live somewhere hot?", "no"),
])
def test_practice_answers_make_sense(secret, question, expected):
    assert knowledge.answer(secret, question) == expected


def test_every_subject_says_yes_to_its_own_category():
    questions = {"animal": "Is it an animal?", "food": "Is it a food?", "object": "Is it an object?", "place": "Is it a place?"}
    for secret in rules.SECRETS:
        for category, question in questions.items():
            expected = "yes" if secret["category"] == category else "no"
            assert knowledge.answer(secret["id"], question) == expected, (secret["id"], question)


def test_each_category_can_be_split_by_a_starter_question():
    starters = ["Is it alive?", "Was it made by people?", "Is it bigger than a person?",
                "Would you normally find it outdoors?", "Is it mostly made of metal?"]
    for category in {secret["category"] for secret in rules.SECRETS}:
        pool = [secret["id"] for secret in rules.SECRETS if secret["category"] == category]
        assert any(len({knowledge.answer(secret_id, question) for secret_id in pool}) > 1 for question in starters), category


def test_unknown_subject_is_unclear():
    assert knowledge.answer("dragon", "Is it alive?") == "unclear"


def test_a_question_that_splits_the_category_is_sharp():
    assert question_insight("Is it yellow?", [], "food")["kind"] == "sharp"
