import hmac
import logging
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import formataddr
from html import escape
from secrets import randbelow

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, decode_token, verify_password
from app.db.models import AdminLoginOtp, AdminSession, User
from app.db.session import get_db
from app.schemas import AdminLoginVerifyRequest, AdminSessionOut, LoginRequest, TokenResponse, UserOut

router = APIRouter(prefix='/auth', tags=['auth'])
logger = logging.getLogger(__name__)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl='/api/auth/login')


def normalize_email(email: str) -> str:
    return email.strip().lower()


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def normalize_datetime(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value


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


def create_numeric_code(length: int) -> str:
    min_length = max(length, 4)
    max_number = 10 ** min_length

    return str(randbelow(max_number)).zfill(min_length)


def hash_otp_code(code: str) -> str:
    return hmac.new(
        settings.secret_key.encode('utf-8'),
        code.encode('utf-8'),
        'sha256',
    ).hexdigest()


def is_same_hash(raw_code: str, stored_hash: str) -> bool:
    return hmac.compare_digest(hash_otp_code(raw_code), stored_hash)


def user_is_admin(user: User | None) -> bool:
    return bool(user and user.active and (user.is_admin or user.role == 'admin'))


def user_is_employee(user: User | None) -> bool:
    return bool(user and user.active and user.is_employee)


def user_has_panel_access(user: User | None) -> bool:
    return bool(user and user.active and (user_is_admin(user) or user_is_employee(user)))


def ensure_panel_user_is_allowed(user: User | None) -> User:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Credenciais inválidas',
        )

    if not user.active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='Usuário inativo',
        )

    if not user_has_panel_access(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='Acesso permitido apenas para usuários do painel',
        )

    return user


def ensure_admin_user_is_allowed(user: User | None) -> User:
    user = ensure_panel_user_is_allowed(user)

    if not user_is_admin(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='Acesso permitido apenas para administradores',
        )

    return user


def find_admin_user(email: str, password: str, db: Session) -> User:
    user = db.query(User).filter(User.email == email).first()

    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Credenciais inválidas',
        )

    return ensure_panel_user_is_allowed(user)


def find_admin_user_by_email(email: str, db: Session) -> User:
    user = db.query(User).filter(User.email == email).first()

    return ensure_panel_user_is_allowed(user)


def hash_admin_token(token: str) -> str:
    return hmac.new(
        settings.secret_key.encode('utf-8'),
        token.encode('utf-8'),
        'sha256',
    ).hexdigest()


def get_client_ip(request: Request) -> str | None:
    forwarded_for = request.headers.get('x-forwarded-for')

    if forwarded_for:
        return forwarded_for.split(',')[0].strip()

    return request.client.host if request.client else None


def build_device_label(user_agent: str | None) -> str:
    if not user_agent:
        return 'Dispositivo desconhecido'

    normalized = user_agent.lower()

    if 'edg/' in normalized:
        browser = 'Microsoft Edge'
    elif 'chrome/' in normalized and 'chromium' not in normalized:
        browser = 'Google Chrome'
    elif 'firefox/' in normalized:
        browser = 'Mozilla Firefox'
    elif 'safari/' in normalized and 'chrome/' not in normalized:
        browser = 'Safari'
    else:
        browser = 'Navegador'

    if 'android' in normalized:
        device = 'Android'
    elif 'iphone' in normalized or 'ipad' in normalized:
        device = 'iOS'
    elif 'windows' in normalized:
        device = 'Windows'
    elif 'mac os' in normalized or 'macintosh' in normalized:
        device = 'macOS'
    elif 'linux' in normalized:
        device = 'Linux'
    else:
        device = 'Dispositivo'

    return f'{browser} em {device}'


def create_admin_session_and_token(user: User, request: Request, db: Session) -> str:
    expires_at = now_utc() + timedelta(minutes=settings.admin_session_expire_minutes)
    user_agent = request.headers.get('user-agent')

    admin_session = AdminSession(
        admin_id=user.id,
        token_hash='pending',
        user_agent=user_agent,
        ip_address=get_client_ip(request),
        device_label=build_device_label(user_agent),
        last_seen_at=now_utc(),
        expires_at=expires_at,
        revoked_at=None,
    )

    db.add(admin_session)
    db.flush()

    token = create_access_token(
        str(user.id),
        expires_minutes=settings.access_token_expire_minutes,
        extra_payload={'sid': admin_session.id},
    )

    admin_session.token_hash = hash_admin_token(token)
    db.commit()
    db.refresh(admin_session)

    return token


