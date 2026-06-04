from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class BookingCreate(BaseModel):
    client_id: int
    service_id: int
    employee_id: int | None = None
    date: str
    time: str
    notes: str | None = None


class BookingCompleteRequest(BaseModel):
    discount_amount: Decimal = Field(default=Decimal('0.00'), ge=0, decimal_places=2)


class BookingResolveRequest(BaseModel):
    status: str


class BookingAttendanceUpdate(BaseModel):
    attendance_confirmation_status: str


class BookingStatusUpdate(BaseModel):
    status: str


class PaymentStatusUpdate(BaseModel):
    payment_status: str


class BookingAdminUpdate(BaseModel):
    status: str | None = None
    paymentStatus: str | None = None
    payment_status: str | None = None
    discountAmount: Decimal | None = Field(default=None, ge=0, decimal_places=2)
    discount_amount: Decimal | None = Field(default=None, ge=0, decimal_places=2)
    attendanceConfirmationStatus: str | None = None
    attendance_confirmation_status: str | None = None
    notes: str | None = None


class BookingScheduleUpdate(BaseModel):
    date: str | None = None
    time: str | None = None
    end_time: str | None = None


class BookingOut(BaseModel):
    id: int
    client_id: int
    client_name: str
    client_phone: str
    client_email: str | None = None
    service_id: int
    service_name: str
    employee_id: int | None = None
    employee_name: str | None = None
    service_duration: int
    date: str
    time: str
    end_time: str
    status: str
    payment_status: str
    payment_amount: Decimal
    discount_amount: Decimal
    final_amount: Decimal
    attendance_confirmation_status: str
    attendance_confirmation_sent_at: datetime | None = None
    attendance_confirmed_at: datetime | None = None
    reminder_email_sent_at: datetime | None = None
    is_overdue: bool
    needs_action: bool
    attendance_confirmation_due: bool
    testimonial_id: int | None = None
    testimonial_submitted: bool = False
    notes: str | None = None
    confirmation_token: str | None = None


class DashboardBookingItemOut(BaseModel):
    id: int
    client_name: str
    client_phone: str
    client_email: str | None = None
    service_name: str
    employee_name: str | None = None
    service_duration: int
    date: str
    time: str
    end_time: str
    status: str
    payment_status: str
    amount: Decimal
    attendance_confirmation_status: str
    attendance_confirmation_due: bool
    needs_action: bool


class DashboardStatsOut(BaseModel):
    totalBookings: int
    todayBookings: int
    monthBookings: int
    totalClients: int
    totalRevenue: Decimal
    monthRevenue: Decimal
    receivableAmount: Decimal
    monthReceivableAmount: Decimal
    pendingPayments: int
    upcomingBookings: int
    pendingActionBookings: int
    attendanceConfirmationDue: int
    completedMonthBookings: int
    cancelledMonthBookings: int
    noShowMonthBookings: int
    selectedMonth: int
    selectedYear: int
    accountsReceivable: list[DashboardBookingItemOut]
    todaySchedule: list[DashboardBookingItemOut]
    pendingActionSchedule: list[DashboardBookingItemOut]
    attendanceConfirmationSchedule: list[DashboardBookingItemOut]