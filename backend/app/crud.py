from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import db_models
from app.household_models import RecipeDraft
from app.ingredient_rules import classifications
from app.models import RecipeCreate


def recipe_to_dict(recipe: db_models.Recipe) -> dict:
    return {
        "id": recipe.id,
        "title": recipe.title,
        "category": recipe.category,
        "servings": recipe.servings,
        "is_favorite": recipe.is_favorite,
        "ingredients": [
            {
                "name": ingredient.name,
                "quantity": ingredient.quantity,
                "unit": ingredient.unit,
            }
            for ingredient in recipe.ingredients
        ],
        "preparation_tasks": [
            task.instruction
            for task in recipe.preparation_tasks
        ],
        "steps": [
            {
                "instruction": step.instruction,
            }
            for step in recipe.steps
        ],
    }


def get_recipe(
    db: Session,
    recipe_id: str,
) -> db_models.Recipe | None:
    return db.get(
        db_models.Recipe,
        recipe_id,
    )


def get_all_recipes(
    db: Session,
    q: str | None = None,
    category: str | None = None,
    favorite: bool | None = None,
    sort: str | None = None,
) -> list[db_models.Recipe]:
    statement = select(db_models.Recipe)

    if q is not None and q.strip():
        search_term = f"%{q.strip()}%"

        statement = statement.where(
            db_models.Recipe.title.ilike(search_term)
        )

    if category is not None and category.strip():
        statement = statement.where(
            db_models.Recipe.category.ilike(
            category.strip()
            )
        )

    if favorite is not None:
        statement = statement.where(
            db_models.Recipe.is_favorite
            == favorite
        )

    if sort == "title_asc":
        statement = statement.order_by(
            db_models.Recipe.title.asc()
        )

    elif sort == "title_desc":
        statement = statement.order_by(
            db_models.Recipe.title.desc()
        )

    return list(
        db.scalars(statement).all()
    )


def generate_recipe_id(
    db: Session,
) -> str:
    recipes = get_all_recipes(db)

    recipe_numbers = [
        int(recipe.id.split("-")[1])
        for recipe in recipes
        if recipe.id.startswith("recipe-")
        and recipe.id.split("-")[1].isdigit()
    ]

    next_number = max(
        recipe_numbers,
        default=0,
    ) + 1

    return f"recipe-{next_number:03d}"


def create_recipe(
    db: Session,
    recipe_create: RecipeCreate | RecipeDraft,
) -> db_models.Recipe:
    recipe = db_models.Recipe(
        id=f"web-{uuid4().hex}" if isinstance(recipe_create, RecipeDraft) else generate_recipe_id(db),
        title=recipe_create.title,
        category=recipe_create.category,
        servings=recipe_create.servings,
        is_favorite=False,
    )

    db.add(recipe)
    return update_recipe(db, recipe, recipe_create)


def update_recipe(
    db: Session,
    recipe: db_models.Recipe,
    recipe_update: RecipeCreate | RecipeDraft,
) -> db_models.Recipe:
    recipe.title = recipe_update.title
    recipe.category = recipe_update.category
    recipe.servings = recipe_update.servings

    recipe.ingredients.clear()

    recipe.ingredients.extend(
        [
            db_models.Ingredient(
                position=index,
                name=ingredient.name,
                quantity=ingredient.quantity,
                unit=ingredient.unit,
            )
            for index, ingredient
            in enumerate(recipe_update.ingredients)
            if ingredient.quantity is not None
        ]
    )

    recipe.preparation_tasks.clear()

    recipe.preparation_tasks.extend(
        [
            db_models.PreparationTask(
                position=index,
                instruction=instruction,
            )
            for index, instruction
            in enumerate(recipe_update.preparation_tasks)
        ]
    )

    recipe.steps.clear()

    recipe.steps.extend(
        [
            db_models.CookingStep(
                position=index,
                instruction=step.instruction,
            )
            for index, step
            in enumerate(recipe_update.steps)
        ]
    )

    if isinstance(recipe_update, RecipeDraft):
        if recipe_update.cuisines is not None:
            recipe.cuisines = classifications(recipe_update.cuisines)
            recipe.cuisine = next(iter(recipe.cuisines), None)
        elif "cuisine" in recipe_update.model_fields_set and recipe_update.cuisine != recipe.cuisine:
            recipe.cuisines = classifications(
                ([recipe_update.cuisine] if recipe_update.cuisine else []) + (recipe.cuisines or [])[1:]
            )
            recipe.cuisine = next(iter(recipe.cuisines), None)
        if recipe_update.menu_roles is not None:
            recipe.menu_roles = classifications(recipe_update.menu_roles)
            recipe.dish_type = next(iter(recipe.menu_roles), None)
        elif "dish_type" in recipe_update.model_fields_set and recipe_update.dish_type != recipe.dish_type:
            recipe.menu_roles = classifications(
                ([recipe_update.dish_type] if recipe_update.dish_type else []) + (recipe.menu_roles or [])[1:]
            )
            recipe.dish_type = next(iter(recipe.menu_roles), None)
        recipe.tags = recipe_update.tags
        recipe.preparation_minutes = recipe_update.preparation_minutes
        recipe.cooking_minutes = recipe_update.cooking_minutes
        recipe.unmeasured_ingredients = [
            ingredient.model_dump() | {"position": index}
            for index, ingredient in enumerate(recipe_update.ingredients)
            if ingredient.quantity is None
        ]

    db.commit()
    db.refresh(recipe)

    return recipe


def delete_recipe(
    db: Session,
    recipe: db_models.Recipe,
) -> None:
    db.delete(recipe)
    db.commit()

def update_recipe_favorite(
    db: Session,
    recipe: db_models.Recipe,
    is_favorite: bool,
) -> db_models.Recipe:
    recipe.is_favorite = is_favorite

    db.commit()
    db.refresh(recipe)

    return recipe
