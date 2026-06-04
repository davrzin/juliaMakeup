from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.booking_utils import (
    add_minutes_to_time,
    attendance_confirmation_due,
    booking_end_datetime,
    booking_start_datetime,
    combine_date_time,
    get_booking_end_time,
    get_final_amount,
    is_overdue,
    minutes_to_time,
    needs_action,
    now_local,
    now_utc,
    parse_date,
    time_to_minutes,
)
from app.core.booking_notifications import (
    create_admin_notification_for_new_booking,
    send_new_booking_email_to_admin,
)
from app.db.models import (
    AgendaSettings,
    Booking,
    Client,
    ScheduleBlock,
    Service,
    Testimonial,
    User,
    WorkingHour,
)
from app.db.session import get_db
from app.routers.auth import get_current_admin, get_current_employee_or_admin, user_is_admin
from app.realtime import publish_realtime_event
from app.schemas import (
    BookingAdminUpdate,
    BookingAttendanceUpdate,
    BookingCompleteRequest,
    BookingCreate,
    BookingOut,
    BookingResolveRequest,
    BookingScheduleUpdate,
)

router = APIRouter(prefix='/bookings', tags=['bookings'])

VALID_BOOKING_STATUSES = {'pending', 'completed', 'cancelled', 'no_show'}
VALID_PAYMENT_STATUSES = {'pending', 'paid', 'refunded'}
VALID_ATTENDANCE_CONFIRMATION_STATUSES = {'pending', 'confirmed', 'no_response'}

DEFAULT_CLIENT_SLOT_INTERVAL_MINUTES = 30


def get_agenda_settings(db: Session) -> AgendaSettings:
    settings_row = db.query(AgendaSettings).order_by(AgendaSettings.id.asc()).first()

    if settings_row:
        return settings_row

    settings_row = AgendaSettings()
    db.add(settings_row)
    db.commit()
    db.refresh(settings_row)

    return settings_row


def get_public_booking_status(agenda_settings: AgendaSettings) -> tuple[bool, str | None]:
    if agenda_settings.maintenance_mode:
        return (
            False,
            agenda_settings.maintenance_message
            or 'O site está em manutenção no momento. Tente novamente mais tarde.',
        )

    if not agenda_settings.agenda_open:
        return (
            False,
            agenda_settings.closed_message
            or 'No momento não estamos recebendo novos agendamentos.',
        )

    return True, None


def ensure_public_booking_allowed(db: Session) -> AgendaSettings:
    agenda_settings = get_agenda_settings(db)
    is_allowed, message = get_public_booking_status(agenda_settings)

    if not is_allowed:
        raise HTTPException(
            status_code=403,
            detail=message or 'Agenda indisponível no momento',
        )

    return agenda_settings


def publish_booking_event(
    scope: str,
    event_type: str,
    booking: Booking,
    service: Service | None = None,
    extra: dict | None = None,
) -> None:
    payload = {
        'bookingId': booking.id,
        'serviceId': booking.service_id,
        'employeeId': booking.employee_id,
        'date': booking.date,
        'time': booking.time,
        'endTime': get_booking_end_time(booking, service),
        'status': booking.status,
    }

    if extra:
        payload.update(extra)

    publish_realtime_event(scope, event_type, payload)


def get_working_hour_for_date(db: Session, date_value: str, employee_id: int | None = None) -> WorkingHour | None:
    weekday = parse_date(date_value).weekday()

    query = db.query(WorkingHour).filter(WorkingHour.weekday == weekday)

    if employee_id is not None:
        employee_hour = query.filter(WorkingHour.employee_id == employee_id).first()

        if employee_hour:
            return employee_hour

    return query.filter(WorkingHour.employee_id.is_(None)).first()


def get_active_blocks_for_date(db: Session, date_value: str, employee_id: int | None = None) -> list[ScheduleBlock]:
    query = db.query(ScheduleBlock).filter(
        ScheduleBlock.date == date_value,
        ScheduleBlock.active.is_(True),
    )

    if employee_id is not None:
        query = query.filter(
            (ScheduleBlock.employee_id == employee_id) | (ScheduleBlock.employee_id.is_(None))
        )
    else:
        query = query.filter(ScheduleBlock.employee_id.is_(None))

    return query.all()


def intervals_overlap(
    start_minutes: int,
    end_minutes: int,
    other_start_minutes: int,
    other_end_minutes: int,
) -> bool:
    # Regra importante:
    # 08:30-09:30 e 09:30-10:30 NÃO conflitam.
    # O horário final fica livre para o próximo agendamento começar.
    return start_minutes < other_end_minutes and end_minutes > other_start_minutes


