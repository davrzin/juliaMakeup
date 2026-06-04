"""add schedule settings hours blocks notifications

Revision ID: 9d7e2f4a6c81
Revises: 4f9a2c7b8d31
Create Date: 2026-05-22 15:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '9d7e2f4a6c81'
down_revision: Union[str, Sequence[str], None] = '4f9a2c7b8d31'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'bookings',
        sa.Column('end_time', sa.String(length=5), nullable=True),
    )

    op.execute(
        """
        UPDATE bookings
        SET end_time = TO_CHAR(
            ((bookings.time)::time + (services.duration || ' minutes')::interval),
            'HH24:MI'
        )
        FROM services
        WHERE bookings.service_id = services.id
          AND bookings.end_time IS NULL
        """
    )

    op.execute(
        """
        UPDATE bookings
        SET end_time = time
        WHERE end_time IS NULL
        """
    )

    op.alter_column('bookings', 'end_time', nullable=False)
    op.create_index(op.f('ix_bookings_date'), 'bookings', ['date'], unique=False)

    op.create_table(
        'agenda_settings',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('agenda_open', sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column(
            'closed_message',
            sa.Text(),
            server_default='No momento não estamos recebendo novos agendamentos. Fale pelo WhatsApp para mais informações.',
            nullable=False,
        ),
        sa.Column('maintenance_mode', sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column(
            'maintenance_message',
            sa.Text(),
            server_default='O site está em manutenção no momento. Tente novamente mais tarde.',
            nullable=False,
        ),
        sa.Column('client_slot_interval_minutes', sa.Integer(), server_default='30', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_agenda_settings_id'), 'agenda_settings', ['id'], unique=False)

    op.create_table(
        'working_hours',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('weekday', sa.Integer(), nullable=False),
        sa.Column('active', sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column('start_time', sa.String(length=5), nullable=False),
        sa.Column('end_time', sa.String(length=5), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('weekday', name='uq_working_hours_weekday'),
    )
    op.create_index(op.f('ix_working_hours_id'), 'working_hours', ['id'], unique=False)
    op.create_index(op.f('ix_working_hours_weekday'), 'working_hours', ['weekday'], unique=False)

    op.create_table(
        'schedule_blocks',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('date', sa.String(length=10), nullable=False),
        sa.Column('all_day', sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column('start_time', sa.String(length=5), nullable=True),
        sa.Column('end_time', sa.String(length=5), nullable=True),
        sa.Column('reason', sa.String(length=255), nullable=True),
        sa.Column('active', sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_schedule_blocks_id'), 'schedule_blocks', ['id'], unique=False)
    op.create_index(op.f('ix_schedule_blocks_date'), 'schedule_blocks', ['date'], unique=False)

    op.create_table(
        'admin_notifications',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('notification_type', sa.String(length=50), nullable=False),
        sa.Column('title', sa.String(length=160), nullable=False),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('booking_id', sa.Integer(), nullable=True),
        sa.Column('read', sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column('read_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['booking_id'], ['bookings.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_admin_notifications_id'), 'admin_notifications', ['id'], unique=False)
    op.create_index(op.f('ix_admin_notifications_notification_type'), 'admin_notifications', ['notification_type'], unique=False)
    op.create_index(op.f('ix_admin_notifications_booking_id'), 'admin_notifications', ['booking_id'], unique=False)

    agenda_settings_table = sa.table(
        'agenda_settings',
        sa.column('id', sa.Integer),
        sa.column('agenda_open', sa.Boolean),
        sa.column('closed_message', sa.Text),
        sa.column('maintenance_mode', sa.Boolean),
        sa.column('maintenance_message', sa.Text),
        sa.column('client_slot_interval_minutes', sa.Integer),
    )

    op.bulk_insert(
        agenda_settings_table,
        [
            {
                'id': 1,
                'agenda_open': True,
                'closed_message': 'No momento não estamos recebendo novos agendamentos. Fale pelo WhatsApp para mais informações.',
                'maintenance_mode': False,
                'maintenance_message': 'O site está em manutenção no momento. Tente novamente mais tarde.',
                'client_slot_interval_minutes': 30,
            }
        ],
    )

    working_hours_table = sa.table(
        'working_hours',
        sa.column('weekday', sa.Integer),
        sa.column('active', sa.Boolean),
        sa.column('start_time', sa.String),
        sa.column('end_time', sa.String),
    )

    op.bulk_insert(
        working_hours_table,
        [
            {'weekday': 0, 'active': True, 'start_time': '09:00', 'end_time': '18:00'},
            {'weekday': 1, 'active': True, 'start_time': '09:00', 'end_time': '18:00'},
            {'weekday': 2, 'active': True, 'start_time': '09:00', 'end_time': '18:00'},
            {'weekday': 3, 'active': True, 'start_time': '09:00', 'end_time': '18:00'},
            {'weekday': 4, 'active': True, 'start_time': '09:00', 'end_time': '18:00'},
            {'weekday': 5, 'active': True, 'start_time': '09:00', 'end_time': '15:00'},
            {'weekday': 6, 'active': False, 'start_time': '09:00', 'end_time': '18:00'},
        ],
    )


def downgrade() -> None:
    op.drop_index(op.f('ix_admin_notifications_booking_id'), table_name='admin_notifications')
    op.drop_index(op.f('ix_admin_notifications_notification_type'), table_name='admin_notifications')
    op.drop_index(op.f('ix_admin_notifications_id'), table_name='admin_notifications')
    op.drop_table('admin_notifications')

    op.drop_index(op.f('ix_schedule_blocks_date'), table_name='schedule_blocks')
    op.drop_index(op.f('ix_schedule_blocks_id'), table_name='schedule_blocks')
    op.drop_table('schedule_blocks')

    op.drop_index(op.f('ix_working_hours_weekday'), table_name='working_hours')
    op.drop_index(op.f('ix_working_hours_id'), table_name='working_hours')
    op.drop_table('working_hours')

    op.drop_index(op.f('ix_agenda_settings_id'), table_name='agenda_settings')
    op.drop_table('agenda_settings')

    op.drop_index(op.f('ix_bookings_date'), table_name='bookings')
    op.drop_column('bookings', 'end_time')
