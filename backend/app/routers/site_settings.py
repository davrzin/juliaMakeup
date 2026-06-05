from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.models import SiteSettings, User
from app.db.session import get_db
from app.routers.auth import get_current_admin
from app.schemas import SiteSettingsOut, SiteSettingsUpdate

router = APIRouter(prefix='/site-settings', tags=['site-settings'])


def clamp_position(value: int | None, default: int) -> int:
    if value is None:
        return default

    return max(0, min(100, int(value)))


def position_or_default(value: int | None, default: int) -> int:
    # Não usar `or default` aqui, porque 0 é um valor válido.
    # Ex.: 0 or 60 retornaria 60 e faria o controle voltar sozinho.
    return default if value is None else clamp_position(value, default)


def get_or_create_site_settings(db: Session) -> SiteSettings:
    settings = db.get(SiteSettings, 1)

    if settings:
        return settings

    settings = SiteSettings(
        id=1,
        hero_image_url=None,
        hero_image_position_x=60,
        hero_image_position_y=50,
    )
    db.add(settings)
    db.commit()
    db.refresh(settings)

    return settings


def serialize_site_settings(settings: SiteSettings) -> SiteSettingsOut:
    return SiteSettingsOut(
        heroImageUrl=settings.hero_image_url,
        heroImagePositionX=position_or_default(settings.hero_image_position_x, 60),
        heroImagePositionY=position_or_default(settings.hero_image_position_y, 50),
        updatedAt=settings.updated_at,
    )


@router.get('/public', response_model=SiteSettingsOut)
def get_public_site_settings(db: Session = Depends(get_db)):
    settings = get_or_create_site_settings(db)

    return serialize_site_settings(settings)


@router.get('/admin', response_model=SiteSettingsOut)
def get_admin_site_settings(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    settings = get_or_create_site_settings(db)

    return serialize_site_settings(settings)


@router.put('/admin', response_model=SiteSettingsOut)
def update_admin_site_settings(
    payload: SiteSettingsUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    settings = get_or_create_site_settings(db)
    settings.hero_image_url = payload.heroImageUrl.strip() if payload.heroImageUrl else None
    settings.hero_image_position_x = clamp_position(
        payload.heroImagePositionX,
        position_or_default(settings.hero_image_position_x, 60),
    )
    settings.hero_image_position_y = clamp_position(
        payload.heroImagePositionY,
        position_or_default(settings.hero_image_position_y, 50),
    )

    db.commit()
    db.refresh(settings)

    return serialize_site_settings(settings)
