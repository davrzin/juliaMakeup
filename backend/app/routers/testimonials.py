from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.models import AdminNotification, Booking, Client, Service, Testimonial
from app.db.session import get_db
from app.routers.auth import get_current_admin
from app.realtime import publish_realtime_event
from app.schemas import ClientTestimonialCreate, TestimonialCreate, TestimonialOut

router = APIRouter(prefix='/testimonials', tags=['testimonials'])


def serialize_testimonial(testimonial: Testimonial) -> TestimonialOut:
    return TestimonialOut(
        id=testimonial.id,
        bookingId=testimonial.booking_id,
        clientId=testimonial.client_id,
        clientName=testimonial.client_name,
        clientPhoto=testimonial.client_photo,
        serviceName=testimonial.service_name,
        rating=testimonial.rating,
        comment=testimonial.comment,
        active=testimonial.active,
        createdAt=testimonial.created_at.isoformat() if testimonial.created_at else None,
    )


def create_admin_notification_for_testimonial(
    db: Session,
    testimonial: Testimonial,
    booking: Booking,
) -> None:
    notification = AdminNotification(
        notification_type='testimonial_submitted',
        title='Novo depoimento pendente',
        message=(
            f'{testimonial.client_name} avaliou {testimonial.service_name or "um atendimento"} '
            f'com {testimonial.rating} estrela(s).'
        ),
        booking_id=booking.id,
        read=False,
    )

    db.add(notification)
    db.commit()
    db.refresh(notification)

    payload = {
        'id': notification.id,
        'type': notification.notification_type,
        'title': notification.title,
        'message': notification.message,
        'bookingId': booking.id,
        'testimonialId': testimonial.id,
    }

    publish_realtime_event('admin', 'admin_notification_created', payload)
    publish_realtime_event('admin', 'testimonial_submitted', payload)


@router.get('', response_model=list[TestimonialOut])
def list_testimonials(db: Session = Depends(get_db)):
    testimonials = (
        db.query(Testimonial)
        .filter(Testimonial.active.is_(True))
        .order_by(Testimonial.created_at.desc())
        .all()
    )

    return [serialize_testimonial(testimonial) for testimonial in testimonials]


@router.get('/admin', response_model=list[TestimonialOut])
def list_testimonials_admin(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    testimonials = (
        db.query(Testimonial)
        .order_by(Testimonial.created_at.desc())
        .all()
    )

    return [serialize_testimonial(testimonial) for testimonial in testimonials]


@router.post('/client', response_model=TestimonialOut)
def create_client_testimonial(
    payload: ClientTestimonialCreate,
    db: Session = Depends(get_db),
):
    row = (
        db.query(Booking, Client, Service)
        .join(Client, Booking.client_id == Client.id)
        .join(Service, Booking.service_id == Service.id)
        .filter(
            Booking.id == payload.booking_id,
            Booking.client_id == payload.client_id,
        )
        .first()
    )

    if not row:
        raise HTTPException(status_code=404, detail='Agendamento não encontrado')

    booking, client, service = row

    if booking.status != 'completed':
        raise HTTPException(
            status_code=400,
            detail='Só é possível avaliar um atendimento concluído',
        )

    existing = (
        db.query(Testimonial)
        .filter(Testimonial.booking_id == booking.id)
        .first()
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail='Este atendimento já possui avaliação',
        )

    testimonial = Testimonial(
        booking_id=booking.id,
        client_id=client.id,
        client_name=client.name,
        client_photo=None,
        service_name=service.name,
        rating=payload.rating,
        comment=payload.comment.strip(),
        active=False,
    )

    db.add(testimonial)
    db.commit()
    db.refresh(testimonial)

    create_admin_notification_for_testimonial(db, testimonial, booking)

    return serialize_testimonial(testimonial)


@router.post('/admin', response_model=TestimonialOut)
def create_testimonial(
    payload: TestimonialCreate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    testimonial = Testimonial(
        client_name=payload.clientName,
        client_photo=payload.clientPhoto,
        rating=payload.rating,
        comment=payload.comment,
        active=payload.active,
    )

    db.add(testimonial)
    db.commit()
    db.refresh(testimonial)

    publish_realtime_event(
        'all',
        'testimonial_updated',
        {'testimonialId': testimonial.id, 'active': testimonial.active},
    )

    return serialize_testimonial(testimonial)


@router.put('/admin/{testimonial_id}', response_model=TestimonialOut)
def update_testimonial(
    testimonial_id: int,
    payload: TestimonialCreate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    testimonial = db.get(Testimonial, testimonial_id)

    if not testimonial:
        raise HTTPException(status_code=404, detail='Depoimento não encontrado')

    testimonial.client_name = payload.clientName
    testimonial.client_photo = payload.clientPhoto
    testimonial.rating = payload.rating
    testimonial.comment = payload.comment
    testimonial.active = payload.active

    db.commit()
    db.refresh(testimonial)

    publish_realtime_event(
        'all',
        'testimonial_updated',
        {'testimonialId': testimonial.id, 'active': testimonial.active},
    )

    return serialize_testimonial(testimonial)


@router.delete('/admin/{testimonial_id}')
def delete_testimonial(
    testimonial_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    testimonial = db.get(Testimonial, testimonial_id)

    if not testimonial:
        raise HTTPException(status_code=404, detail='Depoimento não encontrado')

    testimonial_id_value = testimonial.id

    db.delete(testimonial)
    db.commit()

    publish_realtime_event(
        'all',
        'testimonial_deleted',
        {'testimonialId': testimonial_id_value},
    )

    return {'success': True}
