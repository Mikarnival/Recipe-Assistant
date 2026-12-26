"""Add household MVP storage."""

import sqlalchemy as sa
from alembic import op

revision = "2d58cf190ab3"
down_revision = "7faa3ff01969"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("recipes", sa.Column("cuisine", sa.String()))
    op.add_column("recipes", sa.Column("dish_type", sa.String()))
    op.add_column("recipes", sa.Column("tags", sa.JSON()))
    op.add_column("recipes", sa.Column("preparation_minutes", sa.Integer()))
    op.add_column("recipes", sa.Column("cooking_minutes", sa.Integer()))
    op.add_column("recipes", sa.Column("unmeasured_ingredients", sa.JSON()))
    op.create_table(
        "daily_menus",
        sa.Column("day", sa.Date(), primary_key=True),
        sa.Column("version", sa.String(), nullable=False),
        sa.Column("dishes", sa.JSON(), nullable=False),
    )
    op.create_table(
        "shopping_lists",
        sa.Column("day", sa.Date(), primary_key=True),
        sa.Column("version", sa.String(), nullable=False),
        sa.Column("items", sa.JSON(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("shopping_lists")
    op.drop_table("daily_menus")
    for column in (
        "unmeasured_ingredients", "cooking_minutes", "preparation_minutes",
        "tags", "dish_type", "cuisine",
    ):
        op.drop_column("recipes", column)
