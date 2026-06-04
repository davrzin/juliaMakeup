from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.models import Service, User
from app.db.session import get_db
from app.routers.auth import get_current_admin, get_current_employee_or_admin, user_is_admin
from app.schemas import EmployeeOut, ServiceCreate, ServiceOut

router = APIRouter(prefix='/services', tags=['services'])


def serialize_employee(user: User) -> EmployeeOut:
    return EmployeeOut(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        active=bool(user.active),
    )


def serialize_service(service: Service) -> ServiceOut:
    active_employees = [employee for employee in service.employees if employee.active and employee.is_employee]

    return ServiceOut(
        id=service.id,
        name=service.name,
        description=service.description,
        duration=service.duration,
        price=service.price,
        active=service.active,
        employee_ids=[employee.id for employee in service.employees if employee.is_employee],
        employees=[serialize_employee(employee) for employee in active_employees],
    )


def get_employee_users(db: Session, employee_ids: list[int]) -> list[User]:
    unique_ids = sorted(set(employee_ids))

    if not unique_ids:
        return []

    employees = (
        db.query(User)
        .filter(
            User.id.in_(unique_ids),
            User.active.is_(True),
            User.is_employee.is_(True),
        )
        .all()
    )

    if len(employees) != len(unique_ids):
        raise HTTPException(status_code=400, detail='Um ou mais funcionários selecionados não foram encontrados')

    return employees


@router.get('', response_model=list[ServiceOut])
def list_services(db: Session = Depends(get_db)):
    services = (
        db.query(Service)
        .filter(Service.active.is_(True))
        .order_by(Service.created_at.desc())
        .all()
    )

    return [serialize_service(service) for service in services]


@router.get('/{service_id}/employees', response_model=list[EmployeeOut])
def list_service_employees(service_id: int, db: Session = Depends(get_db)):
    service = db.get(Service, service_id)

    if not service or not service.active:
        raise HTTPException(status_code=404, detail='Serviço não encontrado')

    employees = [employee for employee in service.employees if employee.active and employee.is_employee]

    return [serialize_employee(employee) for employee in sorted(employees, key=lambda item: item.name)]


@router.get('/admin', response_model=list[ServiceOut])
def list_services_admin(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_employee_or_admin),
):
    query = db.query(Service)

    if not user_is_admin(current_user):
        query = query.join(Service.employees).filter(User.id == current_user.id)

    services = query.order_by(Service.created_at.desc()).all()

    return [serialize_service(service) for service in services]


@router.post('/admin', response_model=ServiceOut)
def create_service(
    payload: ServiceCreate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    data = payload.model_dump(exclude={'employee_ids'})
    service = Service(**data)
    service.employees = get_employee_users(db, payload.employee_ids)

    db.add(service)
    db.commit()
    db.refresh(service)

    return serialize_service(service)


@router.put('/admin/{service_id}', response_model=ServiceOut)
def update_service(
    service_id: int,
    payload: ServiceCreate,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    service = db.get(Service, service_id)

    if not service:
        raise HTTPException(status_code=404, detail='Serviço não encontrado')

    data = payload.model_dump(exclude={'employee_ids'})

    for key, value in data.items():
        setattr(service, key, value)

    service.employees = get_employee_users(db, payload.employee_ids)

    db.commit()
    db.refresh(service)

    return serialize_service(service)


@router.delete('/admin/{service_id}')
def delete_service(
    service_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    service = db.get(Service, service_id)

    if not service:
        raise HTTPException(status_code=404, detail='Serviço não encontrado')

    db.delete(service)
    db.commit()

    return {'success': True}
