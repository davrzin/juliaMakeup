import secrets

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, JSON, LargeBinary, Numeric, String, Table, Text, UniqueConstraint, func
from sqlalchemy.orm import relationship


def _generate_confirmation_token() -> str:
    """Token aleatório usado no link de confirmação/cancelamento do cliente."""
    return secrets.token_urlsafe(32)

from app.db.session import Base


service_employees = Table(
    'service_employees',
    Base.metadata,
    Column('service_id', Integer, ForeignKey('services.id', ondelete='CASCADE'), primary_key=True),
    Column('employee_id', Integer, ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
)


class User(Base):
    __tablename__ = 'users'

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(30), unique=True, index=True, nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), default='client', nullable=False)
    is_admin = Column(Boolean, default=False, nullable=False)
    is_employee = Column(Boolean, default=False, nullable=False)
    active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    bookings = relationship('Booking', back_populates='user', foreign_keys='Booking.user_id')
    employee_bookings = relationship('Booking', back_populates='employee', foreign_keys='Booking.employee_id')
    employee_services = relationship(
        'Service',
        secondary=service_employees,
        back_populates='employees',
    )
    working_hours = relationship('WorkingHour', back_populates='employee')
    schedule_blocks = relationship('ScheduleBlock', back_populates='employee')
    admin_login_otps = relationship(
        'AdminLoginOtp',
        back_populates='admin',
        cascade='all, delete-orphan',
    )
    admin_sessions = relationship(
        'AdminSession',
        back_populates='admin',
        cascade='all, delete-orphan',
    )


