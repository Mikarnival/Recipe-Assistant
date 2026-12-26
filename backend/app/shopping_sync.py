from datetime import date
from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.db_models import ShoppingList
from app.ingredient_rules import requirements


def new_item(amount: dict, existing_id: str | None = None) -> dict:
    return {**amount, "id": existing_id or uuid4().hex, "status": "needed"}


def reconcile(items: list[dict], state: dict | None, amounts: list[dict], menu_version: str) -> tuple[list[dict], dict]:
    """Keep retired generated rows and their allowance distinct from the current generated remainder."""
    state = state or {}
    automatic = {item["id"]: item for item in state.get("automatic", [])}
    live = {item["id"]: item for item in items}
    allowances = dict(state.get("allowances", {}))
    reusable = {}
    for item_id, previous in automatic.items():
        key = previous["source_key"]
        if live.get(item_id) == previous:
            reusable[key] = item_id
        elif key not in allowances or allowances[key] is not None:
            quantity = previous["quantity"]
            allowances[key] = (
                None if quantity is None
                else str(Decimal(allowances.get(key, "0")) + Decimal(str(quantity)))
            )

    intact = set(reusable.values())
    protected = [item for item in items if item["id"] not in intact]
    generated = []
    for amount in amounts:
        key = amount["source_key"]
        allowance = allowances.get(key, "0")
        if allowance is None:
            continue
        quantity = amount["quantity"]
        if quantity is not None:
            remainder = Decimal(str(quantity)) - Decimal(allowance)
            if remainder <= 0:
                continue
            amount = amount | {"quantity": float(remainder)}
        generated.append(new_item(amount, reusable.get(key)))
    return protected + generated, {
        "menu_version": menu_version,
        "requirements": amounts,
        "automatic": generated,
        "allowances": allowances,
    }


def recover_pristine(items: list[dict], previous_dishes: list[dict]) -> tuple[list[dict], dict] | None:
    try:
        amounts = requirements(previous_dishes)
    except HTTPException:
        return None
    expected = [
        {key: value for key, value in amount.items() if key != "source_key"} | {"status": "needed"}
        for amount in amounts
    ]
    if [{key: value for key, value in item.items() if key != "id"} for item in items] != expected:
        return None
    identified = [
        item | {"source_key": amount["source_key"]}
        for item, amount in zip(items, amounts, strict=True)
    ]
    return identified, {"automatic": identified, "allowances": {}}


def refresh_pristine(
    db: Session, day: date, dishes: list[dict], menu_version: str,
    previous_dishes: list[dict] | None = None,
) -> None:
    shopping = db.get(ShoppingList, day)
    if shopping is None:
        return
    items = shopping.items
    state = shopping.sync_state
    if state is None:
        recovered = recover_pristine(items, previous_dishes) if previous_dishes is not None else None
        if recovered is None:
            return
        items, state = recovered
    if state["allowances"] or items != state["automatic"]:
        return
    items, updated = reconcile(items, state, requirements(dishes), menu_version)
    db.execute(update(ShoppingList).where(
        ShoppingList.day == day, ShoppingList.version == shopping.version,
    ).values(items=items, sync_state=updated, version=uuid4().hex))