def validate_admin_session_from_payload(
    token: str,
    payload: dict,
    user: User,
    db: Session,
) -> None:
    session_id = payload.get('sid')

    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Sessão inválida ou expirada',
        )

    try:
        session_id_int = int(session_id)
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Sessão inválida ou expirada',
        )

    admin_session = db.get(AdminSession, session_id_int)

    if (
        not admin_session
        or admin_session.admin_id != user.id
        or admin_session.token_hash != hash_admin_token(token)
        or admin_session.revoked_at is not None
        or normalize_datetime(admin_session.expires_at) <= now_utc()
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Sessão inválida ou expirada',
        )

    admin_session.last_seen_at = now_utc()
    db.commit()


def serialize_admin_session(
    admin_session: AdminSession,
    current_session_id: int | None = None,
) -> AdminSessionOut:
    return AdminSessionOut(
        id=admin_session.id,
        deviceLabel=admin_session.device_label or 'Dispositivo desconhecido',
        userAgent=admin_session.user_agent,
        ipAddress=admin_session.ip_address,
        createdAt=admin_session.created_at,
        lastSeenAt=admin_session.last_seen_at,
        expiresAt=admin_session.expires_at,
        revokedAt=admin_session.revoked_at,
        current=admin_session.id == current_session_id,
    )


APP_DISPLAY_NAME = 'JuMakeup'
APP_SUBTITLE = 'Studio de Beleza'


def get_admin_email_sender() -> str:
    if settings.smtp_from:
        return settings.smtp_from

    return formataddr((APP_DISPLAY_NAME, settings.smtp_user))


def build_admin_otp_plain_text(code: str) -> str:
    return f"""Olá!

Seu código de acesso ao painel administrativo da {APP_DISPLAY_NAME} é: {code}

Esse código é válido por {settings.admin_login_otp_expire_minutes} minutos.

Se você não tentou acessar o painel, ignore este e-mail.

{APP_DISPLAY_NAME} - {APP_SUBTITLE}
"""


def build_admin_otp_html(email: str, code: str) -> str:
    safe_email = escape(email)

    return f"""
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Código de acesso - {APP_DISPLAY_NAME}</title>
      </head>

      <body style="margin:0; padding:0; background-color:#f7f2f4; font-family:Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f7f2f4; padding:32px 12px;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px; background:#ffffff; border-radius:22px; overflow:hidden; box-shadow:0 12px 34px rgba(45,26,26,0.10);">

                <tr>
                  <td style="padding:34px 28px 18px 28px; text-align:center;">
                    <div style="font-family:Georgia, serif; font-size:32px; font-style:italic; color:#2D1A1A; letter-spacing:1px;">
                      {APP_DISPLAY_NAME}
                    </div>

                    <div style="font-size:10px; letter-spacing:4px; color:#C9A84C; text-transform:uppercase; margin-top:5px;">
                      {APP_SUBTITLE}
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:8px 30px 0 30px; text-align:center;">
                    <h1 style="margin:0; font-size:24px; color:#2D1A1A; font-weight:600;">
                      Código de acesso administrativo
                    </h1>

                    <p style="margin:14px 0 0 0; font-size:15px; color:#6f5a5f; line-height:1.6;">
                      Use o código abaixo para acessar o painel administrativo da JuMakeup.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:28px 30px;">
                    <div style="background:#F9F1F5; border:1px solid #E8D5C4; border-radius:18px; padding:26px; text-align:center;">
                      <p style="margin:0 0 12px 0; font-size:13px; color:#9B4D6B; font-weight:700; text-transform:uppercase; letter-spacing:1px;">
                        Código do painel
                      </p>

                      <div style="font-size:40px; letter-spacing:8px; color:#2D1A1A; font-weight:800;">
                        {code}
                      </div>

                      <p style="margin:14px 0 0 0; font-size:12px; color:#7a6a6e;">
                        Válido por {settings.admin_login_otp_expire_minutes} minutos.
                      </p>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:0 30px 30px 30px; text-align:center;">
                    <p style="margin:0; font-size:14px; color:#7a6a6e; line-height:1.6;">
                      Este acesso foi solicitado para o e-mail <strong style="color:#2D1A1A;">{safe_email}</strong>.
                    </p>

                    <p style="margin:16px 0 0 0; font-size:12px; color:#a08f94; line-height:1.5;">
                      Se você não tentou acessar o painel administrativo, ignore este e-mail e mantenha sua senha em segurança.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="background:#2D1A1A; padding:18px 24px; text-align:center;">
                    <p style="margin:0; font-size:12px; color:#ffffff99;">
                      {APP_DISPLAY_NAME} {APP_SUBTITLE} • Painel administrativo
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
    """


