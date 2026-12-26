from datetime import date
from decimal import Decimal
from math import isfinite
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.database import get_db
from app.db_models import ShoppingList
from app.household_models import Shopping, ShoppingItem, ShoppingUpdate
from app.planning import STALE_RECORD, check_version, get_menu_row, insert_unique, normalized

router = APIRouter(prefix="/api/shopping", tags=["shopping lists"])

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


def aggregate(dishes: list[dict]) -> list[ShoppingItem]:
    totals: dict[tuple[str, str], int] = {}
    items: list[dict] = []
    for dish in dishes:
        for amount in dish["ingredients"]:
            name, unit = amount["name"].strip(), amount["unit"].strip()
            quantity = amount["quantity"]
            if quantity is None:
                items.append({"name": name, "unit": unit, "quantity": None})
                continue
            scaled = Decimal(str(quantity)) * dish["servings"] / dish["recipe_servings"]
            conversion = UNITS.get(normalized(unit))
            if conversion is None:
                items.append({"name": name, "unit": unit, "quantity": scaled})
                continue
            base, factor = conversion
            key = (normalized(name), base)
            if key in totals:
                items[totals[key]]["quantity"] += scaled * factor
            else:
                totals[key] = len(items)
                items.append({"name": name, "unit": base, "quantity": scaled * factor})

    result = []
    for item in items:
        if item["quantity"] is not None:
            quantity = float(item["quantity"])
            if not isfinite(quantity) or quantity <= 0:
                raise HTTPException(422, "An ingredient quantity is outside the supported range.")
            item["quantity"] = quantity
        if not item["name"]:
            raise HTTPException(422, "One recipe has an ingredient without a name. Update the recipe and replace its menu entry.")
        result.append(ShoppingItem(id=uuid4().hex, **item))
    return result


@router.get("", response_model=list[date])
def list_shopping_days(db: Session = Depends(get_db)) -> list[date]:
    return list(db.scalars(select(ShoppingList.day).order_by(ShoppingList.day.desc())))


@router.get("/{day}", response_model=Shopping)
def get_shopping(day: date, db: Session = Depends(get_db)) -> ShoppingList:
    shopping = db.get(ShoppingList, day)
    if shopping is None:
        raise HTTPException(404, "No shopping list for this date.")
    return shopping


@router.post("/{day}", response_model=Shopping, status_code=201)
def generate_shopping(day: date, db: Session = Depends(get_db)) -> ShoppingList:
    if db.get(ShoppingList, day) is not None:
        raise HTTPException(409, "A shopping list already exists. Open it to keep your changes.")
    menu = get_menu_row(db, day)
    items = [item.model_dump() for item in aggregate(menu.dishes)]
    shopping = ShoppingList(day=day, version=uuid4().hex, items=items)
    insert_unique(db, shopping, "A shopping list already exists. Open it to keep your changes.")
    return shopping


@router.put("/{day}", response_model=Shopping)
def save_shopping(day: date, draft: ShoppingUpdate, db: Session = Depends(get_db)) -> dict:
    check_version(get_shopping(day, db).version, draft.version)
    version = uuid4().hex
    items = [item.model_dump() for item in draft.items]
    result = db.execute(update(ShoppingList).where(
        ShoppingList.day == day, ShoppingList.version == draft.version,
    ).values(items=items, version=version))
    if result.rowcount != 1:
        raise HTTPException(409, STALE_RECORD)
    db.commit()
    return {"day": day, "version": version, "items": items}
