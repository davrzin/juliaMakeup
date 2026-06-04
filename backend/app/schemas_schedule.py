from datetime import datetime

from pydantic import BaseModel, Field


class AgendaSettingsUpdate(BaseModel):
    agenda_open: bool | None = None
    closed_message: str | None = None
    maintenance_mode: bool | None = None
    maintenance_message: str | None = None
    slot_interval_minutes: int | None = Field(default=None, ge=5, le=180)


class AgendaSettingsOut(BaseModel):
    id: int
    agenda_open: bool
    closed_message: str
    maintenance_mode: bool
    maintenance_message: str
    slot_interval_minutes: int
    created_at: datetime | None = None
    updated_at: datetime | None = None


class WorkingHourUpdate(BaseModel):
    weekday: int = Field(ge=0, le=6)
    active: bool
    start_time: str | None = None
    end_time: str | None = None


class WorkingHourBulkUpdate(BaseModel):
    items: list[WorkingHourUpdate]


class WorkingHourOut(BaseModel):
    id: int
    employee_id: int | None = None
    weekday: int
    active: bool
    start_time: str | None = None
    end_time: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ScheduleBlockCreate(BaseModel):
    employee_id: int | None = None
    date: str
    start_time: str | None = None
    end_time: str | None = None
    all_day: bool = False
    reason: str | None = None
    active: bool = True


class ScheduleBlockUpdate(BaseModel):
    employee_id: int | None = None
    date: str | None = None
    start_time: str | None = None
    end_time: str | None = None
    all_day: bool | None = None
    reason: str | None = None
    active: bool | None = None


class ScheduleBlockOut(BaseModel):
    id: int
    employee_id: int | None = None
    date: str
    start_time: str | None = None
    end_time: str | None = None
    all_day: bool
    reason: str | None = None
    active: bool
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ScheduleDaySlotOut(BaseModel):
    time: str
    end_time: str
    status: str
    available: bool
    booking_id: int | None = None
    client_name: str | None = None
    service_name: str | None = None


class ScheduleDaySummaryOut(BaseModel):
    date: str
    employee_id: int | None = None
    employee_name: str | None = None
    slots: list[ScheduleDaySlotOut]


class ScheduleConfigOut(BaseModel):
    settings: AgendaSettingsOut
    working_hours: list[WorkingHourOut]
    blocks: list[ScheduleBlockOut]


class PublicScheduleStatusOut(BaseModel):
    agenda_open: bool
    maintenance_mode: bool
    message: str | None = None