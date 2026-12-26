from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import crud
from app.database import get_db
from app.db_models import Recipe
from app.household_models import ImportDraft, ManagedRecipe, RecipeDraft

router = APIRouter(prefix="/api/library", tags=["recipe management"])


def managed_recipe(recipe: Recipe) -> dict:
    data = crud.recipe_to_dict(recipe)
    for ingredient in sorted(recipe.unmeasured_ingredients or [], key=lambda item: item["position"]):
        data["ingredients"].insert(ingredient["position"], ingredient)
    return data | {
        "cuisine": recipe.cuisine,
        "dish_type": recipe.dish_type,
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


def require_recipe(db: Session, recipe_id: str) -> Recipe:
    recipe = crud.get_recipe(db, recipe_id)
    if recipe is None:
        raise HTTPException(404, "Recipe not found")
    return recipe
