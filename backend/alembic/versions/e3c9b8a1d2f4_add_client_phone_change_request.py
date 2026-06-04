"""add client phone change request

Revision ID: e3c9b8a1d2f4
Revises: 9d7e2f4a6c81
Create Date: 2026-05-23 19:10:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e3c9b8a1d2f4'
down_revision: Union[str, None] = '9d7e2f4a6c81'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('clients', sa.Column('pending_phone', sa.String(length=30), nullable=True))
    op.add_column('clients', sa.Column('phone_change_requested_at', sa.DateTime(timezone=True), nullable=True))
    op.create_index('ix_clients_pending_phone', 'clients', ['pending_phone'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_clients_pending_phone', table_name='clients')
    op.drop_column('clients', 'phone_change_requested_at')
    op.drop_column('clients', 'pending_phone')
