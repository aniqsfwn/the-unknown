from twenty.settings import DEFAULT_MODEL

MODELS = [
    {"id": "gpt-6-luna", "name": "GPT-6 Luna", "note": "Cheapest",
     "input_price": 0.10, "output_price": 0.50, "cost_per_game": 0.00067, "seconds_per_question": 1.18},
    {"id": "gpt-5.6-luna", "name": "GPT-5.6 Luna", "note": "Balanced",
     "input_price": 0.20, "output_price": 1.20, "cost_per_game": 0.00075, "seconds_per_question": 1.03},
    {"id": "gpt-4.1-mini", "name": "GPT-4.1 mini", "note": "Fastest",
     "input_price": 0.40, "output_price": 1.60, "cost_per_game": 0.00124, "seconds_per_question": 0.90},
]
BY_ID = {model["id"]: model for model in MODELS}

assert MODELS[0]["id"] == DEFAULT_MODEL


def allowed(model: str) -> bool:
    return model in BY_ID
