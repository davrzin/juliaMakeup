from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_password_hash
from app.db.models import User
from app.db.session import get_db
from app.routers.auth import get_current_admin, normalize_email, user_is_admin
from app.schemas import EmployeeOut, PanelUserCreate, PanelUserUpdate, UserOut

router = APIRouter(prefix='/admin/users', tags=['admin-users'])


def normalize_phone(phone: str | None) -> str | None:
    if phone is None:
        return None

    value = ''.join(filter(str.isdigit, phone))
    return value or None


def serialize_user(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        role=user.role,
        is_admin=bool(user.is_admin or user.role == 'admin'),
        is_employee=bool(user.is_employee),
        active=bool(user.active),
    )


def serialize_employee(user: User) -> EmployeeOut:
    return EmployeeOut(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        active=bool(user.active),
    )


def ensure_email_available(db: Session, email: str, current_user_id: int | None = None) -> None:
    existing = db.query(User).filter(User.email == email).first()

    if existing and existing.id != current_user_id:
        raise HTTPException(status_code=409, detail='Este e-mail já está cadastrado')


def ensure_phone_available(db: Session, phone: str | None, current_user_id: int | None = None) -> None:
    if not phone:
        return

    existing = db.query(User).filter(User.phone == phone).first()

    if existing and existing.id != current_user_id:
        raise HTTPException(status_code=409, detail='Este telefone já está cadastrado em outro usuário')


@router.get('', response_model=list[UserOut])
def list_panel_users(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    users = (
        db.query(User)
        .filter((User.is_admin.is_(True)) | (User.is_employee.is_(True)) | (User.role == 'admin'))
        .order_by(User.active.desc(), User.name.asc())
        .all()
    )

    return [serialize_user(user) for user in users]


@router.get('/employees', response_model=list[EmployeeOut])
def list_employees(
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    query = db.query(User).filter(User.is_employee.is_(True))

    if not include_inactive:
        query = query.filter(User.active.is_(True))

    employees = query.order_by(User.name.asc()).all()

    return [serialize_employee(user) for user in employees]


@router.post('', response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_panel_user(
    payload: PanelUserCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    email = normalize_email(payload.email)
    phone = normalize_phone(payload.phone)

    if not payload.is_admin and not payload.is_employee:
        raise HTTPException(status_code=400, detail='O usuário precisa ser administrador, funcionário ou os dois')

    ensure_email_available(db, email)
    ensure_phone_available(db, phone)

    user = User(
        name=payload.name.strip(),
        email=email,
        phone=phone,
        password_hash=get_password_hash(payload.password),
        role='admin' if payload.is_admin else 'employee',
        is_admin=payload.is_admin,
        is_employee=payload.is_employee,
        active=payload.active,
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return serialize_user(user)


@router.put('/{user_id}', response_model=UserOut)
def update_panel_user(
    user_id: int,
    payload: PanelUserUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    user = db.get(User, user_id)

    if not user:
        raise HTTPException(status_code=404, detail='Usuário não encontrado')

    data = payload.model_dump(exclude_unset=True)

    if 'name' in data and data['name'] is not None:
        user.name = data['name'].strip()

    if 'email' in data and data['email'] is not None:
        email = normalize_email(data['email'])
        ensure_email_available(db, email, user.id)
        user.email = email

    if 'phone' in data:
        phone = normalize_phone(data['phone'])
        ensure_phone_available(db, phone, user.id)
        user.phone = phone

    if data.get('password'):
        user.password_hash = get_password_hash(data['password'])

    if 'is_admin' in data and data['is_admin'] is not None:
        # Impede o admin atual de remover o próprio acesso sem querer.
        if user.id == current_admin.id and not data['is_admin']:
            raise HTTPException(status_code=400, detail='Você não pode remover sua própria permissão de administrador')
        user.is_admin = data['is_admin']

    if 'is_employee' in data and data['is_employee'] is not None:
        user.is_employee = data['is_employee']

    if not bool(user.is_admin) and not user.is_employee:
        raise HTTPException(status_code=400, detail='O usuário precisa ser administrador, funcionário ou os dois')

    if 'active' in data and data['active'] is not None:
        if user.id == current_admin.id and not data['active']:
            raise HTTPException(status_code=400, detail='Você não pode desligar sua própria conta')
        user.active = data['active']

    user.role = 'admin' if bool(user.is_admin) else 'employee'

    db.commit()
    db.refresh(user)

    return serialize_user(user)


@router.put('/{user_id}/deactivate', response_model=UserOut)
def deactivate_panel_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin),
):
    user = db.get(User, user_id)

    if not user:
        raise HTTPException(status_code=404, detail='Usuário não encontrado')

    if user.id == current_admin.id:
        raise HTTPException(status_code=400, detail='Você não pode desligar sua própria conta')

    user.active = False
    db.commit()
    db.refresh(user)

    return serialize_user(user)


@router.put('/{user_id}/activate', response_model=UserOut)
def activate_panel_user(
    user_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    user = db.get(User, user_id)

    if not user:
        raise HTTPException(status_code=404, detail='Usuário não encontrado')

    user.active = True
    db.commit()
    db.refresh(user)

    return serialize_user(user)
