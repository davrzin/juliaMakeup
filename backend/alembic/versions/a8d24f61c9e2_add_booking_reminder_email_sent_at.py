"""add booking reminder email sent at

Revision ID: a8d24f61c9e2
Revises: cb025661b147
Create Date: 2026-05-21 12:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'a8d24f61c9e2'
down_revision: Union[str, Sequence[str], None] = 'cb025661b147'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'bookings',
        sa.Column('reminder_email_sent_at', sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('bookings', 'reminder_email_sent_at')