from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException

from app.db.models import Booking, Service


def now_local() -> datetime:
    return datetime.now()


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def parse_date(date_value: str) -> datetime:
    try:
        return datetime.strptime(date_value, '%Y-%m-%d')
    except ValueError:
        raise HTTPException(status_code=400, detail='Data inválida')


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


def minutes_to_time(minutes: int) -> str:
    if minutes < 0 or minutes > 24 * 60:
        raise HTTPException(status_code=400, detail='Horário inválido')

    hour = minutes // 60
    minute = minutes % 60

    if hour == 24 and minute == 0:
        return '24:00'

    if hour > 23:
        raise HTTPException(status_code=400, detail='Horário inválido')

    return f'{hour:02d}:{minute:02d}'


def add_minutes_to_time(time_value: str, minutes: int) -> str:
    return minutes_to_time(time_to_minutes(time_value) + minutes)


def combine_date_time(date_value: str, time_value: str) -> datetime:
    if time_value == '24:00':
        return parse_date(date_value) + timedelta(days=1)

    try:
        return datetime.strptime(f'{date_value} {time_value}', '%Y-%m-%d %H:%M')
    except ValueError:
        raise HTTPException(status_code=400, detail='Data ou horário inválido')


def booking_start_datetime(booking: Booking) -> datetime:
    return combine_date_time(booking.date, booking.time)


def get_booking_end_time(booking: Booking, service: Service | None = None) -> str:
    if booking.end_time:
        return booking.end_time

    if service:
        return add_minutes_to_time(booking.time, service.duration)

    return booking.time


def booking_end_datetime(booking: Booking, service: Service | None = None) -> datetime:
    return combine_date_time(booking.date, get_booking_end_time(booking, service))


def get_final_amount(booking: Booking) -> Decimal:
    payment_amount = Decimal(str(booking.payment_amount or 0))
    discount_amount = Decimal(str(booking.discount_amount or 0))
    final_amount = payment_amount - discount_amount

    return max(final_amount, Decimal('0.00'))


def is_overdue(booking: Booking, service: Service) -> bool:
    if booking.status != 'pending':
        return False

    return booking_end_datetime(booking, service) < now_local()


def needs_action(booking: Booking, service: Service) -> bool:
    return is_overdue(booking, service)


ATTENDANCE_CONFIRMATION_WINDOW_MINUTES = 60


def attendance_confirmation_due(booking: Booking, service: Service) -> bool:
    if booking.status != 'pending':
        return False

    if booking.attendance_confirmation_status == 'confirmed':
        return False

    start_datetime = booking_start_datetime(booking)
    difference_minutes = (start_datetime - now_local()).total_seconds() / 60

    return 0 <= difference_minutes <= ATTENDANCE_CONFIRMATION_WINDOW_MINUTES