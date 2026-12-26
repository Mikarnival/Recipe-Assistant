from datetime import date
from random import choice, shuffle
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.db_models import DailyMenu, Recipe, ShoppingList
from app.household_models import Menu, MenuIngredients, MenuRequest, MenuSlot, RegenerateMenu, ServingChange, Versioned
from app.ingredient_rules import normalized, requirements, scale_amounts
from app.recipe_management import managed_recipe
from app.shopping_sync import refresh_pristine

router = APIRouter(prefix="/api/menus", tags=["menu planning"])
STALE_RECORD = "This record changed in another view. Reload before trying again."


def eligible(recipe: Recipe, role: str | None) -> bool:
    roles = recipe.menu_roles if recipe.menu_roles is not None else ([recipe.dish_type] if recipe.dish_type else [])
    return role is None or any(normalized(label) == normalized(role) for label in roles)


def match_slots(recipes: list[Recipe], slots: list[MenuSlot]) -> list[Recipe]:
    candidates = [[recipe for recipe in recipes if eligible(recipe, slot.dish_type)] for slot in slots]
    for options in candidates:
        shuffle(options)
    owner: dict[str, int] = {}
    assigned: dict[int, Recipe] = {}

    def assign(index: int, visited: set[str]) -> bool:
        for recipe in candidates[index]:
            if recipe.id in visited:
                continue
            visited.add(recipe.id)
            previous = owner.get(recipe.id)
            if previous is None or assign(previous, visited):
                owner[recipe.id] = index
                assigned[index] = recipe
                return True
        return False

    # An augmenting path can move a flexible dish to another slot rather than rejecting a feasible menu.
    for index in sorted(range(len(slots)), key=lambda index: len(candidates[index])):
        if not assign(index, set()):
            raise HTTPException(409, "Insufficient distinct recipes for this combination. Change the roles or add recipes.")
    return [assigned[index] for index in range(len(slots))]


def pick_recipe(recipes: list[Recipe], dish_type: str | None, excluded: set[str]) -> Recipe:
    candidates = [
        recipe for recipe in recipes
        if recipe.id not in excluded
        and eligible(recipe, dish_type)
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
    previous_dishes = get_menu_row(db, day).dishes
    next_version = uuid4().hex
    result = db.execute(update(DailyMenu).where(
        DailyMenu.day == day, DailyMenu.version == version,
    ).values(dishes=dishes, version=next_version))
    if result.rowcount != 1:
        raise HTTPException(409, STALE_RECORD)
    refresh_pristine(db, day, dishes, next_version, previous_dishes)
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
    dishes = generate_dishes(db, draft.slots)
    menu = DailyMenu(day=day, version=uuid4().hex, dishes=dishes)
    refresh_pristine(db, day, dishes, menu.version)
    insert_unique(db, menu, "A menu already exists for this date.")
    return menu


def generate_dishes(db: Session, slots: list[MenuSlot]) -> list[dict]:
    return [snapshot(recipe, slot) for recipe, slot in zip(match_slots(catalog(db), slots), slots, strict=True)]


@router.put("/{day}", response_model=Menu)
def regenerate_menu(day: date, draft: RegenerateMenu, db: Session = Depends(get_db)) -> dict:
    check_version(get_menu_row(db, day).version, draft.version)
    return save_dishes(db, day, draft.version, generate_dishes(db, draft.slots))


@router.patch("/{day}", response_model=Menu)
def change_menu_servings(day: date, change: ServingChange, db: Session = Depends(get_db)) -> dict:
    menu = get_menu_row(db, day)
    check_version(menu.version, change.version)
    dishes = [dish | {"servings": change.servings} for dish in menu.dishes]
    return save_dishes(db, day, change.version, dishes)


@router.get("/{day}/requirements", response_model=MenuIngredients)
def menu_requirements(day: date, db: Session = Depends(get_db)) -> dict:
    menu = get_menu_row(db, day)
    return {
        "requirements": requirements(menu.dishes),
        "dishes": [scale_amounts(dish["ingredients"], dish["servings"], dish["recipe_servings"])
                   for dish in menu.dishes],
    }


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
