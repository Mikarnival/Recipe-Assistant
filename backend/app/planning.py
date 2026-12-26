from datetime import date
from random import choice
from unicodedata import normalize
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.db_models import DailyMenu, Recipe, ShoppingList
from app.household_models import Menu, MenuRequest, MenuSlot, ServingChange, Versioned
from app.recipe_management import managed_recipe

router = APIRouter(prefix="/api/menus", tags=["menu planning"])
STALE_RECORD = "This record changed in another view. Reload before trying again."


def normalized(value: str) -> str:
    return " ".join(normalize("NFKC", value).casefold().split())


def pick_recipe(recipes: list[Recipe], dish_type: str | None, excluded: set[str]) -> Recipe:
    candidates = [
        recipe for recipe in recipes
        if recipe.id not in excluded
        and (dish_type is None or normalized(recipe.dish_type or "") == normalized(dish_type))
    ]
    if not candidates:
        requirement = f' for “{dish_type}”' if dish_type else ""
        raise HTTPException(409, f"Insufficient distinct recipes{requirement}. Change the rules or add recipes.")
    return choice(candidates)


def catalog(db: Session) -> list[Recipe]:
    return list(db.scalars(select(Recipe).options(selectinload(Recipe.ingredients))))


def snapshot(recipe: Recipe, slot: MenuSlot) -> dict:
    ingredients = [
        {field: amount[field] for field in ("name", "quantity", "unit")}
        for amount in managed_recipe(recipe)["ingredients"]
    ]
    return slot.model_dump() | {
        "recipe_id": recipe.id,
        "title": recipe.title,
        "recipe_servings": recipe.servings,
        "ingredients": ingredients,
    }


def insert_unique(db: Session, row: DailyMenu | ShoppingList, message: str) -> None:
    db.add(row)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, message) from error


def get_menu_row(db: Session, day: date) -> DailyMenu:
    menu = db.get(DailyMenu, day)
    if menu is None:
        raise HTTPException(404, "No menu for this date.")
    return menu


def check_version(actual: str, expected: str) -> None:
    if actual != expected:
        raise HTTPException(409, STALE_RECORD)


def save_dishes(db: Session, day: date, version: str, dishes: list[dict]) -> dict:
    next_version = uuid4().hex
    result = db.execute(update(DailyMenu).where(
        DailyMenu.day == day, DailyMenu.version == version,
    ).values(dishes=dishes, version=next_version))
    if result.rowcount != 1:
        raise HTTPException(409, STALE_RECORD)
    db.commit()
    return {"day": day, "version": next_version, "dishes": dishes}


@router.get("", response_model=list[date])
def list_menus(db: Session = Depends(get_db)) -> list[date]:
    return list(db.scalars(select(DailyMenu.day).order_by(DailyMenu.day.desc())))


@router.get("/{day}", response_model=Menu)
def get_menu(day: date, db: Session = Depends(get_db)) -> DailyMenu:
    return get_menu_row(db, day)


@router.post("/{day}", response_model=Menu, status_code=201)
def create_menu(day: date, draft: MenuRequest, db: Session = Depends(get_db)) -> DailyMenu:
    if db.get(DailyMenu, day) is not None:
        raise HTTPException(409, "A menu already exists for this date.")
    recipes = catalog(db)
    used = set()
    dishes = [{} for _ in draft.slots]
    # Allocate exact dish types before any wildcard slots, preserving displayed order.
    for index, slot in sorted(enumerate(draft.slots), key=lambda entry: entry[1].dish_type is None):
        recipe = pick_recipe(recipes, slot.dish_type, used)
        used.add(recipe.id)
        dishes[index] = snapshot(recipe, slot)
    menu = DailyMenu(day=day, version=uuid4().hex, dishes=dishes)
    insert_unique(db, menu, "A menu already exists for this date.")
    return menu


def menu_dish(db: Session, day: date, index: int, version: str) -> tuple[DailyMenu, dict]:
    menu = get_menu_row(db, day)
    check_version(menu.version, version)
    if not 0 <= index < len(menu.dishes):
        raise HTTPException(404, "Menu dish not found.")
    return menu, menu.dishes[index]


@router.post("/{day}/dishes/{index}/replacement", response_model=Menu)
def replace_dish(day: date, index: int, change: Versioned, db: Session = Depends(get_db)) -> dict:
    menu, dish = menu_dish(db, day, index, change.version)
    slot = MenuSlot(dish_type=dish["dish_type"], servings=dish["servings"])
    recipe = pick_recipe(catalog(db), slot.dish_type, {item["recipe_id"] for item in menu.dishes})
    dishes = list(menu.dishes)
    dishes[index] = snapshot(recipe, slot)
    return save_dishes(db, day, change.version, dishes)


@router.patch("/{day}/dishes/{index}", response_model=Menu)
def change_servings(day: date, index: int, change: ServingChange, db: Session = Depends(get_db)) -> dict:
    menu, dish = menu_dish(db, day, index, change.version)
    dishes = list(menu.dishes)
    dishes[index] = dish | {"servings": change.servings}
    return save_dishes(db, day, change.version, dishes)


@router.delete("/{day}", status_code=204)
def remove_menu(day: date, version: str, db: Session = Depends(get_db)) -> Response:
    check_version(get_menu_row(db, day).version, version)
    result = db.execute(delete(DailyMenu).where(DailyMenu.day == day, DailyMenu.version == version))
    if result.rowcount != 1:
        raise HTTPException(409, STALE_RECORD)
    db.commit()
    return Response(status_code=204)
