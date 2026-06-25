from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.models import PortfolioItem
from app.db.session import get_db
from app.routers.auth import get_current_admin
from app.schemas import PortfolioCreate, PortfolioOut

router = APIRouter(prefix='/portfolio', tags=['portfolio'])


def serialize_portfolio(item: PortfolioItem) -> PortfolioOut:
    return PortfolioOut(
        id=item.id,
        title=item.title,
        description=item.description,
        images=item.images or [],
        category=item.category,
        featured=item.featured,
        active=item.active,
    )


@router.get('', response_model=list[PortfolioOut])
def list_portfolio(db: Session = Depends(get_db)):
    items = (
        db.query(PortfolioItem)
        .filter(PortfolioItem.active.is_(True))
        .order_by(PortfolioItem.featured.desc(), PortfolioItem.created_at.desc())
        .all()
    )

    return [serialize_portfolio(item) for item in items]


@router.get('/admin', response_model=list[PortfolioOut])
def list_portfolio_admin(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    items = (
        db.query(PortfolioItem)
        .order_by(PortfolioItem.created_at.desc())
        .all()
    )

    return [serialize_portfolio(item) for item in items]


@router.post('/admin', response_model=PortfolioOut)
def create_portfolio_item(
    payload: PortfolioCreate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    item = PortfolioItem(
        title=payload.title,
        description=payload.description,
        images=payload.images,
        category=payload.category,
        featured=payload.featured,
        active=payload.active,
    )

    db.add(item)
    db.commit()
    db.refresh(item)

    return serialize_portfolio(item)


@router.put('/admin/{item_id}', response_model=PortfolioOut)
def update_portfolio_item(
    item_id: int,
    payload: PortfolioCreate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    item = db.get(PortfolioItem, item_id)

    if not item:
        raise HTTPException(status_code=404, detail='Item de portfólio não encontrado')

    item.title = payload.title
    item.description = payload.description
    item.images = payload.images
    item.category = payload.category
    item.featured = payload.featured
    item.active = payload.active

    db.commit()
    db.refresh(item)

    return serialize_portfolio(item)


@router.delete('/admin/{item_id}')
def delete_portfolio_item(
    item_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    item = db.get(PortfolioItem, item_id)

    if not item:
        raise HTTPException(status_code=404, detail='Item de portfólio não encontrado')

    db.delete(item)
    db.commit()

    return {'success': True}
