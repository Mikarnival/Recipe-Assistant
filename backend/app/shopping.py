from datetime import date
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.database import get_db
from app.db_models import DailyMenu, ShoppingList
from app.household_models import ReconcileRequest, Shopping, ShoppingPreview, ShoppingUpdate
from app.ingredient_rules import requirements
from app.planning import STALE_RECORD, check_version, get_menu_row, insert_unique
from app.shopping_sync import reconcile

router = APIRouter(prefix="/api/shopping", tags=["shopping lists"])


def public_list(shopping: ShoppingList) -> dict:
    return {"day": shopping.day, "version": shopping.version, "items": [
        {key: value for key, value in item.items() if key != "source_key"} for item in shopping.items
    ]}


@router.get("", response_model=list[date])
def list_shopping_days(db: Session = Depends(get_db)) -> list[date]:
    return list(db.scalars(select(ShoppingList.day).order_by(ShoppingList.day.desc())))


def shopping_row(day: date, db: Session) -> ShoppingList:
    shopping = db.get(ShoppingList, day)
    if shopping is None:
        raise HTTPException(404, "No shopping list for this date.")
    return shopping


@router.get("/{day}", response_model=Shopping, response_model_exclude_unset=True)
def get_shopping(day: date, db: Session = Depends(get_db)) -> dict:
    return public_list(shopping_row(day, db))


@router.delete("/{day}", status_code=204)
def remove_shopping(day: date, version: str, db: Session = Depends(get_db)) -> Response:
    check_version(shopping_row(day, db).version, version)
    result = db.execute(delete(ShoppingList).where(ShoppingList.day == day, ShoppingList.version == version))
    if result.rowcount != 1:
        raise HTTPException(409, STALE_RECORD)
    db.commit()
    return Response(status_code=204)


@router.post("/{day}", response_model=Shopping, response_model_exclude_unset=True, status_code=201)
def generate_shopping(day: date, db: Session = Depends(get_db)) -> dict:
    if db.get(ShoppingList, day) is not None:
        raise HTTPException(409, "A shopping list already exists. Open it to keep your changes.")
    menu = get_menu_row(db, day)
    items, state = reconcile([], None, requirements(menu.dishes), menu.version)
    shopping = ShoppingList(day=day, version=uuid4().hex, items=items, sync_state=state)
    insert_unique(db, shopping, "A shopping list already exists. Open it to keep your changes.")
    return public_list(shopping)


@router.put("/{day}", response_model=Shopping, response_model_exclude_unset=True)
def save_shopping(day: date, draft: ShoppingUpdate, db: Session = Depends(get_db)) -> dict:
    shopping = shopping_row(day, db)
    check_version(shopping.version, draft.version)
    previous = {item["id"]: item for item in shopping.items}
    items = []
    for item in draft.items:
        old = previous.get(item.id, {})
        row = item.model_dump(exclude={"group"} if item.group is None else set())
        if "source_key" in old:
            row["source_key"] = old["source_key"]
        if "group" not in item.model_fields_set and "group" in old:
            row["group"] = old["group"]
        items.append(row)
    result = db.execute(update(ShoppingList).where(
        ShoppingList.day == day, ShoppingList.version == draft.version,
    ).values(items=items, version=uuid4().hex))
    if result.rowcount != 1:
        raise HTTPException(409, STALE_RECORD)
    db.commit()
    return public_list(shopping)


@router.get("/{day}/reconciliation", response_model=ShoppingPreview | None)
def preview(day: date, db: Session = Depends(get_db)) -> dict | None:
    shopping = shopping_row(day, db)
    menu = db.get(DailyMenu, day)
    state = shopping.sync_state
    if menu is None or (state and state["menu_version"] == menu.version):
        return None
    amounts = requirements(menu.dishes)
    items, _ = reconcile(shopping.items, state, amounts, menu.version)
    return {
        "version": shopping.version, "menu_version": menu.version,
        "previous": state["requirements"] if state else [],
        "requirements": amounts, "proposed": items, "legacy": state is None,
    }


@router.post("/{day}/reconciliation", response_model=Shopping, response_model_exclude_unset=True)
def apply_reconciliation(day: date, draft: ReconcileRequest, db: Session = Depends(get_db)) -> dict:
    shopping = shopping_row(day, db)
    menu = get_menu_row(db, day)
    check_version(shopping.version, draft.version)
    check_version(menu.version, draft.menu_version)
    if shopping.sync_state and shopping.sync_state["menu_version"] == menu.version:
        return public_list(shopping)
    items, state = reconcile(shopping.items, shopping.sync_state, requirements(menu.dishes), menu.version)
    current_menu = select(DailyMenu.day).where(DailyMenu.day == day, DailyMenu.version == draft.menu_version).exists()
    result = db.execute(update(ShoppingList).where(
        ShoppingList.day == day, ShoppingList.version == draft.version, current_menu,
    ).values(items=items, sync_state=state, version=uuid4().hex))
    if result.rowcount != 1:
        raise HTTPException(409, STALE_RECORD)
    db.commit()
    return public_list(shopping)
