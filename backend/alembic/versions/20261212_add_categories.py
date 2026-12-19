"""add categories table

Revision ID: add_categories
Revises: 16f31d3708e2
Create Date: 2026-12-12 10:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

revision: str = 'add_categories'
down_revision: str = '16f31d3708e2'
branch_labels = None
depends_on = None

def upgrade() -> None:
    # No changes needed if it's already in the model and initial migration,
    # but I must check if I need to add anything.
    # The initial migration 16f31d3708e2 already contains categories, users, tickets, comments.
    pass

def downgrade() -> None:
    pass