def send_admin_otp_email(email: str, code: str) -> None:
    if not settings.smtp_host or not settings.smtp_user or not settings.smtp_password:
        if settings.admin_login_otp_return_dev_code:
            return

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail='SMTP não configurado para envio do código.',
        )

    message = EmailMessage()
    message['Subject'] = 'Código de acesso - JuMakeup'
    message['From'] = get_admin_email_sender()
    message['To'] = email

    message.set_content(build_admin_otp_plain_text(code))
    message.add_alternative(build_admin_otp_html(email, code), subtype='html')

    if settings.smtp_port == 465:
        with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
        return

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
        smtp.starttls()
        smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(message)


def can_send_admin_otp_email() -> bool:
    return bool(settings.smtp_host and settings.smtp_user and settings.smtp_password)


def send_admin_otp_email_background(email: str, code: str) -> None:
    try:
        send_admin_otp_email(email, code)
    except Exception:
        logger.exception('Falha ao enviar OTP administrativo para %s', email)


def get_last_unused_admin_otp(user_id: int, db: Session) -> AdminLoginOtp | None:
    return (
        db.query(AdminLoginOtp)
        .filter(
            AdminLoginOtp.admin_id == user_id,
            AdminLoginOtp.used.is_(False),
        )
        .order_by(AdminLoginOtp.id.desc())
        .first()
    )


def disable_previous_admin_otps(user_id: int, db: Session) -> None:
    (
        db.query(AdminLoginOtp)
        .filter(
            AdminLoginOtp.admin_id == user_id,
            AdminLoginOtp.used.is_(False),
        )
        .update({AdminLoginOtp.used: True})
    )


def check_otp_cooldown(user: User, db: Session) -> None:
    last_otp = get_last_unused_admin_otp(user.id, db)

    if not last_otp or not last_otp.last_sent_at:
        return

    last_sent_at = normalize_datetime(last_otp.last_sent_at)
    seconds_since_last_send = (now_utc() - last_sent_at).total_seconds()

    if seconds_since_last_send < settings.admin_login_otp_cooldown_seconds:
        remaining = int(settings.admin_login_otp_cooldown_seconds - seconds_since_last_send)

        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f'Aguarde {remaining} segundo(s) para solicitar outro código.',
        )


def create_admin_login_otp(user: User, db: Session) -> tuple[AdminLoginOtp, str]:
    check_otp_cooldown(user, db)
    disable_previous_admin_otps(user.id, db)

    code = create_numeric_code(settings.admin_login_otp_code_length)

    otp = AdminLoginOtp(
        admin_id=user.id,
        code_hash=hash_otp_code(code),
        expires_at=now_utc() + timedelta(minutes=settings.admin_login_otp_expire_minutes),
        attempts=0,
        max_attempts=settings.admin_login_otp_max_attempts,
        used=False,
        last_sent_at=now_utc(),
    )

    db.add(otp)
    db.commit()
    db.refresh(otp)

    return otp, code


