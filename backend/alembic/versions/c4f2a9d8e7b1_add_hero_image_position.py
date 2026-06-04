"""add hero image position

Revision ID: c4f2a9d8e7b1
Revises: b3d7e9f1a2c4
Create Date: 2026-06-02 15:30:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c4f2a9d8e7b1'
down_revision: Union[str, Sequence[str], None] = 'b3d7e9f1a2c4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'site_settings',
        sa.Column('hero_image_position_x', sa.Integer(), server_default='60', nullable=False),
    )
    op.add_column(
        'site_settings',
        sa.Column('hero_image_position_y', sa.Integer(), server_default='50', nullable=False),
    )

    op.alter_column('site_settings', 'hero_image_position_x', server_default=None)
    op.alter_column('site_settings', 'hero_image_position_y', server_default=None)


def downgrade() -> None:
    op.drop_column('site_settings', 'hero_image_position_y')
    op.drop_column('site_settings', 'hero_image_position_x')
