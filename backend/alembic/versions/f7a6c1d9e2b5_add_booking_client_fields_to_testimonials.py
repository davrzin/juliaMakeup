"""add booking client fields to testimonials

Revision ID: f7a6c1d9e2b5
Revises: e3c9b8a1d2f4
Create Date: 2026-05-23 20:10:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'f7a6c1d9e2b5'
down_revision: Union[str, None] = 'e3c9b8a1d2f4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('testimonials', sa.Column('booking_id', sa.Integer(), nullable=True))
    op.add_column('testimonials', sa.Column('client_id', sa.Integer(), nullable=True))
    op.add_column('testimonials', sa.Column('service_name', sa.String(length=160), nullable=True))

    op.create_unique_constraint(
        'uq_testimonials_booking_id',
        'testimonials',
        ['booking_id'],
    )
    op.create_foreign_key(
        'fk_testimonials_booking_id_bookings',
        'testimonials',
        'bookings',
        ['booking_id'],
        ['id'],
        ondelete='SET NULL',
    )
    op.create_foreign_key(
        'fk_testimonials_client_id_clients',
        'testimonials',
        'clients',
        ['client_id'],
        ['id'],
        ondelete='SET NULL',
    )


def downgrade() -> None:
    op.drop_constraint('fk_testimonials_client_id_clients', 'testimonials', type_='foreignkey')
    op.drop_constraint('fk_testimonials_booking_id_bookings', 'testimonials', type_='foreignkey')
    op.drop_constraint('uq_testimonials_booking_id', 'testimonials', type_='unique')

    op.drop_column('testimonials', 'service_name')
    op.drop_column('testimonials', 'client_id')
    op.drop_column('testimonials', 'booking_id')
