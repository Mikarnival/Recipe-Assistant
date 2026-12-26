from decimal import Decimal
from math import isfinite
from unicodedata import normalize
import json

from fastapi import HTTPException

# Metric conversions and ordinary counts. Unrecognized or regional measures remain separate.
UNITS = {
    spelling: (base, Decimal(factor))
    for base, factor, spellings in (
        ("g", "1", ("g", "gram", "grams")),
        ("g", "1000", ("kg", "kilogram", "kilograms")),
        ("g", "0.001", ("mg", "milligram", "milligrams")),
        ("ml", "1", ("ml", "milliliter", "milliliters", "millilitre", "millilitres")),
        ("ml", "1000", ("l", "liter", "liters", "litre", "litres")),
        ("piece", "1", ("piece", "pieces", "pc", "pcs")),
    )
    for spelling in spellings
}


def normalized(value: str) -> str:
    return " ".join(normalize("NFKC", value).casefold().split())


def classifications(values: list[str]) -> list[str]:
    unique = {}
    for value in values:
        unique.setdefault(normalized(value), value)
    return list(unique.values())


def scaled_quantity(quantity: float, servings: int, original: int) -> Decimal:
    return Decimal(str(quantity)) * servings / original


def numeric(quantity: Decimal) -> float:
    result = float(quantity)
    if not isfinite(result) or result <= 0:
        raise HTTPException(422, "An ingredient quantity is outside the supported range.")
    return result


def scale_amounts(amounts: list[dict], servings: int, original: int) -> list[dict]:
    return [
        {**amount, "quantity": numeric(scaled_quantity(amount["quantity"], servings, original))}
        if amount["quantity"] is not None else amount
        for amount in amounts
    ]


def requirements(dishes: list[dict]) -> list[dict]:
    merged = {}
    ordered = []
    for dish in dishes:
        for index, amount in enumerate(dish["ingredients"]):
            name, unit = amount["name"].strip(), amount["unit"].strip()
            if not name:
                raise HTTPException(422, "A recipe ingredient has no name. Edit the recipe before generating requirements.")
            quantity = amount["quantity"]
            if quantity is None or normalized(unit) not in UNITS:
                key = json.dumps(["line", dish["recipe_id"], index, normalized(name), normalized(unit), quantity is None])
                value = None if quantity is None else numeric(scaled_quantity(quantity, dish["servings"], dish["recipe_servings"]))
                ordered.append({"name": name, "unit": unit, "quantity": value, "source_key": key})
                continue
            base, factor = UNITS[normalized(unit)]
            key = json.dumps(["merged", normalized(name), base])
            value = scaled_quantity(quantity, dish["servings"], dish["recipe_servings"]) * factor
            if key not in merged:
                merged[key] = {"name": name, "unit": base, "quantity": Decimal(0), "source_key": key}
                ordered.append(merged[key])
            merged[key]["quantity"] += value
    for item in merged.values():
        item["quantity"] = numeric(item["quantity"])
    return ordered
