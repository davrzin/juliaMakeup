from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.models import AdminNotification
from app.db.session import get_db
from app.routers.auth import get_current_admin
from app.schemas import AdminNotificationOut, AdminNotificationReadUpdate

router = APIRouter(prefix='/admin/notifications', tags=['admin-notifications'])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def serialize_notification(notification: AdminNotification) -> AdminNotificationOut:
    return AdminNotificationOut(
        id=notification.id,
        type=notification.notification_type,
        title=notification.title,
        message=notification.message,
        booking_id=notification.booking_id,
        read=notification.read,
        created_at=notification.created_at,
        read_at=notification.read_at,
    )


@router.get('', response_model=list[AdminNotificationOut])
def list_admin_notifications(
    include_read: bool = Query(default=False),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    query = db.query(AdminNotification)

    if not include_read:
        query = query.filter(AdminNotification.read.is_(False))

    notifications = (
        query
        .order_by(AdminNotification.created_at.desc(), AdminNotification.id.desc())
        .limit(limit)
        .all()
    )

    return [serialize_notification(item) for item in notifications]


@router.get('/unread-count')
def get_unread_notifications_count(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    count = (
        db.query(AdminNotification)
        .filter(AdminNotification.read.is_(False))
        .count()
    )

    return {'count': count}


@router.put('/{notification_id}/read', response_model=AdminNotificationOut)
def update_notification_read_status(
    notification_id: int,
    payload: AdminNotificationReadUpdate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    notification = db.get(AdminNotification, notification_id)

    if not notification:
        raise HTTPException(status_code=404, detail='Notificação não encontrada')

    notification.read = payload.read
    notification.read_at = utc_now() if payload.read else None

    db.commit()
    db.refresh(notification)

    return serialize_notification(notification)


@router.put('/mark-all-read')
def mark_all_notifications_as_read(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    now = utc_now()

    updated_count = (
        db.query(AdminNotification)
        .filter(AdminNotification.read.is_(False))
        .update({
            AdminNotification.read: True,
            AdminNotification.read_at: now,
        })
    )

    db.commit()

    return {'success': True, 'updated': updated_count}
