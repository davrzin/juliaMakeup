from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.schemas_bookings import (
    BookingAdminUpdate,
    BookingAttendanceUpdate,
    BookingCompleteRequest,
    BookingCreate,
    BookingOut,
    BookingResolveRequest,
    BookingScheduleUpdate,
    BookingStatusUpdate,
    DashboardBookingItemOut,
    DashboardStatsOut,
    PaymentStatusUpdate,
)
from app.schemas_schedule import (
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
    WorkingHourUpdate,
)


# ============================================
# AUTENTICAÇÃO / ADMIN
# ============================================

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = 'bearer'


class LoginRequest(BaseModel):
    email: str
    password: str


class AdminLoginStartResponse(BaseModel):
    requiresOtp: bool = True
    email: str
    expiresInSeconds: int = 600
    message: str = 'Código de segurança enviado para o e-mail do administrador.'
    devCode: str | None = None


class AdminLoginVerifyRequest(BaseModel):
    email: str
    password: str | None = None
    code: str = Field(min_length=4, max_length=10)


class CreateAdminRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    phone: str | None = None
    role: str
    is_admin: bool = False
    is_employee: bool = False
    active: bool = True


class PanelUserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str
    password: str = Field(min_length=6, max_length=120)
    phone: str | None = None
    is_admin: bool = False
    is_employee: bool = True
    active: bool = True


class PanelUserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    email: str | None = None
    password: str | None = Field(default=None, min_length=6, max_length=120)
    phone: str | None = None
    is_admin: bool | None = None
    is_employee: bool | None = None
    active: bool | None = None


class EmployeeOut(BaseModel):
    id: int
    name: str
    email: str
    phone: str | None = None
    active: bool = True


class AdminSessionOut(BaseModel):
    id: int
    deviceLabel: str
    userAgent: str | None = None
    ipAddress: str | None = None
    createdAt: datetime | None = None
    lastSeenAt: datetime | None = None
    expiresAt: datetime | None = None
    revokedAt: datetime | None = None
    current: bool = False


class SiteSettingsOut(BaseModel):
    heroImageUrl: str | None = None
    heroImagePositionX: int = 60
    heroImagePositionY: int = 50
    updatedAt: datetime | None = None


class SiteSettingsUpdate(BaseModel):
    heroImageUrl: str | None = None
    heroImagePositionX: int | None = None
    heroImagePositionY: int | None = None


# ============================================
# CLIENTES
# ============================================

class ClientCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=10, max_length=30)
    phone_verified: bool = False
    email: str
    email_verified: bool = False
    birth_date: str | None = None
    cpf: str | None = None
    street: str | None = None
    notes: str | None = None


class ClientUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str | None = None
    birth_date: str | None = None
    cpf: str | None = None
    street: str | None = None
    notes: str | None = None


class ClientPhoneVerifiedUpdate(BaseModel):
    phone_verified: bool


class ClientPhoneChangeRequest(BaseModel):
    pending_phone: str = Field(min_length=10, max_length=30)


class ClientOut(BaseModel):
    id: int
    name: str
    phone: str
    phone_verified: bool
    pending_phone: str | None = None
    phone_change_requested_at: str | None = None
    email: str
    email_verified: bool
    birth_date: str | None = None
    cpf: str | None = None
    street: str | None = None
    notes: str | None = None
    created_at: str | None = None
    total_bookings: int = 0
    completed_bookings: int = 0
    cancelled_bookings: int = 0
    no_show_bookings: int = 0
    total_spent: Decimal = Decimal('0.00')
    last_booking_date: str | None = None


# ============================================
# SERVIÇOS
# ============================================

class ServiceCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    description: str
    duration: int = Field(ge=15, le=480)
    price: Decimal = Field(ge=0, decimal_places=2)
    active: bool = True
    employee_ids: list[int] = Field(default_factory=list)


class ServiceOut(ServiceCreate):
    id: int
    employees: list[EmployeeOut] = Field(default_factory=list)



# ============================================
# AGENDAMENTOS
# ============================================


# ============================================
# OTP CLIENTE
# ============================================

class OtpSendRequest(BaseModel):
    email: str


class OtpVerifyRequest(BaseModel):
    email: str
    code: str


class OtpSendResponse(BaseModel):
    devCode: str | None = None


class OtpVerifyResponse(BaseModel):
    clientId: int | None = None
    clientExists: bool
    email: str
    name: str | None = None
    phone: str | None = None


# ============================================
# NOTIFICAÇÕES ADMIN
# ============================================

class AdminNotificationOut(BaseModel):
    id: int
    type: str
    title: str
    message: str
    booking_id: int | None = None
    read: bool
    created_at: datetime | None = None
    read_at: datetime | None = None


class AdminNotificationReadUpdate(BaseModel):
    read: bool = True


# ============================================
# PORTFÓLIO / DEPOIMENTOS / UPLOADS
# ============================================

class PortfolioCreate(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    description: str | None = None
    images: list[str] = Field(default_factory=list)
    category: str = Field(min_length=2, max_length=80)
    featured: bool = False
    active: bool = True


class PortfolioOut(PortfolioCreate):
    id: int


class TestimonialCreate(BaseModel):
    clientName: str = Field(min_length=2, max_length=120)
    clientPhoto: str | None = None
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=2)
    active: bool = True


class ClientTestimonialCreate(BaseModel):
    client_id: int
    booking_id: int
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=2, max_length=1200)


class TestimonialOut(TestimonialCreate):
    id: int
    bookingId: int | None = None
    clientId: int | None = None
    serviceName: str | None = None
    createdAt: str | None = None


class UploadOut(BaseModel):
    id: int
    url: str
    filename: str
    contentType: str
