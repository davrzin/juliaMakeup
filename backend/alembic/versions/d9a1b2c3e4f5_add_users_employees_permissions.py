"""add users employees permissions

Revision ID: d9a1b2c3e4f5
Revises: c4f2a9d8e7b1
Create Date: 2026-06-02 18:40:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd9a1b2c3e4f5'
down_revision: Union[str, Sequence[str], None] = 'c4f2a9d8e7b1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('is_admin', sa.Boolean(), server_default=sa.text('false'), nullable=False))
    op.add_column('users', sa.Column('is_employee', sa.Boolean(), server_default=sa.text('false'), nullable=False))

    op.execute("UPDATE users SET is_admin = true WHERE role = 'admin'")

    op.create_table(
        'service_employees',
        sa.Column('service_id', sa.Integer(), nullable=False),
        sa.Column('employee_id', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['service_id'], ['services.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['employee_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('service_id', 'employee_id'),
    )

    op.add_column('bookings', sa.Column('employee_id', sa.Integer(), nullable=True))
    op.create_index(op.f('ix_bookings_employee_id'), 'bookings', ['employee_id'], unique=False)
    op.create_foreign_key('fk_bookings_employee_id_users', 'bookings', 'users', ['employee_id'], ['id'])

    op.add_column('working_hours', sa.Column('employee_id', sa.Integer(), nullable=True))
    op.create_index(op.f('ix_working_hours_employee_id'), 'working_hours', ['employee_id'], unique=False)
    op.create_foreign_key('fk_working_hours_employee_id_users', 'working_hours', 'users', ['employee_id'], ['id'])

    try:
        op.drop_constraint('uq_working_hours_weekday', 'working_hours', type_='unique')
    except Exception:
        pass

    op.create_unique_constraint('uq_working_hours_employee_weekday', 'working_hours', ['employee_id', 'weekday'])

    op.add_column('schedule_blocks', sa.Column('employee_id', sa.Integer(), nullable=True))
    op.create_index(op.f('ix_schedule_blocks_employee_id'), 'schedule_blocks', ['employee_id'], unique=False)
    op.create_foreign_key('fk_schedule_blocks_employee_id_users', 'schedule_blocks', 'users', ['employee_id'], ['id'])

    op.alter_column('users', 'is_admin', server_default=None)
    op.alter_column('users', 'is_employee', server_default=None)


def downgrade() -> None:
    op.drop_constraint('fk_schedule_blocks_employee_id_users', 'schedule_blocks', type_='foreignkey')
    op.drop_index(op.f('ix_schedule_blocks_employee_id'), table_name='schedule_blocks')
    op.drop_column('schedule_blocks', 'employee_id')

    op.drop_constraint('uq_working_hours_employee_weekday', 'working_hours', type_='unique')
    op.create_unique_constraint('uq_working_hours_weekday', 'working_hours', ['weekday'])
    op.drop_constraint('fk_working_hours_employee_id_users', 'working_hours', type_='foreignkey')
    op.drop_index(op.f('ix_working_hours_employee_id'), table_name='working_hours')
    op.drop_column('working_hours', 'employee_id')

    op.drop_constraint('fk_bookings_employee_id_users', 'bookings', type_='foreignkey')
    op.drop_index(op.f('ix_bookings_employee_id'), table_name='bookings')
    op.drop_column('bookings', 'employee_id')

    op.drop_table('service_employees')
    op.drop_column('users', 'is_employee')
    op.drop_column('users', 'is_admin')
