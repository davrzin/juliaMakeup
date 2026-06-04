"""change money fields to numeric

Revision ID: 20260525_money_numeric
Revises: f7a6c1d9e2b5
Create Date: 2026-05-25

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '20260525_money_numeric'
down_revision = 'f7a6c1d9e2b5'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column(
        'services',
        'price',
        existing_type=sa.Integer(),
        type_=sa.Numeric(10, 2),
        existing_nullable=False,
        postgresql_using='price::numeric(10,2)',
    )

    op.alter_column(
        'bookings',
        'payment_amount',
        existing_type=sa.Integer(),
        type_=sa.Numeric(10, 2),
        existing_nullable=False,
        postgresql_using='payment_amount::numeric(10,2)',
    )

    op.alter_column(
        'bookings',
        'discount_amount',
        existing_type=sa.Integer(),
        type_=sa.Numeric(10, 2),
        existing_nullable=False,
        server_default='0.00',
        postgresql_using='discount_amount::numeric(10,2)',
    )


def downgrade() -> None:
    op.alter_column(
        'bookings',
        'discount_amount',
        existing_type=sa.Numeric(10, 2),
        type_=sa.Integer(),
        existing_nullable=False,
        server_default=None,
        postgresql_using='ROUND(discount_amount)::integer',
    )

    op.alter_column(
        'bookings',
        'payment_amount',
        existing_type=sa.Numeric(10, 2),
        type_=sa.Integer(),
        existing_nullable=False,
        postgresql_using='ROUND(payment_amount)::integer',
    )

    op.alter_column(
        'services',
        'price',
        existing_type=sa.Numeric(10, 2),
        type_=sa.Integer(),
        existing_nullable=False,
        postgresql_using='ROUND(price)::integer',
    )
