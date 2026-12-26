from __future__ import annotations

from datetime import date

from sqlalchemy import JSON, Boolean, Date, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Recipe(Base):
    __tablename__ = "recipes"

    id: Mapped[str] = mapped_column(
        String,
        primary_key=True,
    )

    title: Mapped[str] = mapped_column(
        String,
        nullable=False,
        index=True,
    )

    category: Mapped[str] = mapped_column(
        String,
        nullable=False,
        index=True,
    )

    servings: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    is_favorite: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
    )

    cuisine: Mapped[str | None] = mapped_column(String)
    dish_type: Mapped[str | None] = mapped_column(String)
    cuisines: Mapped[list[str] | None] = mapped_column(JSON)
    menu_roles: Mapped[list[str] | None] = mapped_column(JSON)
    tags: Mapped[list[str] | None] = mapped_column(JSON)
    preparation_minutes: Mapped[int | None] = mapped_column(Integer)
    cooking_minutes: Mapped[int | None] = mapped_column(Integer)
    unmeasured_ingredients: Mapped[list[dict] | None] = mapped_column(JSON)

    ingredients: Mapped[list["Ingredient"]] = relationship(
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="Ingredient.position",
    )

    preparation_tasks: Mapped[list["PreparationTask"]] = relationship(
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="PreparationTask.position",
    )

    steps: Mapped[list["CookingStep"]] = relationship(
        back_populates="recipe",
        cascade="all, delete-orphan",
        order_by="CookingStep.position",
    )


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    recipe_id: Mapped[str] = mapped_column(
        ForeignKey("recipes.id"),
        nullable=False,
        index=True,
    )

    position: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    name: Mapped[str] = mapped_column(
        String,
        nullable=False,
    )

    quantity: Mapped[float] = mapped_column(
        Float,
        nullable=False,
    )

    unit: Mapped[str] = mapped_column(
        String,
        nullable=False,
    )

    recipe: Mapped["Recipe"] = relationship(
        back_populates="ingredients",
    )


class PreparationTask(Base):
    __tablename__ = "preparation_tasks"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    recipe_id: Mapped[str] = mapped_column(
        ForeignKey("recipes.id"),
        nullable=False,
        index=True,
    )

    position: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    instruction: Mapped[str] = mapped_column(
        String,
        nullable=False,
    )

    recipe: Mapped["Recipe"] = relationship(
        back_populates="preparation_tasks",
    )


class CookingStep(Base):
    __tablename__ = "cooking_steps"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    recipe_id: Mapped[str] = mapped_column(
        ForeignKey("recipes.id"),
        nullable=False,
        index=True,
    )

    position: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    instruction: Mapped[str] = mapped_column(
        String,
        nullable=False,
    )

    recipe: Mapped["Recipe"] = relationship(
        back_populates="steps",
    )


class DailyMenu(Base):
    __tablename__ = "daily_menus"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    version: Mapped[str] = mapped_column(String, nullable=False)
    dishes: Mapped[list[dict]] = mapped_column(JSON, nullable=False)


class ShoppingList(Base):
    __tablename__ = "shopping_lists"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    version: Mapped[str] = mapped_column(String, nullable=False)
    items: Mapped[list[dict]] = mapped_column(JSON, nullable=False)
    sync_state: Mapped[dict | None] = mapped_column(JSON)