class AdminLoginOtp(Base):
    __tablename__ = 'admin_login_otps'

    id = Column(Integer, primary_key=True, index=True)
    admin_id = Column(Integer, ForeignKey('users.id'), nullable=False, index=True)
    code_hash = Column(String(255), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    attempts = Column(Integer, default=0, nullable=False)
    max_attempts = Column(Integer, default=5, nullable=False)
    used = Column(Boolean, default=False, nullable=False)
    last_sent_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    admin = relationship('User', back_populates='admin_login_otps')


class AdminSession(Base):
    __tablename__ = 'admin_sessions'

    id = Column(Integer, primary_key=True, index=True)
    admin_id = Column(Integer, ForeignKey('users.id'), nullable=False, index=True)
    token_hash = Column(String(255), nullable=False, unique=True, index=True)
    user_agent = Column(String(500), nullable=True)
    ip_address = Column(String(80), nullable=True)
    device_label = Column(String(160), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    last_seen_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked_at = Column(DateTime(timezone=True), nullable=True)

    admin = relationship('User', back_populates='admin_sessions')


class Client(Base):
    __tablename__ = 'clients'

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    phone = Column(String(30), unique=True, index=True, nullable=False)
    phone_verified = Column(Boolean, default=False, nullable=False)
    pending_phone = Column(String(30), index=True, nullable=True)
    phone_change_requested_at = Column(DateTime(timezone=True), nullable=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    email_verified = Column(Boolean, default=False, nullable=False)
    birth_date = Column(String(10), nullable=True)
    cpf = Column(String(20), nullable=True)
    street = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    bookings = relationship('Booking', back_populates='client')
    testimonials = relationship('Testimonial', back_populates='client')


class Service(Base):
    __tablename__ = 'services'

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, nullable=False)
    duration = Column(Integer, nullable=False)
    price = Column(Numeric(10, 2), nullable=False)
    active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    bookings = relationship('Booking', back_populates='service')
    employees = relationship(
        'User',
        secondary=service_employees,
        back_populates='employee_services',
    )


class Booking(Base):
    __tablename__ = 'bookings'

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey('clients.id'), nullable=False)
    user_id = Column(Integer, ForeignKey('users.id'), nullable=True)
    employee_id = Column(Integer, ForeignKey('users.id'), nullable=True, index=True)
    service_id = Column(Integer, ForeignKey('services.id'), nullable=False)
    date = Column(String(10), nullable=False, index=True)

    # Horário real do agendamento.
    # time = início do atendimento.
    # end_time = fim previsto/ajustado do atendimento.
    # Exemplo: 09:00 até 10:30.
    time = Column(String(5), nullable=False)
    end_time = Column(String(5), nullable=False)

    notes = Column(Text, nullable=True)

    # Status interno/final do agendamento:
    # pending = aguardando atendimento
    # completed = concluído
    # cancelled = cancelado
    # no_show = não compareceu
    status = Column(String(30), default='pending', nullable=False)

    # Regra atual:
    # completed sempre vira paid
    # cancelled/no_show/pending ficam pending
    payment_status = Column(String(30), default='pending', nullable=False)

    payment_amount = Column(Numeric(10, 2), nullable=False)
    discount_amount = Column(Numeric(10, 2), default=0, nullable=False)

    # Confirmação de presença:
    # pending = aguardando confirmação
    # confirmed = confirmou presença
    # no_response = não respondeu
    attendance_confirmation_status = Column(String(30), default='pending', nullable=False)
    attendance_confirmation_sent_at = Column(DateTime(timezone=True), nullable=True)
    attendance_confirmed_at = Column(DateTime(timezone=True), nullable=True)

    # Token único para o cliente confirmar/cancelar pelo link, sem precisar de login.
    # Gerado automaticamente em todo novo agendamento.
    confirmation_token = Column(
        String(64),
        unique=True,
        index=True,
        nullable=False,
        default=_generate_confirmation_token,
    )

    # Lembrete automático por e-mail.
    # Quando preenchido, significa que o lembrete já foi enviado.
    reminder_email_sent_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    client = relationship('Client', back_populates='bookings')
    user = relationship('User', back_populates='bookings', foreign_keys=[user_id])
    employee = relationship('User', back_populates='employee_bookings', foreign_keys=[employee_id])
    service = relationship('Service', back_populates='bookings')
    admin_notifications = relationship('AdminNotification', back_populates='booking')
    testimonial = relationship('Testimonial', back_populates='booking', uselist=False)


class AgendaSettings(Base):
    __tablename__ = 'agenda_settings'

    id = Column(Integer, primary_key=True, index=True)

    # Controla se a cliente pode criar novos agendamentos pelo site.
    agenda_open = Column(Boolean, default=True, nullable=False)

    # Mensagem exibida quando a agenda estiver fechada.
    closed_message = Column(
        Text,
        default='No momento não estamos recebendo novos agendamentos. Fale pelo WhatsApp para mais informações.',
        nullable=False,
    )

    # Controla uma tela/aviso geral de manutenção no site.
    maintenance_mode = Column(Boolean, default=False, nullable=False)
    maintenance_message = Column(
        Text,
        default='O site está em manutenção no momento. Tente novamente mais tarde.',
        nullable=False,
    )

    # Intervalo que a cliente verá ao escolher horários.
    # Exemplo: 30 mostra 09:00, 09:30, 10:00...
    client_slot_interval_minutes = Column(Integer, default=30, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class WorkingHour(Base):
    __tablename__ = 'working_hours'
    __table_args__ = (
        UniqueConstraint('employee_id', 'weekday', name='uq_working_hours_employee_weekday'),
    )

    id = Column(Integer, primary_key=True, index=True)

    employee_id = Column(Integer, ForeignKey('users.id'), nullable=True, index=True)

    # 0 = segunda, 1 = terça, ..., 6 = domingo.
    weekday = Column(Integer, nullable=False, index=True)

    # Se false, o dia fica fechado.
    active = Column(Boolean, default=True, nullable=False)

    # Horário padrão de atendimento neste dia.
    start_time = Column(String(5), nullable=False)
    end_time = Column(String(5), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    employee = relationship('User', back_populates='working_hours')


class ScheduleBlock(Base):
    __tablename__ = 'schedule_blocks'

    id = Column(Integer, primary_key=True, index=True)

    employee_id = Column(Integer, ForeignKey('users.id'), nullable=True, index=True)

    # Data específica bloqueada no formato YYYY-MM-DD.
    date = Column(String(10), nullable=False, index=True)

    # Se true, bloqueia o dia inteiro.
    all_day = Column(Boolean, default=False, nullable=False)

    # Se all_day=false, bloqueia apenas este intervalo.
    # Exemplo: 12:00 até 14:00.
    start_time = Column(String(5), nullable=True)
    end_time = Column(String(5), nullable=True)

    reason = Column(String(255), nullable=True)
    active = Column(Boolean, default=True, nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    employee = relationship('User', back_populates='schedule_blocks')


class AdminNotification(Base):
    __tablename__ = 'admin_notifications'

    id = Column(Integer, primary_key=True, index=True)

    # Exemplos:
    # new_booking = novo agendamento
    # attendance_due = precisa confirmar presença
    # needs_action = passou do horário e precisa resolver
    notification_type = Column(String(50), nullable=False, index=True)

    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)

    booking_id = Column(Integer, ForeignKey('bookings.id'), nullable=True, index=True)

    read = Column(Boolean, default=False, nullable=False)
    read_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    booking = relationship('Booking', back_populates='admin_notifications')


class PortfolioItem(Base):
    __tablename__ = 'portfolio_items'

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(160), nullable=False)
    description = Column(Text, nullable=True)
    images = Column(JSON, nullable=False, default=list)
    category = Column(String(80), nullable=False)
    featured = Column(Boolean, default=False, nullable=False)
    active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class Testimonial(Base):
    __tablename__ = 'testimonials'

    id = Column(Integer, primary_key=True, index=True)
    booking_id = Column(Integer, ForeignKey('bookings.id'), unique=True, index=True, nullable=True)
    client_id = Column(Integer, ForeignKey('clients.id'), index=True, nullable=True)
    client_name = Column(String(120), nullable=False)
    client_photo = Column(String(500), nullable=True)
    service_name = Column(String(160), nullable=True)
    rating = Column(Integer, default=5, nullable=False)
    comment = Column(Text, nullable=False)
    active = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    booking = relationship('Booking', back_populates='testimonial')
    client = relationship('Client', back_populates='testimonials')


class UploadedImage(Base):
    __tablename__ = 'uploaded_images'

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    content_type = Column(String(100), nullable=False)
    data = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)


class SiteSettings(Base):
    __tablename__ = 'site_settings'

    id = Column(Integer, primary_key=True, index=True)
    hero_image_url = Column(String(1000), nullable=True)
    hero_image_position_x = Column(Integer, default=60, nullable=False)
    hero_image_position_y = Column(Integer, default=50, nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
