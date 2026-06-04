from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.models import AgendaSettings, Booking, Client, ScheduleBlock, Service, User, WorkingHour
from app.db.session import get_db
from app.routers.auth import get_current_admin, get_current_employee_or_admin, user_is_admin
from app.realtime import publish_realtime_event
from app.schemas import (
    AgendaSettingsOut,
    AgendaSettingsUpdate,
    PublicScheduleStatusOut,
    ScheduleBlockCreate,
    ScheduleBlockOut,
    ScheduleBlockUpdate,
    ScheduleConfigOut,
    ScheduleDaySlotOut,
    ScheduleDaySummaryOut,
    WorkingHourBulkUpdate,
    WorkingHourOut,
)

router = APIRouter(prefix='/schedule', tags=['schedule'])

DEFAULT_CLOSED_MESSAGE = (
    'No momento não estamos recebendo novos agendamentos. '
    'Fale pelo WhatsApp para mais informações.'
)
DEFAULT_MAINTENANCE_MESSAGE = 'O site está em manutenção no momento. Tente novamente mais tarde.'

WEEKDAY_DEFAULTS = {
    0: {'active': True, 'start_time': '09:00', 'end_time': '18:00'},
    1: {'active': True, 'start_time': '09:00', 'end_time': '18:00'},
    2: {'active': True, 'start_time': '09:00', 'end_time': '18:00'},
    3: {'active': True, 'start_time': '09:00', 'end_time': '18:00'},
    4: {'active': True, 'start_time': '09:00', 'end_time': '18:00'},
    5: {'active': True, 'start_time': '09:00', 'end_time': '15:00'},
    6: {'active': False, 'start_time': '09:00', 'end_time': '15:00'},
}


def resolve_schedule_employee_id(current_user: User, requested_employee_id: int | None) -> int | None:
    if user_is_admin(current_user):
        return requested_employee_id

    if current_user.is_employee:
        return current_user.id

    raise HTTPException(status_code=403, detail='Usuário sem acesso à agenda')


def minutes_to_time(total_minutes: int) -> str:
    hour = total_minutes // 60
    minute = total_minutes % 60
    return f'{hour:02d}:{minute:02d}'


def time_to_minutes(time_value: str) -> int:
    try:
        hour, minute = time_value.split(':')
        hour_number = int(hour)
        minute_number = int(minute)
    except ValueError:
        raise HTTPException(status_code=400, detail='Horário inválido')

    if hour_number < 0 or hour_number > 23 or minute_number < 0 or minute_number > 59:
        raise HTTPException(status_code=400, detail='Horário inválido')

    return hour_number * 60 + minute_number


def validate_time_range(start_time: str | None, end_time: str | None) -> None:
    if not start_time or not end_time:
        raise HTTPException(status_code=400, detail='Informe horário inicial e final')

    if time_to_minutes(start_time) >= time_to_minutes(end_time):
        raise HTTPException(status_code=400, detail='O horário final precisa ser maior que o inicial')


def get_or_create_settings(db: Session) -> AgendaSettings:
    settings = db.query(AgendaSettings).order_by(AgendaSettings.id.asc()).first()

    if settings:
        return settings

    settings = AgendaSettings(
        agenda_open=True,
        closed_message=DEFAULT_CLOSED_MESSAGE,
        maintenance_mode=False,
        maintenance_message=DEFAULT_MAINTENANCE_MESSAGE,
        client_slot_interval_minutes=30,
    )

    db.add(settings)
    db.commit()
    db.refresh(settings)

    return settings


def ensure_working_hours(db: Session, employee_id: int | None = None) -> list[WorkingHour]:
    existing = {
        item.weekday: item
        for item in db.query(WorkingHour).filter(WorkingHour.employee_id == employee_id).all()
    }

    changed = False

    for weekday, defaults in WEEKDAY_DEFAULTS.items():
        if weekday in existing:
            continue

        item = WorkingHour(
            employee_id=employee_id,
            weekday=weekday,
            active=defaults['active'],
            start_time=defaults['start_time'],
            end_time=defaults['end_time'],
        )
        db.add(item)
        changed = True

    if changed:
        db.commit()

    return db.query(WorkingHour).filter(WorkingHour.employee_id == employee_id).order_by(WorkingHour.weekday.asc()).all()


def serialize_settings(settings: AgendaSettings) -> AgendaSettingsOut:
    return AgendaSettingsOut(
        id=settings.id,
        agenda_open=settings.agenda_open,
        closed_message=settings.closed_message,
        maintenance_mode=settings.maintenance_mode,
        maintenance_message=settings.maintenance_message,
        slot_interval_minutes=settings.client_slot_interval_minutes,
        created_at=settings.created_at,
        updated_at=settings.updated_at,
    )