def has_block_conflict(
    db: Session,
    date_value: str,
    requested_start_minutes: int,
    requested_end_minutes: int,
    employee_id: int | None = None,
) -> bool:
    for block in get_active_blocks_for_date(db, date_value, employee_id):
        if block.all_day:
            return True

        if not block.start_time or not block.end_time:
            return True

        block_start = time_to_minutes(block.start_time)
        block_end = time_to_minutes(block.end_time)

        if intervals_overlap(
            requested_start_minutes,
            requested_end_minutes,
            block_start,
            block_end,
        ):
            return True

    return False


def has_time_conflict(
    db: Session,
    date_value: str,
    requested_start_time: str,
    requested_end_time: str,
    ignored_booking_id: int | None = None,
    employee_id: int | None = None,
) -> bool:
    requested_start = time_to_minutes(requested_start_time)
    requested_end = time_to_minutes(requested_end_time)

    existing_bookings = (
        db.query(Booking, Service)
        .join(Service, Booking.service_id == Service.id)
        .filter(
            Booking.date == date_value,
            Booking.status.notin_(['cancelled', 'no_show']),
        )
        .all()
    )

    for booking, existing_service in existing_bookings:
        if employee_id is not None and booking.employee_id != employee_id:
            continue
        if ignored_booking_id and booking.id == ignored_booking_id:
            continue

        existing_start = time_to_minutes(booking.time)
        existing_end = time_to_minutes(get_booking_end_time(booking, existing_service))

        if intervals_overlap(
            requested_start,
            requested_end,
            existing_start,
            existing_end,
        ):
            return True

    return False


def validate_booking_window(
    db: Session,
    date_value: str,
    start_time: str,
    end_time: str,
    ignored_booking_id: int | None = None,
    validate_future_start: bool = True,
    employee_id: int | None = None,
) -> None:
    parse_date(date_value)

    requested_start = time_to_minutes(start_time)
    requested_end = time_to_minutes(end_time)

    if requested_end <= requested_start:
        raise HTTPException(
            status_code=400,
            detail='O horário final precisa ser maior que o horário inicial',
        )

    if validate_future_start and combine_date_time(date_value, start_time) <= now_local():
        raise HTTPException(status_code=400, detail='Não é possível agendar horário passado')

    working_hour = get_working_hour_for_date(db, date_value, employee_id)

    if not working_hour or not working_hour.active:
        raise HTTPException(status_code=400, detail='Não há atendimento disponível neste dia')

    if not working_hour.start_time or not working_hour.end_time:
        raise HTTPException(status_code=400, detail='Horário de trabalho não configurado para este dia')

    work_start = time_to_minutes(working_hour.start_time)
    work_end = time_to_minutes(working_hour.end_time)

    if work_end <= work_start:
        raise HTTPException(status_code=400, detail='Horário de trabalho inválido para este dia')

    if requested_start < work_start or requested_end > work_end:
        raise HTTPException(status_code=400, detail='Horário fora do expediente cadastrado')

    if has_block_conflict(db, date_value, requested_start, requested_end, employee_id):
        raise HTTPException(status_code=409, detail='Horário bloqueado na agenda')

    if has_time_conflict(db, date_value, start_time, end_time, ignored_booking_id, employee_id):
        raise HTTPException(status_code=409, detail='Horário já reservado')


def serialize_booking(booking: Booking, client: Client, service: Service, db: Session | None = None) -> BookingOut:
    testimonial = None

    if db is not None:
        testimonial = (
            db.query(Testimonial)
            .filter(Testimonial.booking_id == booking.id)
            .first()
        )

    return BookingOut(
        id=booking.id,
        client_id=client.id,
        client_name=client.name,
        client_phone=client.phone,
        client_email=client.email,
        service_id=service.id,
        service_name=service.name,
        employee_id=booking.employee_id,
        employee_name=booking.employee.name if booking.employee else None,
        service_duration=service.duration,
        date=booking.date,
        time=booking.time,
        end_time=get_booking_end_time(booking, service),
        status=booking.status,
        payment_status=booking.payment_status,
        payment_amount=booking.payment_amount,
        discount_amount=booking.discount_amount or 0,
        final_amount=get_final_amount(booking),
        attendance_confirmation_status=booking.attendance_confirmation_status,
        attendance_confirmation_sent_at=booking.attendance_confirmation_sent_at,
        attendance_confirmed_at=booking.attendance_confirmed_at,
        reminder_email_sent_at=booking.reminder_email_sent_at,
        is_overdue=is_overdue(booking, service),
        needs_action=needs_action(booking, service),
        attendance_confirmation_due=attendance_confirmation_due(booking, service),
        testimonial_id=testimonial.id if testimonial else None,
        testimonial_submitted=testimonial is not None,
        notes=booking.notes,
        confirmation_token=booking.confirmation_token,
    )

