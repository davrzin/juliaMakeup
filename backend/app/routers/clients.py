from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.models import AdminNotification, Booking, Client
from app.db.session import get_db
from app.realtime import publish_realtime_event
from app.routers.auth import get_current_admin, get_current_employee_or_admin
from app.schemas import (
    ClientCreate,
    ClientOut,
    ClientPhoneChangeRequest,
    ClientPhoneVerifiedUpdate,
    ClientUpdate,
)

router = APIRouter(prefix='/clients', tags=['clients'])


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def normalize_phone(phone: str) -> str:
    return ''.join(filter(str.isdigit, phone or ''))


def validate_phone(phone: str) -> str:
    normalized_phone = normalize_phone(phone)

    if len(normalized_phone) < 10:
        raise HTTPException(status_code=400, detail='Informe um telefone válido')

    if len(normalized_phone) > 30:
        raise HTTPException(status_code=400, detail='Telefone muito longo')

    return normalized_phone


def get_final_amount(booking: Booking) -> int:
    discount_amount = booking.discount_amount or 0
    return max(booking.payment_amount - discount_amount, 0)


def serialize_client(client: Client, db: Session) -> ClientOut:
    client_bookings = (
        db.query(Booking)
        .filter(Booking.client_id == client.id)
        .order_by(Booking.date.desc(), Booking.time.desc())
        .all()
    )

    total_spent = sum(
        get_final_amount(booking)
        for booking in client_bookings
        if booking.status == 'completed' and booking.payment_status == 'paid'
    )

    last_booking = client_bookings[0] if client_bookings else None

    return ClientOut(
        id=client.id,
        name=client.name,
        phone=client.phone,
        phone_verified=client.phone_verified,
        pending_phone=client.pending_phone,
        phone_change_requested_at=(
            client.phone_change_requested_at.isoformat()
            if client.phone_change_requested_at
            else None
        ),
        email=client.email,
        email_verified=client.email_verified,
        birth_date=client.birth_date,
        cpf=client.cpf,
        street=client.street,
        notes=client.notes,
        created_at=client.created_at.isoformat() if client.created_at else None,
        total_bookings=len(client_bookings),
        completed_bookings=sum(1 for booking in client_bookings if booking.status == 'completed'),
        cancelled_bookings=sum(1 for booking in client_bookings if booking.status == 'cancelled'),
        no_show_bookings=sum(1 for booking in client_bookings if booking.status == 'no_show'),
        total_spent=total_spent,
        last_booking_date=last_booking.date if last_booking else None,
    )


def ensure_phone_available(
    db: Session,
    phone: str,
    current_client_id: int | None = None,
) -> None:
    existing_phone_client = db.query(Client).filter(Client.phone == phone).first()

    if existing_phone_client and existing_phone_client.id != current_client_id:
        raise HTTPException(
            status_code=409,
            detail='Este telefone já está cadastrado em outro cliente',
        )

    existing_pending_client = db.query(Client).filter(Client.pending_phone == phone).first()

    if existing_pending_client and existing_pending_client.id != current_client_id:
        raise HTTPException(
            status_code=409,
            detail='Este telefone já está em análise para outro cliente',
        )


def create_phone_change_notification(db: Session, client: Client) -> None:
    notification = AdminNotification(
        notification_type='client_phone_change_requested',
        title='Solicitação de alteração de telefone',
        message=(
            f'{client.name} solicitou alterar o telefone de '
            f'{client.phone} para {client.pending_phone}.'
        ),
        booking_id=None,
        read=False,
    )

    db.add(notification)
    db.commit()
    db.refresh(notification)

    publish_realtime_event(
        'admin',
        'admin_notification_created',
        {
            'id': notification.id,
            'type': notification.notification_type,
            'title': notification.title,
            'message': notification.message,
        },
    )

    publish_realtime_event(
        'admin',
        'client_phone_change_requested',
        {
            'clientId': client.id,
            'clientName': client.name,
            'currentPhone': client.phone,
            'pendingPhone': client.pending_phone,
        },
    )


@router.get('', response_model=list[ClientOut])
def list_clients(
    db: Session = Depends(get_db),
    _user=Depends(get_current_employee_or_admin),
):
    clients = db.query(Client).order_by(Client.created_at.desc()).all()
    return [serialize_client(client, db) for client in clients]


@router.get('/{client_id}', response_model=ClientOut)
def get_client(client_id: int, db: Session = Depends(get_db)):
    client = db.get(Client, client_id)

    if not client:
        raise HTTPException(status_code=404, detail='Cliente não encontrado')

    return serialize_client(client, db)


