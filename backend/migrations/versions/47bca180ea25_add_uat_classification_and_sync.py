"""Add multiple recipe classifications and shopping provenance."""

import sqlalchemy as sa
from alembic import op

revision = "47bca180ea25"
down_revision = "2d58cf190ab3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("recipes", sa.Column("cuisines", sa.JSON()))
    op.add_column("recipes", sa.Column("menu_roles", sa.JSON()))
    op.add_column("shopping_lists", sa.Column("sync_state", sa.JSON()))


def downgrade() -> None:
    op.drop_column("shopping_lists", "sync_state")
    op.drop_column("recipes", "menu_roles")
    op.drop_column("recipes", "cuisines")