@router.get('/available')
def available_times(date: str, serviceId: int, employeeId: int | None = None, db: Session = Depends(get_db)):
    service = db.get(Service, serviceId)

    if not service:
        raise HTTPException(status_code=404, detail='Serviço não encontrado')

    if not service.active:
        raise HTTPException(status_code=400, detail='Serviço inativo')

    agenda_settings = get_agenda_settings(db)
    is_allowed, unavailable_message = get_public_booking_status(agenda_settings)

    if not is_allowed:
        return {
            'availableTimes': [],
            'agendaOpen': False,
            'message': unavailable_message,
        }

    working_hour = get_working_hour_for_date(db, date, employeeId)

    if not working_hour or not working_hour.active:
        return {
            'availableTimes': [],
            'agendaOpen': True,
            'message': 'Não há atendimento disponível neste dia.',
        }

    interval = agenda_settings.client_slot_interval_minutes or DEFAULT_CLIENT_SLOT_INTERVAL_MINUTES
    interval = max(5, int(interval))

    slots = []
    current_datetime = now_local()
    if not working_hour.start_time or not working_hour.end_time:
        return {
            'availableTimes': [],
            'agendaOpen': True,
            'message': 'Horário de trabalho não configurado para este dia.',
        }

    work_start = time_to_minutes(working_hour.start_time)
    work_end = time_to_minutes(working_hour.end_time)

    if work_end <= work_start:
        return {
            'availableTimes': [],
            'agendaOpen': True,
            'message': 'Horário de trabalho inválido para este dia.',
        }

    for start_minutes in range(work_start, work_end, interval):
        end_minutes = start_minutes + service.duration

        if end_minutes > work_end:
            continue

        slot = minutes_to_time(start_minutes)
        slot_end = minutes_to_time(end_minutes)
        slot_datetime = combine_date_time(date, slot)

        if slot_datetime <= current_datetime:
            continue

        if has_block_conflict(db, date, start_minutes, end_minutes, employeeId):
            continue

        if not has_time_conflict(db, date, slot, slot_end, employee_id=employeeId):
            slots.append(slot)

    return {
        'availableTimes': slots,
        'agendaOpen': True,
        'message': None,
    }


def validate_service_employee(service: Service, employee: User | None) -> None:
    if not employee:
        raise HTTPException(status_code=400, detail='Escolha o profissional que vai realizar o atendimento')

    if not employee.active or not employee.is_employee:
        raise HTTPException(status_code=400, detail='Profissional indisponível para agendamento')

    assigned_ids = {item.id for item in service.employees if item.active and item.is_employee}

    if assigned_ids and employee.id not in assigned_ids:
        raise HTTPException(status_code=400, detail='Esse profissional não realiza o serviço selecionado')


def resolve_booking_employee(db: Session, service: Service, employee_id: int | None) -> User | None:
    if employee_id is not None:
        employee = db.get(User, employee_id)
        validate_service_employee(service, employee)
        return employee

    active_employees = [item for item in service.employees if item.active and item.is_employee]

    if len(active_employees) == 1:
        return active_employees[0]

    if len(active_employees) > 1:
        raise HTTPException(status_code=400, detail='Escolha o profissional para esse serviço')

    return None