def serialize_working_hour(item: WorkingHour) -> WorkingHourOut:
    return WorkingHourOut(
        id=item.id,
        employee_id=item.employee_id,
        weekday=item.weekday,
        active=item.active,
        start_time=item.start_time,
        end_time=item.end_time,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def serialize_block(item: ScheduleBlock) -> ScheduleBlockOut:
    return ScheduleBlockOut(
        id=item.id,
        employee_id=item.employee_id,
        date=item.date,
        start_time=item.start_time,
        end_time=item.end_time,
        all_day=item.all_day,
        reason=item.reason,
        active=item.active,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


@router.get('/public/status', response_model=PublicScheduleStatusOut)
def get_public_schedule_status(db: Session = Depends(get_db)):
    settings = get_or_create_settings(db)

    if settings.maintenance_mode:
        return PublicScheduleStatusOut(
            agenda_open=False,
            maintenance_mode=True,
            message=settings.maintenance_message,
        )

    if not settings.agenda_open:
        return PublicScheduleStatusOut(
            agenda_open=False,
            maintenance_mode=False,
            message=settings.closed_message,
        )

    return PublicScheduleStatusOut(
        agenda_open=True,
        maintenance_mode=False,
        message=None,
    )



@router.get('/public/working-hours', response_model=list[WorkingHourOut])
def get_public_working_hours(db: Session = Depends(get_db)):
    working_hours = ensure_working_hours(db)

    return [serialize_working_hour(item) for item in working_hours]


@router.get('/admin/config', response_model=ScheduleConfigOut)
def get_schedule_config(
    include_inactive_blocks: bool = Query(default=True),
    employeeId: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    selected_employee_id = resolve_schedule_employee_id(current_user, employeeId)
    settings = get_or_create_settings(db)
    working_hours = ensure_working_hours(db, selected_employee_id)

    blocks_query = db.query(ScheduleBlock).filter(ScheduleBlock.employee_id == selected_employee_id)

    if not include_inactive_blocks:
        blocks_query = blocks_query.filter(ScheduleBlock.active.is_(True))

    blocks = blocks_query.order_by(ScheduleBlock.date.desc(), ScheduleBlock.start_time.asc()).all()

    return ScheduleConfigOut(
        settings=serialize_settings(settings),
        working_hours=[serialize_working_hour(item) for item in working_hours],
        blocks=[serialize_block(item) for item in blocks],
    )


@router.get('/admin/day-summary', response_model=ScheduleDaySummaryOut)
def get_day_summary(
    date: str,
    employeeId: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    selected_employee_id = resolve_schedule_employee_id(current_user, employeeId)
    employee = db.get(User, selected_employee_id) if selected_employee_id is not None else None
    weekday = datetime.strptime(date, '%Y-%m-%d').weekday()
    working_hour = (
        db.query(WorkingHour)
        .filter(WorkingHour.weekday == weekday, WorkingHour.employee_id == selected_employee_id)
        .first()
    )

    if not working_hour:
        working_hour = (
            db.query(WorkingHour)
            .filter(WorkingHour.weekday == weekday, WorkingHour.employee_id.is_(None))
            .first()
        )

    if not working_hour or not working_hour.active:
        return ScheduleDaySummaryOut(
            date=date,
            employee_id=selected_employee_id,
            employee_name=employee.name if employee else None,
            slots=[],
        )

    interval = max(5, get_or_create_settings(db).client_slot_interval_minutes or 30)
    work_start = time_to_minutes(working_hour.start_time)
    work_end = time_to_minutes(working_hour.end_time)

    rows = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(
            Booking.date == date,
            Booking.status.notin_(['cancelled', 'no_show']),
        )
    )

    if selected_employee_id is not None:
        rows = rows.filter(Booking.employee_id == selected_employee_id)

    booking_by_start = {booking.time: (booking, client, service) for booking, client, service in rows.all()}

    slots: list[ScheduleDaySlotOut] = []

    for start_minutes in range(work_start, work_end, interval):
        time_value = minutes_to_time(start_minutes)
        row = booking_by_start.get(time_value)

        if row:
            booking, client, service = row
            slots.append(ScheduleDaySlotOut(
                time=booking.time,
                end_time=booking.end_time,
                status='booked',
                available=False,
                booking_id=booking.id,
                client_name=client.name,
                service_name=service.name,
            ))
            continue

        slots.append(ScheduleDaySlotOut(
            time=time_value,
            end_time=minutes_to_time(min(start_minutes + interval, work_end)),
            status='available',
            available=True,
        ))

    return ScheduleDaySummaryOut(
        date=date,
        employee_id=selected_employee_id,
        employee_name=employee.name if employee else None,
        slots=slots,
    )


@router.put('/admin/settings', response_model=AgendaSettingsOut)
def update_schedule_settings(
    payload: AgendaSettingsUpdate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    settings = get_or_create_settings(db)
    data = payload.model_dump(exclude_unset=True)

    if 'agenda_open' in data and data['agenda_open'] is not None:
        settings.agenda_open = data['agenda_open']

    if 'closed_message' in data and data['closed_message'] is not None:
        settings.closed_message = data['closed_message'].strip() or DEFAULT_CLOSED_MESSAGE

    if 'maintenance_mode' in data and data['maintenance_mode'] is not None:
        settings.maintenance_mode = data['maintenance_mode']

    if 'maintenance_message' in data and data['maintenance_message'] is not None:
        settings.maintenance_message = data['maintenance_message'].strip() or DEFAULT_MAINTENANCE_MESSAGE

    if 'slot_interval_minutes' in data and data['slot_interval_minutes'] is not None:
        settings.client_slot_interval_minutes = data['slot_interval_minutes']

    db.commit()
    db.refresh(settings)

    publish_realtime_event(
        'all',
        'schedule_updated',
        {
            'source': 'settings',
            'agendaOpen': settings.agenda_open,
            'maintenanceMode': settings.maintenance_mode,
        },
    )

    return serialize_settings(settings)


@router.put('/admin/working-hours', response_model=list[WorkingHourOut])
def update_working_hours(
    payload: WorkingHourBulkUpdate,
    employeeId: int | None = None,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    ensure_working_hours(db, employeeId)

    existing = {
        item.weekday: item
        for item in db.query(WorkingHour).filter(WorkingHour.employee_id == employeeId).all()
    }

    for item in payload.items:
        working_hour = existing.get(item.weekday)

        if not working_hour:
            working_hour = WorkingHour(
                employee_id=employeeId,
                weekday=item.weekday,
                active=item.active,
                start_time=item.start_time or '09:00',
                end_time=item.end_time or '18:00',
            )
            db.add(working_hour)
            existing[item.weekday] = working_hour

        working_hour.active = item.active

        if item.active:
            validate_time_range(item.start_time, item.end_time)
            working_hour.start_time = item.start_time
            working_hour.end_time = item.end_time
        else:
            working_hour.start_time = item.start_time or working_hour.start_time or '09:00'
            working_hour.end_time = item.end_time or working_hour.end_time or '18:00'

    db.commit()

    working_hours = db.query(WorkingHour).filter(WorkingHour.employee_id == employeeId).order_by(WorkingHour.weekday.asc()).all()

    publish_realtime_event(
        'all',
        'schedule_updated',
        {'source': 'working_hours'},
    )

    return [serialize_working_hour(item) for item in working_hours]


@router.get('/admin/blocks', response_model=list[ScheduleBlockOut])
def list_schedule_blocks(
    include_inactive: bool = Query(default=True),
    employeeId: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    selected_employee_id = resolve_schedule_employee_id(current_user, employeeId)
    query = db.query(ScheduleBlock).filter(ScheduleBlock.employee_id == selected_employee_id)

    if not include_inactive:
        query = query.filter(ScheduleBlock.active.is_(True))

    blocks = query.order_by(ScheduleBlock.date.desc(), ScheduleBlock.start_time.asc()).all()

    return [serialize_block(item) for item in blocks]


@router.post('/admin/blocks', response_model=ScheduleBlockOut, status_code=status.HTTP_201_CREATED)
def create_schedule_block(
    payload: ScheduleBlockCreate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    if payload.all_day:
        start_time = None
        end_time = None
    else:
        validate_time_range(payload.start_time, payload.end_time)
        start_time = payload.start_time
        end_time = payload.end_time

    block = ScheduleBlock(
        employee_id=payload.employee_id,
        date=payload.date,
        start_time=start_time,
        end_time=end_time,
        all_day=payload.all_day,
        reason=payload.reason,
        active=payload.active,
    )

    db.add(block)
    db.commit()
    db.refresh(block)

    publish_realtime_event(
        'all',
        'schedule_updated',
        {'source': 'block_created', 'blockId': block.id},
    )

    return serialize_block(block)


@router.put('/admin/blocks/{block_id}', response_model=ScheduleBlockOut)
def update_schedule_block(
    block_id: int,
    payload: ScheduleBlockUpdate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    block = db.get(ScheduleBlock, block_id)

    if not block:
        raise HTTPException(status_code=404, detail='Bloqueio não encontrado')

    data = payload.model_dump(exclude_unset=True)

    if 'employee_id' in data:
        block.employee_id = data['employee_id']

    if 'date' in data and data['date'] is not None:
        block.date = data['date']

    if 'all_day' in data and data['all_day'] is not None:
        block.all_day = data['all_day']

    if 'reason' in data:
        block.reason = data['reason']

    if 'active' in data and data['active'] is not None:
        block.active = data['active']

    if block.all_day:
        block.start_time = None
        block.end_time = None
    else:
        start_time = data.get('start_time', block.start_time)
        end_time = data.get('end_time', block.end_time)
        validate_time_range(start_time, end_time)
        block.start_time = start_time
        block.end_time = end_time

    db.commit()
    db.refresh(block)

    publish_realtime_event(
        'all',
        'schedule_updated',
        {'source': 'block_updated', 'blockId': block.id},
    )

    return serialize_block(block)


@router.delete('/admin/blocks/{block_id}')
def delete_schedule_block(
    block_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    block = db.get(ScheduleBlock, block_id)

    if not block:
        raise HTTPException(status_code=404, detail='Bloqueio não encontrado')

    deleted_block_id = block.id

    db.delete(block)
    db.commit()

    publish_realtime_event(
        'all',
        'schedule_updated',
        {'source': 'block_deleted', 'blockId': deleted_block_id},
    )

    return {'success': True, 'message': 'Bloqueio removido com sucesso'}
