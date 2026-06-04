"""add booking confirmation token

Revision ID: e7c3a1f5b9d2
Revises: d9a1b2c3e4f5
Create Date: 2026-06-04 16:00:00.000000
"""

import secrets
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e7c3a1f5b9d2'
down_revision: Union[str, Sequence[str], None] = 'd9a1b2c3e4f5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1) Cria a coluna como opcional para não quebrar as linhas que já existem.
    op.add_column(
        'bookings',
        sa.Column('confirmation_token', sa.String(length=64), nullable=True),
    )

    # 2) Preenche os agendamentos existentes com um token único cada.
    bind = op.get_bind()
    rows = bind.execute(sa.text('SELECT id FROM bookings')).fetchall()
    for row in rows:
        token = secrets.token_urlsafe(32)
        bind.execute(
            sa.text('UPDATE bookings SET confirmation_token = :t WHERE id = :id'),
            {'t': token, 'id': row[0]},
        )

    # 3) Agora que todos têm valor, torna obrigatória e única (com índice).
    op.alter_column('bookings', 'confirmation_token', nullable=False)
    op.create_index(
        'ix_bookings_confirmation_token',
        'bookings',
        ['confirmation_token'],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index('ix_bookings_confirmation_token', table_name='bookings')
    op.drop_column('bookings', 'confirmation_token')