@router.post('', response_model=BookingOut)
def create_booking(payload: BookingCreate, db: Session = Depends(get_db)):
    client = db.get(Client, payload.client_id)
    service = db.get(Service, payload.service_id)

    if not client:
        raise HTTPException(status_code=404, detail='Cliente não encontrado')

    if not service:
        raise HTTPException(status_code=404, detail='Serviço não encontrado')

    if not service.active:
        raise HTTPException(status_code=400, detail='Serviço inativo')

    ensure_public_booking_allowed(db)
    employee = resolve_booking_employee(db, service, payload.employee_id)

    end_time = add_minutes_to_time(payload.time, service.duration)

    validate_booking_window(
        db=db,
        date_value=payload.date,
        start_time=payload.time,
        end_time=end_time,
        validate_future_start=True,
        employee_id=employee.id if employee else None,
    )

    booking = Booking(
        client_id=client.id,
        employee_id=employee.id if employee else None,
        service_id=service.id,
        date=payload.date,
        time=payload.time,
        end_time=end_time,
        notes=payload.notes,
        status='pending',
        payment_status='pending',
        payment_amount=service.price,
        discount_amount=Decimal('0.00'),
        attendance_confirmation_status='pending',
    )

    db.add(booking)
    db.commit()
    db.refresh(booking)

    create_admin_notification_for_new_booking(db, booking, client, service)

    try:
        send_new_booking_email_to_admin(client, service, booking)
    except Exception as error:
        print(f'Erro ao enviar e-mail de novo agendamento: {error}')

    publish_realtime_event(
        'admin',
        'new_booking',
        {
            'bookingId': booking.id,
            'clientName': client.name,
            'serviceName': service.name,
            'employeeId': booking.employee_id,
            'employeeName': booking.employee.name if booking.employee else None,
            'date': booking.date,
            'time': booking.time,
            'endTime': get_booking_end_time(booking, service),
        },
    )
    publish_realtime_event(
        'public',
        'booking_created',
        {
            'bookingId': booking.id,
            'serviceId': service.id,
            'employeeId': booking.employee_id,
            'date': booking.date,
            'time': booking.time,
            'endTime': get_booking_end_time(booking, service),
        },
    )

    return serialize_booking(booking, client, service, db)


@router.get('/client/{client_id}', response_model=list[BookingOut])
def list_client_bookings(client_id: int, db: Session = Depends(get_db)):
    rows = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(Client.id == client_id)
        .order_by(Booking.date.desc(), Booking.time.desc())
        .all()
    )

    return [
        serialize_booking(booking, client, service, db)
        for booking, client, service in rows
    ]


@router.put('/client/{client_id}/{booking_id}/cancel')
def cancel_client_booking(client_id: int, booking_id: int, db: Session = Depends(get_db)):
    booking = (
        db.query(Booking)
        .filter(
            Booking.id == booking_id,
            Booking.client_id == client_id,
        )
        .first()
    )

    if not booking:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado')

    if booking.status == 'completed':
        raise HTTPException(
            status_code=400,
            detail='Não é possível cancelar um agendamento concluído',
        )

    if booking.status == 'cancelled':
        return {
            'success': True,
            'message': 'Agendamento já estava cancelado',
        }

    booking.status = 'cancelled'
    booking.payment_status = 'pending'
    booking.discount_amount = Decimal('0.00')

    db.commit()
    db.refresh(booking)

    service = db.get(Service, booking.service_id)

    publish_booking_event('all', 'booking_cancelled', booking, service)

    return {
        'success': True,
        'message': 'Agendamento cancelado com sucesso',
    }


@router.get('/admin', response_model=list[BookingOut])
def list_admin_bookings(
    employeeId: int | None = None,
    date: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    query = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
    )

    if user_is_admin(current_user):
        if employeeId is not None:
            query = query.filter(Booking.employee_id == employeeId)
    else:
        query = query.filter(Booking.employee_id == current_user.id)

    if date:
        query = query.filter(Booking.date == date)

    rows = query.order_by(Booking.date.desc(), Booking.time.desc()).all()

    return [
        serialize_booking(booking, client, service, db)
        for booking, client, service in rows
    ]


def ensure_booking_access(current_user: User, booking: Booking) -> None:
    if user_is_admin(current_user):
        return

    if booking.employee_id == current_user.id:
        return

    raise HTTPException(status_code=403, detail='Você só pode acessar seus próprios agendamentos')


def resolve_panel_booking_employee(current_user: User, service: Service, requested_employee_id: int | None, db: Session) -> User | None:
    if user_is_admin(current_user):
        return resolve_booking_employee(db, service, requested_employee_id)

    if not current_user.is_employee:
        raise HTTPException(status_code=403, detail='Usuário não é funcionário')

    if requested_employee_id is not None and requested_employee_id != current_user.id:
        raise HTTPException(status_code=403, detail='Funcionário só pode criar agendamentos para si próprio')

    validate_service_employee(service, current_user)
    return current_user


