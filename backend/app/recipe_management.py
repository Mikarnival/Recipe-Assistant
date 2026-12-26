from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app import crud
from app.database import get_db
from app.db_models import Recipe
from app.household_models import ImportDraft, ManagedRecipe, RecipeDraft, StoredAmount
from app.ingredient_rules import scale_amounts

router = APIRouter(prefix="/api/library", tags=["recipe management"])


def managed_recipe(recipe: Recipe) -> dict:
    data = crud.recipe_to_dict(recipe)
    for ingredient in sorted(recipe.unmeasured_ingredients or [], key=lambda item: item["position"]):
        data["ingredients"].insert(ingredient["position"], ingredient)
    return data | {
        "cuisine": recipe.cuisine,
        "dish_type": recipe.dish_type,
        "cuisines": recipe.cuisines if recipe.cuisines is not None else ([recipe.cuisine] if recipe.cuisine else []),
        "menu_roles": recipe.menu_roles if recipe.menu_roles is not None else ([recipe.dish_type] if recipe.dish_type else []),
        "tags": recipe.tags or [],
        "preparation_minutes": recipe.preparation_minutes,
        "cooking_minutes": recipe.cooking_minutes,
    }


@router.post("/recipe-preview", response_model=RecipeDraft)
def preview_recipe(draft: ImportDraft) -> dict:
    return draft.model_dump(exclude={"id", "is_favorite"})


@router.post("/recipes", response_model=ManagedRecipe, status_code=201)
def create_recipe(draft: RecipeDraft, db: Session = Depends(get_db)) -> dict:
    return managed_recipe(crud.create_recipe(db, draft))


@router.get("/recipes/{recipe_id}", response_model=ManagedRecipe)
def get_recipe(recipe_id: str, db: Session = Depends(get_db)) -> dict:
    return managed_recipe(require_recipe(db, recipe_id))


@router.put("/recipes/{recipe_id}", response_model=ManagedRecipe)
def update_recipe(recipe_id: str, draft: RecipeDraft, db: Session = Depends(get_db)) -> dict:
    return managed_recipe(crud.update_recipe(db, require_recipe(db, recipe_id), draft))


@router.get("/recipes/{recipe_id}/amounts", response_model=list[StoredAmount])
def recipe_amounts(recipe_id: str, servings: int = Query(gt=0, le=10000), db: Session = Depends(get_db)) -> list[dict]:
    recipe = require_recipe(db, recipe_id)
    return scale_amounts(managed_recipe(recipe)["ingredients"], servings, recipe.servings)


def require_recipe(db: Session, recipe_id: str) -> Recipe:
    recipe = crud.get_recipe(db, recipe_id)
    if recipe is None:
        raise HTTPException(404, "Recipe not found")
    return recipe