def validate_admin_login_otp(user: User, code: str, db: Session) -> None:
    otp = get_last_unused_admin_otp(user.id, db)

    if not otp:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Código inválido ou expirado.',
        )

    expires_at = normalize_datetime(otp.expires_at)

    if now_utc() > expires_at:
        otp.used = True
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Código inválido ou expirado.',
        )

    if otp.attempts >= otp.max_attempts:
        otp.used = True
        db.commit()

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Código inválido ou expirado.',
        )

    if not is_same_hash(code.strip(), otp.code_hash):
        otp.attempts += 1

        if otp.attempts >= otp.max_attempts:
            otp.used = True

        db.commit()

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Código inválido ou expirado.',
        )

    otp.used = True
    db.commit()


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    try:
        payload = decode_token(token)
        user_id = int(payload['sub'])
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail='Token inválido ou expirado',
        )

    user = db.get(User, user_id)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Usuário não encontrado',
        )

    if not user.active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='Usuário inativo',
        )

    if user_has_panel_access(user):
        validate_admin_session_from_payload(token, payload, user, db)

    return user


def get_current_panel_user(current_user: User = Depends(get_current_user)) -> User:
    if not user_has_panel_access(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='Acesso permitido apenas para usuários do painel',
        )

    return current_user


def get_current_admin(current_user: User = Depends(get_current_user)) -> User:
    if not user_is_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='Acesso permitido apenas para administradores',
        )

    return current_user


def get_current_employee_or_admin(current_user: User = Depends(get_current_user)) -> User:
    if not (user_is_admin(current_user) or user_is_employee(current_user)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail='Acesso permitido apenas para usuários do painel',
        )

    return current_user


@router.post('/login')
def login(
    payload: LoginRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    email = normalize_email(payload.email)
    user = find_admin_user(email, payload.password, db)

    if not settings.admin_login_otp_enabled:
        token = create_admin_session_and_token(user, request, db)
        return TokenResponse(access_token=token)

    if not can_send_admin_otp_email() and not settings.admin_login_otp_return_dev_code:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail='SMTP não configurado para envio do código.',
        )

    _, code = create_admin_login_otp(user, db)
    background_tasks.add_task(send_admin_otp_email_background, user.email, code)

    return {
        'requiresOtp': True,
        'email': user.email,
        'expiresInSeconds': settings.admin_login_otp_expire_minutes * 60,
        'message': 'Código solicitado. Ele deve chegar no e-mail em instantes.',
        'devCode': code if settings.admin_login_otp_return_dev_code else None,
    }


@router.post('/login/verify', response_model=TokenResponse)
def verify_login_otp(payload: AdminLoginVerifyRequest, request: Request, db: Session = Depends(get_db)):
    email = normalize_email(payload.email)

    if payload.password:
        user = find_admin_user(email, payload.password, db)
    else:
        user = find_admin_user_by_email(email, db)

    validate_admin_login_otp(user, payload.code, db)

    token = create_admin_session_and_token(user, request, db)

    return TokenResponse(access_token=token)


@router.get('/me', response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)

@router.post('/logout')
def logout(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    try:
        payload = decode_token(token)
        session_id = payload.get('sid')
    except Exception:
        return {'success': True}

    if session_id:
        try:
            session_id_int = int(session_id)
        except (TypeError, ValueError):
            return {'success': True}

        admin_session = db.get(AdminSession, session_id_int)

        if admin_session and admin_session.revoked_at is None:
            admin_session.revoked_at = now_utc()
            db.commit()

    return {'success': True}


@router.get('/admin/sessions', response_model=list[AdminSessionOut])
def list_admin_sessions(
    token: str = Depends(oauth2_scheme),
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    try:
        payload = decode_token(token)
        current_session_id = int(payload['sid']) if payload.get('sid') else None
    except Exception:
        current_session_id = None

    sessions = (
        db.query(AdminSession)
        .filter(AdminSession.admin_id == current_admin.id)
        .order_by(AdminSession.last_seen_at.desc())
        .all()
    )

    return [serialize_admin_session(item, current_session_id) for item in sessions]


@router.delete('/admin/sessions/{session_id}')
def revoke_admin_session(
    session_id: int,
    current_admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    admin_session = db.get(AdminSession, session_id)

    if not admin_session or admin_session.admin_id != current_admin.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail='Sessão não encontrada',
        )

    if admin_session.revoked_at is None:
        admin_session.revoked_at = now_utc()
        db.commit()

    return {'success': True}