@router.post('', response_model=ClientOut)
def create_client(payload: ClientCreate, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    phone = validate_phone(payload.phone)

    existing_email_client = db.query(Client).filter(Client.email == email).first()

    if existing_email_client:
        ensure_phone_available(db, phone, existing_email_client.id)

        existing_email_client.name = payload.name
        existing_email_client.phone = phone
        existing_email_client.email_verified = payload.email_verified or existing_email_client.email_verified
        existing_email_client.phone_verified = payload.phone_verified or existing_email_client.phone_verified
        existing_email_client.pending_phone = None
        existing_email_client.phone_change_requested_at = None
        existing_email_client.birth_date = payload.birth_date
        existing_email_client.cpf = payload.cpf
        existing_email_client.street = payload.street
        existing_email_client.notes = payload.notes

        db.commit()
        db.refresh(existing_email_client)

        return serialize_client(existing_email_client, db)

    ensure_phone_available(db, phone)

    client = Client(
        name=payload.name,
        phone=phone,
        phone_verified=payload.phone_verified,
        email=email,
        email_verified=payload.email_verified,
        birth_date=payload.birth_date,
        cpf=payload.cpf,
        street=payload.street,
        notes=payload.notes,
    )

    db.add(client)
    db.commit()
    db.refresh(client)

    return serialize_client(client, db)


@router.put('/{client_id}', response_model=ClientOut)
def update_client(client_id: int, payload: ClientUpdate, db: Session = Depends(get_db)):
    client = db.get(Client, client_id)

    if not client:
        raise HTTPException(status_code=404, detail='Cliente não encontrado')

    client.name = payload.name
    client.birth_date = payload.birth_date
    client.cpf = payload.cpf
    client.street = payload.street
    client.notes = payload.notes

    if payload.email:
        client.email = payload.email.strip().lower()

    db.commit()
    db.refresh(client)

    return serialize_client(client, db)


@router.post('/{client_id}/phone-change-request', response_model=ClientOut)
def request_client_phone_change(
    client_id: int,
    payload: ClientPhoneChangeRequest,
    db: Session = Depends(get_db),
):
    client = db.get(Client, client_id)

    if not client:
        raise HTTPException(status_code=404, detail='Cliente não encontrado')

    new_phone = validate_phone(payload.pending_phone)

    if new_phone == client.phone:
        raise HTTPException(
            status_code=400,
            detail='O novo telefone é igual ao telefone atual',
        )

    ensure_phone_available(db, new_phone, client.id)

    client.pending_phone = new_phone
    client.phone_change_requested_at = now_utc()

    db.commit()
    db.refresh(client)

    create_phone_change_notification(db, client)

    publish_realtime_event(
        'public',
        'client_updated',
        {'clientId': client.id},
    )

    return serialize_client(client, db)


@router.put('/{client_id}/phone-change/approve', response_model=ClientOut)
def approve_client_phone_change(
    client_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    client = db.get(Client, client_id)

    if not client:
        raise HTTPException(status_code=404, detail='Cliente não encontrado')

    if not client.pending_phone:
        raise HTTPException(
            status_code=400,
            detail='Este cliente não possui solicitação de alteração de telefone',
        )

    ensure_phone_available(db, client.pending_phone, client.id)

    client.phone = client.pending_phone
    client.pending_phone = None
    client.phone_change_requested_at = None
    client.phone_verified = False

    db.commit()
    db.refresh(client)

    publish_realtime_event(
        'all',
        'client_updated',
        {'clientId': client.id, 'phoneChanged': True},
    )

    return serialize_client(client, db)


@router.put('/{client_id}/phone-change/reject', response_model=ClientOut)
def reject_client_phone_change(
    client_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    client = db.get(Client, client_id)

    if not client:
        raise HTTPException(status_code=404, detail='Cliente não encontrado')

    if not client.pending_phone:
        raise HTTPException(
            status_code=400,
            detail='Este cliente não possui solicitação de alteração de telefone',
        )

    client.pending_phone = None
    client.phone_change_requested_at = None

    db.commit()
    db.refresh(client)

    publish_realtime_event(
        'all',
        'client_updated',
        {'clientId': client.id, 'phoneChangeRejected': True},
    )

    return serialize_client(client, db)


@router.put('/{client_id}/phone-verified', response_model=ClientOut)
def update_client_phone_verified(
    client_id: int,
    payload: ClientPhoneVerifiedUpdate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    client = db.get(Client, client_id)

    if not client:
        raise HTTPException(status_code=404, detail='Cliente não encontrado')

    client.phone_verified = payload.phone_verified

    db.commit()
    db.refresh(client)

    publish_realtime_event(
        'all',
        'client_updated',
        {'clientId': client.id, 'phoneVerified': client.phone_verified},
    )

    return serialize_client(client, db)
