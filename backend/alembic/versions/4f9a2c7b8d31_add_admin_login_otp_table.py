"""add admin login otp table

Revision ID: 4f9a2c7b8d31
Revises: a8d24f61c9e2
Create Date: 2026-05-21 12:30:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '4f9a2c7b8d31'
down_revision: Union[str, Sequence[str], None] = 'a8d24f61c9e2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'admin_login_otps',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('admin_id', sa.Integer(), nullable=False),
        sa.Column('code_hash', sa.String(length=255), nullable=False),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('attempts', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('max_attempts', sa.Integer(), nullable=False, server_default='5'),
        sa.Column('used', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('last_sent_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['admin_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_index(
        op.f('ix_admin_login_otps_id'),
        'admin_login_otps',
        ['id'],
        unique=False,
    )

    op.create_index(
        op.f('ix_admin_login_otps_admin_id'),
        'admin_login_otps',
        ['admin_id'],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_admin_login_otps_admin_id'), table_name='admin_login_otps')
    op.drop_index(op.f('ix_admin_login_otps_id'), table_name='admin_login_otps')
    op.drop_table('admin_login_otps')