@router.post('/admin', response_model=BookingOut)
def create_admin_booking(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    client = db.get(Client, payload.client_id)
    service = db.get(Service, payload.service_id)

    if not client:
        raise HTTPException(status_code=404, detail='Cliente não encontrado')

    if not service:
        raise HTTPException(status_code=404, detail='Serviço não encontrado')

    if not service.active:
        raise HTTPException(status_code=400, detail='Serviço inativo')

    employee = resolve_panel_booking_employee(current_user, service, payload.employee_id, db)
    end_time = add_minutes_to_time(payload.time, service.duration)

    validate_booking_window(
        db=db,
        date_value=payload.date,
        start_time=payload.time,
        end_time=end_time,
        validate_future_start=False,
        employee_id=employee.id if employee else None,
    )

    booking = Booking(
        client_id=client.id,
        user_id=current_user.id,
        employee_id=employee.id if employee else None,
        service_id=service.id,
        date=payload.date,
        time=payload.time,
        end_time=end_time,
        notes=payload.notes,
        status='pending',
        payment_status='pending',
        payment_amount=service.price,
        discount_amount=Decimal('0.00'),
        attendance_confirmation_status='pending',
    )

    db.add(booking)
    db.commit()
    db.refresh(booking)

    create_admin_notification_for_new_booking(db, booking, client, service)
    publish_booking_event('all', 'new_booking', booking, service)

    return serialize_booking(booking, client, service, db)


@router.put('/admin/{booking_id}/schedule', response_model=BookingOut)
def update_booking_schedule(
    booking_id: int,
    payload: BookingScheduleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    row = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(Booking.id == booking_id)
        .first()
    )

    if not row:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado')

    booking, client, service = row
    ensure_booking_access(current_user, booking)

    if booking.status in {'completed', 'cancelled', 'no_show'}:
        raise HTTPException(
            status_code=400,
            detail='Só é possível ajustar horário de agendamentos pendentes',
        )

    data = payload.model_dump(exclude_unset=True)
    new_date = data.get('date') or booking.date
    new_time = data.get('time') or booking.time
    new_end_time = data.get('end_time') or get_booking_end_time(booking, service)

    validate_booking_window(
        db=db,
        date_value=new_date,
        start_time=new_time,
        end_time=new_end_time,
        ignored_booking_id=booking.id,
        validate_future_start=False,
        employee_id=booking.employee_id,
    )

    booking.date = new_date
    booking.time = new_time
    booking.end_time = new_end_time

    db.commit()
    db.refresh(booking)

    publish_realtime_event(
        'all',
        'booking_updated',
        {
            'bookingId': booking.id,
            'date': booking.date,
            'time': booking.time,
            'endTime': get_booking_end_time(booking, service),
        },
    )

    return serialize_booking(booking, client, service, db)


@router.put('/admin/{booking_id}/complete', response_model=BookingOut)
def complete_booking(
    booking_id: int,
    payload: BookingCompleteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    row = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(Booking.id == booking_id)
        .first()
    )

    if not row:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado')

    booking, client, service = row
    ensure_booking_access(current_user, booking)

    if booking.status in {'cancelled', 'no_show'}:
        raise HTTPException(
            status_code=400,
            detail='Não é possível concluir um agendamento cancelado ou marcado como não compareceu',
        )

    if payload.discount_amount > booking.payment_amount:
        raise HTTPException(
            status_code=400,
            detail='O desconto não pode ser maior que o valor do agendamento',
        )

    booking.status = 'completed'
    booking.payment_status = 'paid'
    booking.discount_amount = payload.discount_amount

    db.commit()
    db.refresh(booking)

    publish_realtime_event(
        'all',
        'booking_updated',
        {'bookingId': booking.id, 'status': booking.status},
    )

    return serialize_booking(booking, client, service, db)


@router.put('/admin/{booking_id}/resolve', response_model=BookingOut)
def resolve_booking(
    booking_id: int,
    payload: BookingResolveRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    row = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(Booking.id == booking_id)
        .first()
    )

    if not row:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado')

    booking, client, service = row
    ensure_booking_access(current_user, booking)

    if payload.status not in {'cancelled', 'no_show'}:
        raise HTTPException(
            status_code=400,
            detail='Use apenas cancelled ou no_show para resolver o agendamento',
        )

    if booking.status == 'completed':
        raise HTTPException(
            status_code=400,
            detail='Não é possível alterar um agendamento concluído',
        )

    start_datetime = booking_start_datetime(booking)

    if payload.status == 'no_show' and now_local() < start_datetime:
        raise HTTPException(
            status_code=400,
            detail='Só é possível marcar não compareceu depois do horário do agendamento',
        )

    booking.status = payload.status
    booking.payment_status = 'pending'
    booking.discount_amount = Decimal('0.00')

    db.commit()
    db.refresh(booking)

    publish_realtime_event(
        'all',
        'booking_cancelled' if booking.status == 'cancelled' else 'booking_updated',
        {'bookingId': booking.id, 'status': booking.status},
    )

    return serialize_booking(booking, client, service, db)


@router.put('/admin/{booking_id}/attendance', response_model=BookingOut)
def update_attendance_confirmation(
    booking_id: int,
    payload: BookingAttendanceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    row = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(Booking.id == booking_id)
        .first()
    )

    if not row:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado')

    booking, client, service = row
    ensure_booking_access(current_user, booking)

    if payload.attendance_confirmation_status not in VALID_ATTENDANCE_CONFIRMATION_STATUSES:
        raise HTTPException(status_code=400, detail='Status de confirmação de presença inválido')

    booking.attendance_confirmation_status = payload.attendance_confirmation_status

    if payload.attendance_confirmation_status == 'confirmed':
        booking.attendance_confirmed_at = now_utc()

    if payload.attendance_confirmation_status in {'pending', 'no_response'}:
        booking.attendance_confirmed_at = None

    db.commit()
    db.refresh(booking)

    publish_realtime_event(
        'admin',
        'booking_updated',
        {'bookingId': booking.id, 'attendanceConfirmationStatus': booking.attendance_confirmation_status},
    )

    return serialize_booking(booking, client, service, db)


@router.put('/admin/{booking_id}/attendance-message-sent', response_model=BookingOut)
def mark_attendance_message_sent(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    row = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(Booking.id == booking_id)
        .first()
    )

    if not row:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado')

    booking, client, service = row
    ensure_booking_access(current_user, booking)
    booking.attendance_confirmation_sent_at = now_utc()

    db.commit()
    db.refresh(booking)

    publish_realtime_event(
        'admin',
        'booking_updated',
        {'bookingId': booking.id, 'attendanceConfirmationSentAt': str(booking.attendance_confirmation_sent_at)},
    )

    return serialize_booking(booking, client, service, db)


@router.put('/admin/{booking_id}', response_model=BookingOut)
def update_admin_booking(
    booking_id: int,
    payload: BookingAdminUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    row = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(Booking.id == booking_id)
        .first()
    )

    if not row:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado')

    booking, client, service = row
    ensure_booking_access(current_user, booking)
    data = payload.model_dump(exclude_unset=True)

    if 'status' in data and data['status'] is not None:
        if data['status'] not in VALID_BOOKING_STATUSES:
            raise HTTPException(status_code=400, detail='Status do agendamento inválido')

        booking.status = data['status']

        if data['status'] == 'completed':
            booking.payment_status = 'paid'

        if data['status'] in {'pending', 'cancelled', 'no_show'}:
            booking.payment_status = 'pending'

    payment_status = data.get('paymentStatus') or data.get('payment_status')

    if payment_status is not None:
        if payment_status not in VALID_PAYMENT_STATUSES:
            raise HTTPException(status_code=400, detail='Status do pagamento inválido')

        booking.payment_status = payment_status

    discount_amount = data.get('discountAmount')

    if discount_amount is None:
        discount_amount = data.get('discount_amount')

    if discount_amount is not None:
        if discount_amount < 0:
            raise HTTPException(status_code=400, detail='O desconto não pode ser negativo')

        if discount_amount > booking.payment_amount:
            raise HTTPException(
                status_code=400,
                detail='O desconto não pode ser maior que o valor do agendamento',
            )

        booking.discount_amount = discount_amount

    attendance_status = data.get('attendanceConfirmationStatus') or data.get('attendance_confirmation_status')

    if attendance_status is not None:
        if attendance_status not in VALID_ATTENDANCE_CONFIRMATION_STATUSES:
            raise HTTPException(status_code=400, detail='Status de confirmação de presença inválido')

        booking.attendance_confirmation_status = attendance_status

        if attendance_status == 'confirmed':
            booking.attendance_confirmed_at = now_utc()

        if attendance_status in {'pending', 'no_response'}:
            booking.attendance_confirmed_at = None

    if 'notes' in data:
        booking.notes = data['notes']

    db.commit()
    db.refresh(booking)

    publish_booking_event('all', 'booking_updated', booking, service)

    return serialize_booking(booking, client, service, db)
