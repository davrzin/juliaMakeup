from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.models import Booking, Client, Service
from app.db.session import get_db
from app.routers.auth import get_current_admin
from app.schemas import DashboardBookingItemOut, DashboardStatsOut

router = APIRouter(prefix='/admin/dashboard', tags=['dashboard'])

ATTENDANCE_CONFIRMATION_WINDOW_MINUTES = 60


def now_local() -> datetime:
    return datetime.now()


def parse_booking_date(record: Booking) -> date | None:
    try:
        return datetime.strptime(record.date, '%Y-%m-%d').date()
    except ValueError:
        return None


def booking_start_datetime(booking: Booking) -> datetime:
    return datetime.strptime(f'{booking.date} {booking.time}', '%Y-%m-%d %H:%M')


def get_booking_end_time(booking: Booking, service: Service) -> str:
    if booking.end_time:
        return booking.end_time

    start_datetime = booking_start_datetime(booking)
    end_datetime = start_datetime + timedelta(minutes=service.duration)

    return end_datetime.strftime('%H:%M')


def booking_end_datetime(booking: Booking, service: Service) -> datetime:
    end_time = get_booking_end_time(booking, service)

    return datetime.strptime(f'{booking.date} {end_time}', '%Y-%m-%d %H:%M')


def get_final_amount(booking: Booking) -> int:
    discount_amount = booking.discount_amount or 0
    return max(booking.payment_amount - discount_amount, 0)


def is_same_month(record: Booking, month: int, year: int) -> bool:
    booking_day = parse_booking_date(record)

    if not booking_day:
        return False

    return booking_day.month == month and booking_day.year == year


def needs_action(booking: Booking, service: Service) -> bool:
    if booking.status != 'pending':
        return False

    return booking_end_datetime(booking, service) < now_local()


def attendance_confirmation_due(booking: Booking, service: Service) -> bool:
    if booking.status != 'pending':
        return False

    if booking.attendance_confirmation_status == 'confirmed':
        return False

    start_datetime = booking_start_datetime(booking)
    difference_minutes = (start_datetime - now_local()).total_seconds() / 60

    return 0 <= difference_minutes <= ATTENDANCE_CONFIRMATION_WINDOW_MINUTES


def is_upcoming(booking: Booking, service: Service) -> bool:
    if booking.status != 'pending':
        return False

    return booking_start_datetime(booking) > now_local()


def serialize_dashboard_booking(
    booking: Booking,
    client: Client,
    service: Service,
) -> DashboardBookingItemOut:
    return DashboardBookingItemOut(
        id=booking.id,
        client_name=client.name,
        client_phone=client.phone,
        client_email=client.email,
        service_name=service.name,
        service_duration=service.duration,
        date=booking.date,
        time=booking.time,
        end_time=get_booking_end_time(booking, service),
        status=booking.status,
        payment_status=booking.payment_status,
        amount=get_final_amount(booking),
        attendance_confirmation_status=booking.attendance_confirmation_status,
        attendance_confirmation_due=attendance_confirmation_due(booking, service),
        needs_action=needs_action(booking, service),
    )


@router.get('', response_model=DashboardStatsOut)
def get_stats(
    month: int | None = Query(default=None, ge=1, le=12),
    year: int | None = Query(default=None, ge=2000, le=2100),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    today = date.today()
    today_key = today.isoformat()
    selected_month = month or today.month
    selected_year = year or today.year

    all_bookings = db.query(Booking).all()
    all_clients = db.query(Client).all()

    booking_rows = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .all()
    )

    completed_paid_bookings = [
        booking
        for booking in all_bookings
        if booking.status == 'completed' and booking.payment_status == 'paid'
    ]

    receivable_bookings = [
        booking
        for booking in all_bookings
        if booking.status == 'completed' and booking.payment_status == 'pending'
    ]

    month_bookings = [
        booking
        for booking in all_bookings
        if is_same_month(booking, selected_month, selected_year)
    ]

    month_completed_paid_bookings = [
        booking
        for booking in month_bookings
        if booking.status == 'completed' and booking.payment_status == 'paid'
    ]

    month_receivable_bookings = [
        booking
        for booking in month_bookings
        if booking.status == 'completed' and booking.payment_status == 'pending'
    ]

    accounts_receivable = [
        serialize_dashboard_booking(booking, client, service)
        for booking, client, service in booking_rows
        if booking.status == 'completed' and booking.payment_status == 'pending'
    ]

    today_schedule = [
        serialize_dashboard_booking(booking, client, service)
        for booking, client, service in booking_rows
        if booking.date == today_key and booking.status == 'pending'
    ]

    pending_action_schedule = [
        serialize_dashboard_booking(booking, client, service)
        for booking, client, service in booking_rows
        if needs_action(booking, service)
    ]

    attendance_confirmation_schedule = [
        serialize_dashboard_booking(booking, client, service)
        for booking, client, service in booking_rows
        if attendance_confirmation_due(booking, service)
    ]

    accounts_receivable.sort(key=lambda item: (item.date, item.time))
    today_schedule.sort(key=lambda item: item.time)
    pending_action_schedule.sort(key=lambda item: (item.date, item.time))
    attendance_confirmation_schedule.sort(key=lambda item: (item.date, item.time))

    upcoming_count = sum(
        1
        for booking, _client, service in booking_rows
        if is_upcoming(booking, service)
    )

    pending_action_count = len(pending_action_schedule)
    attendance_confirmation_due_count = len(attendance_confirmation_schedule)

    return DashboardStatsOut(
        totalBookings=len(all_bookings),
        todayBookings=sum(
            1
            for booking in all_bookings
            if booking.date == today_key and booking.status == 'pending'
        ),
        monthBookings=len(month_bookings),
        totalClients=len(all_clients),
        totalRevenue=sum(get_final_amount(booking) for booking in completed_paid_bookings),
        monthRevenue=sum(get_final_amount(booking) for booking in month_completed_paid_bookings),
        receivableAmount=sum(get_final_amount(booking) for booking in receivable_bookings),
        monthReceivableAmount=sum(get_final_amount(booking) for booking in month_receivable_bookings),
        pendingPayments=len(receivable_bookings),
        upcomingBookings=upcoming_count,
        pendingActionBookings=pending_action_count,
        attendanceConfirmationDue=attendance_confirmation_due_count,
        completedMonthBookings=sum(1 for booking in month_bookings if booking.status == 'completed'),
        cancelledMonthBookings=sum(1 for booking in month_bookings if booking.status == 'cancelled'),
        noShowMonthBookings=sum(1 for booking in month_bookings if booking.status == 'no_show'),
        selectedMonth=selected_month,
        selectedYear=selected_year,
        accountsReceivable=accounts_receivable[:8],
        todaySchedule=today_schedule,
        pendingActionSchedule=pending_action_schedule[:8],
        attendanceConfirmationSchedule=attendance_confirmation_schedule[:8],
    )
