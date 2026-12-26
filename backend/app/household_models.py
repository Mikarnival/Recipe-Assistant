from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationInfo, field_validator
from app.models import RecipeDetail

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Servings = Annotated[int, Field(gt=0, le=10000)]
Quantity = Annotated[float, Field(gt=0, allow_inf_nan=False)]


class RecipeAmount(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Text
    quantity: Quantity | None = None
    unit: str = Field(default="", validate_default=True)

    @field_validator("unit")
    @classmethod
    def validate_unit(cls, value: str, info: ValidationInfo) -> str:
        value = value.strip()
        if info.data.get("quantity") is not None and not value:
            raise ValueError("A unit is required for a measured quantity")
        return value


class DraftStep(BaseModel):
    model_config = ConfigDict(extra="forbid")

    instruction: Text


class RecipeDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Text
    category: Text
    servings: Servings
    ingredients: list[RecipeAmount] = Field(min_length=1)
    preparation_tasks: list[Text] = Field(default_factory=list)
    steps: list[DraftStep] = Field(min_length=1)
    cuisine: Text | None = None
    dish_type: Text | None = None
    cuisines: list[Text] | None = None
    menu_roles: list[Text] | None = None
    tags: list[Text] = Field(default_factory=list)
    preparation_minutes: int | None = Field(default=None, ge=0)
    cooking_minutes: int | None = Field(default=None, ge=0)


class ImportDraft(RecipeDraft):
    id: Text | None = None
    is_favorite: bool = False


class StoredAmount(BaseModel):
    name: str
    quantity: float | None
    unit: str


class ManagedRecipe(RecipeDetail):
    ingredients: list[StoredAmount]
    cuisine: str | None
    dish_type: str | None
    cuisines: list[str]
    menu_roles: list[str]
    tags: list[str]
    preparation_minutes: int | None
    cooking_minutes: int | None


class MenuSlot(BaseModel):
    dish_type: Text | None = None
    servings: Servings


class MenuRequest(BaseModel):
    slots: list[MenuSlot] = Field(min_length=1, max_length=20)


class Versioned(BaseModel):
    version: Text


class RegenerateMenu(MenuRequest, Versioned):
    pass


class ServingChange(Versioned):
    servings: Servings


class MenuDish(MenuSlot):
    recipe_id: str
    title: str
    recipe_servings: int
    ingredients: list[StoredAmount]


class Menu(Versioned):
    day: date
    dishes: list[MenuDish]


class ShoppingItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: Text
    name: Text
    quantity: Quantity | None
    unit: str = ""
    status: Literal["needed", "purchased", "available"] = "needed"
    group: Text | None = None


class ShoppingUpdate(Versioned):
    items: list[ShoppingItem]

    @field_validator("items")
    @classmethod
    def unique_ids(cls, items: list[ShoppingItem]) -> list[ShoppingItem]:
        if len({item.id for item in items}) != len(items):
            raise ValueError("Shopping item IDs must be unique")
        return items


class Shopping(ShoppingUpdate):
    day: date


class Requirement(StoredAmount):
    source_key: str


class MenuIngredients(BaseModel):
    requirements: list[Requirement]
    dishes: list[list[StoredAmount]]


class ShoppingSourceItem(ShoppingItem):
    source_key: str | None = None


class ReconcileRequest(Versioned):
    menu_version: Text


class ShoppingPreview(ReconcileRequest):
    previous: list[Requirement]
    requirements: list[Requirement]
    proposed: list[ShoppingSourceItem]
    legacy: bool
