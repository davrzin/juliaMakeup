"""Confirmação/cancelamento de agendamento pelo cliente, via link (sem login).

O cliente recebe um link com um token único (?/confirmar/<token>) e pode:
- ver os detalhes do agendamento;
- confirmar presença;
- cancelar.

Endpoints públicos (não exigem autenticação) — a segurança vem do token,
que é aleatório e único por agendamento.
"""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.models import Booking
from app.db.session import get_db
from app.realtime import publish_realtime_event

router = APIRouter(prefix='/bookings/confirm', tags=['booking-confirmation'])

# Status que não permitem mais ação do cliente.
_CLOSED_STATUSES = {'cancelled', 'completed', 'no_show'}

_MONTHS_BR = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]


def _format_date_br(date_value: str) -> str:
    try:
        d = datetime.strptime(date_value, '%Y-%m-%d')
        return f'{d.day} de {_MONTHS_BR[d.month - 1]} de {d.year}'
    except (ValueError, IndexError):
        return date_value


def _first_name(full_name: str) -> str:
    return (full_name or '').strip().split(' ')[0] if full_name else ''


class BookingConfirmView(BaseModel):
    clientFirstName: str
    serviceName: str
    professionalName: str | None
    date: str
    dateLabel: str
    time: str
    endTime: str
    status: str
    attendanceStatus: str


class ConfirmActionResult(BaseModel):
    ok: bool
    status: str
    attendanceStatus: str
    message: str


def _get_booking_by_token(token: str, db: Session) -> Booking:
    booking = (
        db.query(Booking)
        .filter(Booking.confirmation_token == token)
        .first()
    )
    if not booking:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado.')
    return booking


def _to_view(booking: Booking) -> BookingConfirmView:
    service = booking.service
    client = booking.client
    employee = booking.employee

    return BookingConfirmView(
        clientFirstName=_first_name(client.name if client else ''),
        serviceName=service.name if service else 'Atendimento',
        professionalName=employee.name if employee else None,
        date=booking.date,
        dateLabel=_format_date_br(booking.date),
        time=booking.time,
        endTime=getattr(booking, 'end_time', None) or booking.time,
        status=booking.status,
        attendanceStatus=booking.attendance_confirmation_status,
    )


def _notify_admin(booking: Booking, event_type: str) -> None:
    """Avisa o painel em tempo real (o status também fica salvo no banco)."""
    try:
        publish_realtime_event(
            'admin',
            event_type,
            {
                'bookingId': booking.id,
                'status': booking.status,
                'attendanceStatus': booking.attendance_confirmation_status,
            },
        )
    except Exception as error:  # nunca deixar a resposta ao cliente falhar por isso
        print(f'Erro ao publicar evento realtime ({event_type}): {error}')


@router.get('/{token}', response_model=BookingConfirmView)
def get_booking_for_confirmation(token: str, db: Session = Depends(get_db)):
    booking = _get_booking_by_token(token, db)
    return _to_view(booking)


@router.post('/{token}/confirm', response_model=ConfirmActionResult)
def confirm_booking(token: str, db: Session = Depends(get_db)):
    booking = _get_booking_by_token(token, db)

    if booking.status == 'cancelled':
        raise HTTPException(status_code=400, detail='Este agendamento foi cancelado.')
    if booking.status in _CLOSED_STATUSES:
        raise HTTPException(status_code=400, detail='Este agendamento não está mais disponível para confirmação.')

    booking.attendance_confirmation_status = 'confirmed'
    booking.attendance_confirmed_at = datetime.utcnow()
    db.commit()
    db.refresh(booking)

    _notify_admin(booking, 'attendance_confirmed')

    return ConfirmActionResult(
        ok=True,
        status=booking.status,
        attendanceStatus=booking.attendance_confirmation_status,
        message='Presença confirmada! Te esperamos no horário marcado.',
    )


@router.post('/{token}/cancel', response_model=ConfirmActionResult)
def cancel_booking(token: str, db: Session = Depends(get_db)):
    booking = _get_booking_by_token(token, db)

    if booking.status == 'cancelled':
        # Já estava cancelado — responde ok para a tela ficar consistente.
        return ConfirmActionResult(
            ok=True,
            status=booking.status,
            attendanceStatus=booking.attendance_confirmation_status,
            message='Este agendamento já estava cancelado.',
        )
    if booking.status in _CLOSED_STATUSES:
        raise HTTPException(status_code=400, detail='Este agendamento não pode mais ser cancelado.')

    booking.status = 'cancelled'
    db.commit()
    db.refresh(booking)

    _notify_admin(booking, 'booking_cancelled_by_client')

    return ConfirmActionResult(
        ok=True,
        status=booking.status,
        attendanceStatus=booking.attendance_confirmation_status,
        message='Agendamento cancelado. Se mudar de ideia, entre em contato pelo WhatsApp.',
    )
