import asyncio
import hashlib
import hmac
import secrets
import smtplib
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import formataddr
from html import escape

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.core.config import settings
from app.realtime import set_realtime_loop
from app.db.models import Booking, Client, Service
from app.db.session import SessionLocal, get_db
from app.routers.auth import router as auth_router
from app.routers.bookings import router as bookings_router
from app.routers.clients import router as clients_router
from app.routers.dashboard import router as dashboard_router
from app.routers.schedule import router as schedule_router
from app.routers.admin_notifications import router as admin_notifications_router
from app.routers.portfolio import router as portfolio_router
from app.routers.services import router as services_router
from app.routers.site_settings import router as site_settings_router
from app.routers.testimonials import router as testimonials_router
from app.routers.uploads import router as uploads_router
from app.routers.users import router as users_router
from app.routers.ws import router as ws_router
from app.routers.booking_confirmation import router as booking_confirmation_router
from app.schemas import (
    OtpSendRequest,
    OtpSendResponse,
    OtpVerifyRequest,
    OtpVerifyResponse,
)

OTP_EXPIRATION_MINUTES = 10
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_ATTEMPTS = 5

APP_DISPLAY_NAME = 'JuMakeup'
APP_SUBTITLE = 'Studio de Beleza'

BOOKING_REMINDER_TASK: asyncio.Task | None = None


@dataclass
class OtpEntry:
    code_hash: str
    expires_at: datetime
    created_at: datetime
    attempts: int = 0


OTP_STORE: dict[str, OtpEntry] = {}

app = FastAPI(title=settings.app_name)

# CORS
# - Produção: as origens vêm de CORS_ALLOW_ORIGINS no .env (separadas por vírgula),
#   ex.: CORS_ALLOW_ORIGINS=https://jumakeup.com.br,https://www.jumakeup.com.br
# - Desenvolvimento: libera localhost / rede local nas portas do Vite (5173) e 3000.
cors_kwargs: dict = {
    'allow_credentials': True,
    'allow_methods': ['*'],
    'allow_headers': ['*'],
}

if settings.cors_origins_list:
    cors_kwargs['allow_origins'] = settings.cors_origins_list

if not settings.is_production:
    cors_kwargs['allow_origin_regex'] = (
        r"http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+):(5173|3000)"
    )

app.add_middleware(CORSMiddleware, **cors_kwargs)

app.include_router(auth_router, prefix=settings.api_v1_prefix)
app.include_router(services_router, prefix=settings.api_v1_prefix)
app.include_router(bookings_router, prefix=settings.api_v1_prefix)
app.include_router(clients_router, prefix=settings.api_v1_prefix)
app.include_router(dashboard_router, prefix=settings.api_v1_prefix)
app.include_router(schedule_router, prefix=settings.api_v1_prefix)
app.include_router(admin_notifications_router, prefix=settings.api_v1_prefix)
app.include_router(portfolio_router, prefix=settings.api_v1_prefix)
app.include_router(testimonials_router, prefix=settings.api_v1_prefix)
app.include_router(uploads_router, prefix=settings.api_v1_prefix)
app.include_router(users_router, prefix=settings.api_v1_prefix)
app.include_router(site_settings_router, prefix=settings.api_v1_prefix)
app.include_router(ws_router, prefix=settings.api_v1_prefix)
app.include_router(booking_confirmation_router, prefix=settings.api_v1_prefix)


@app.get('/health')
def health():
    return {'status': 'ok'}


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def normalize_email(email: str) -> str:
    return email.strip().lower()


def is_valid_email(email: str) -> bool:
    if not email:
        return False

    if len(email) > 255:
        return False

    if ' ' in email:
        return False

    if '@' not in email:
        return False

    local_part, _, domain = email.partition('@')

    if not local_part or not domain:
        return False

    if '.' not in domain:
        return False

    return True


def generate_otp_code() -> str:
    return f'{secrets.randbelow(1_000_000):06d}'


def hash_otp(email: str, code: str) -> str:
    raw_value = f'{email}:{code}:{settings.secret_key}'
    return hashlib.sha256(raw_value.encode('utf-8')).hexdigest()


def verify_otp_hash(email: str, code: str, expected_hash: str) -> bool:
    current_hash = hash_otp(email, code)
    return hmac.compare_digest(current_hash, expected_hash)


def can_send_email() -> bool:
    return bool(
        settings.smtp_host
        and settings.smtp_user
        and settings.smtp_password
        and settings.smtp_from
    )


def cleanup_expired_otps() -> None:
    now = utc_now()

    expired_keys = [
        email
        for email, entry in OTP_STORE.items()
        if entry.expires_at <= now
    ]

    for email in expired_keys:
        OTP_STORE.pop(email, None)


def get_cooldown_remaining_seconds(email: str) -> int:
    entry = OTP_STORE.get(email)

    if not entry:
        return 0

    elapsed = utc_now() - entry.created_at
    remaining = OTP_RESEND_COOLDOWN_SECONDS - int(elapsed.total_seconds())

    return max(remaining, 0)


def get_email_sender() -> str:
    if settings.smtp_from:
        return settings.smtp_from

    return formataddr((APP_DISPLAY_NAME, settings.smtp_user))


def send_email_message(email: str, subject: str, plain_text: str, html: str) -> None:
    if not can_send_email():
        return

    message = EmailMessage()
    message['Subject'] = subject
    message['From'] = get_email_sender()
    message['To'] = email

    message.set_content(plain_text)
    message.add_alternative(html, subtype='html')

    if settings.smtp_port == 465:
        with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            smtp.login(settings.smtp_user, settings.smtp_password)
            smtp.send_message(message)
        return

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
        smtp.starttls()
        smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(message)


def build_otp_plain_text(code: str) -> str:
    return f'''Olá!

Seu código de verificação é: {code}

Esse código é válido por {OTP_EXPIRATION_MINUTES} minutos.

Digite esse código no site para continuar seu agendamento.

Se você não solicitou este código, pode ignorar este e-mail.

{APP_DISPLAY_NAME} - {APP_SUBTITLE}
'''


def build_otp_html(email: str, code: str) -> str:
    safe_email = escape(email)

    return f"""
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Código de verificação - {APP_DISPLAY_NAME}</title>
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
                      Código de verificação
                    </h1>

                    <p style="margin:14px 0 0 0; font-size:15px; color:#6f5a5f; line-height:1.6;">
                      Use o código abaixo para acessar sua área de agendamento.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:28px 30px;">
                    <div style="background:#F9F1F5; border:1px solid #E8D5C4; border-radius:18px; padding:26px; text-align:center;">
                      <p style="margin:0 0 12px 0; font-size:13px; color:#9B4D6B; font-weight:700; text-transform:uppercase; letter-spacing:1px;">
                        Seu código
                      </p>

                      <div style="font-size:40px; letter-spacing:8px; color:#2D1A1A; font-weight:800;">
                        {code}
                      </div>

                      <p style="margin:14px 0 0 0; font-size:12px; color:#7a6a6e;">
                        Válido por {OTP_EXPIRATION_MINUTES} minutos.
                      </p>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:0 30px 30px 30px; text-align:center;">
                    <p style="margin:0; font-size:14px; color:#7a6a6e; line-height:1.6;">
                      Este código foi solicitado para o e-mail <strong style="color:#2D1A1A;">{safe_email}</strong>.
                    </p>

                    <p style="margin:16px 0 0 0; font-size:12px; color:#a08f94; line-height:1.5;">
                      Se você não solicitou este código, pode ignorar este e-mail com segurança.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="background:#2D1A1A; padding:18px 24px; text-align:center;">
                    <p style="margin:0; font-size:12px; color:#ffffff99;">
                      {APP_DISPLAY_NAME} {APP_SUBTITLE} • Agendamento online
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


def send_email_code(email: str, code: str) -> None:
    send_email_message(
        email=email,
        subject=f'Seu código de acesso - {APP_DISPLAY_NAME}',
        plain_text=build_otp_plain_text(code),
        html=build_otp_html(email, code),
    )


def format_date_br(date_value: str) -> str:
    try:
        return datetime.strptime(date_value, '%Y-%m-%d').strftime('%d/%m/%Y')
    except ValueError:
        return date_value


def build_confirmation_url(booking: Booking) -> str:
    # URL pública do site + token do agendamento. Em produção, defina
    # FRONTEND_BASE_URL no .env (ex.: https://www.jumakeup.com.br).
    base = (settings.frontend_base_url or 'http://localhost:5173').rstrip('/')
    return f'{base}/confirmar/{booking.confirmation_token}'


def build_booking_reminder_plain_text(
    client: Client,
    booking: Booking,
    service: Service,
) -> str:
    confirm_url = build_confirmation_url(booking)
    return f'''Olá, {client.name}!

Passando para lembrar que seu horário na {APP_DISPLAY_NAME} está marcado para hoje.

Serviço: {service.name}
Data: {format_date_br(booking.date)}
Horário: {booking.time} às {getattr(booking, 'end_time', None) or booking.time}

Confirme sua presença ou cancele pelo link abaixo:
{confirm_url}

{APP_DISPLAY_NAME} - {APP_SUBTITLE}
'''


def build_booking_reminder_html(
    client: Client,
    booking: Booking,
    service: Service,
) -> str:
    safe_client_name = escape(client.name)
    safe_service_name = escape(service.name)
    confirm_url = build_confirmation_url(booking)

    return f"""
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Lembrete de agendamento - {APP_DISPLAY_NAME}</title>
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
                      Lembrete de agendamento
                    </h1>

                    <p style="margin:14px 0 0 0; font-size:15px; color:#6f5a5f; line-height:1.6;">
                      Olá, <strong style="color:#2D1A1A;">{safe_client_name}</strong>! Seu atendimento está chegando.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:28px 30px;">
                    <div style="background:#F9F1F5; border:1px solid #E8D5C4; border-radius:18px; padding:24px;">
                      <p style="margin:0 0 10px 0; font-size:13px; color:#9B4D6B; font-weight:700; text-transform:uppercase; letter-spacing:1px;">
                        Detalhes do atendimento
                      </p>

                      <p style="margin:0 0 8px 0; font-size:15px; color:#2D1A1A;">
                        <strong>Serviço:</strong> {safe_service_name}
                      </p>

                      <p style="margin:0 0 8px 0; font-size:15px; color:#2D1A1A;">
                        <strong>Data:</strong> {format_date_br(booking.date)}
                      </p>

                      <p style="margin:0; font-size:15px; color:#2D1A1A;">
                        <strong>Horário:</strong> {booking.time} às {getattr(booking, 'end_time', None) or booking.time}
                      </p>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:0 30px 6px 30px; text-align:center;">
                    <a href="{confirm_url}" style="display:inline-block; background:#9B4D6B; color:#ffffff; text-decoration:none; font-size:15px; font-weight:600; padding:14px 34px; border-radius:999px;">
                      Confirmar ou cancelar
                    </a>
                    <p style="margin:12px 0 0 0; font-size:12px; color:#9a8a8e; line-height:1.5;">
                      Toque no botão para confirmar sua presença ou cancelar o atendimento.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:0 30px 30px 30px; text-align:center;">
                    <p style="margin:0; font-size:14px; color:#7a6a6e; line-height:1.6;">
                      Caso tenha algum imprevisto, entre em contato pelo WhatsApp.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="background:#2D1A1A; padding:18px 24px; text-align:center;">
                    <p style="margin:0; font-size:12px; color:#ffffff99;">
                      {APP_DISPLAY_NAME} {APP_SUBTITLE} • Agendamento online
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


def send_booking_reminder_email(client: Client, booking: Booking, service: Service) -> None:
    send_email_message(
        email=client.email,
        subject=f'Lembrete do seu agendamento - {APP_DISPLAY_NAME}',
        plain_text=build_booking_reminder_plain_text(client, booking, service),
        html=build_booking_reminder_html(client, booking, service),
    )


def booking_start_datetime_from_booking(booking: Booking) -> datetime:
    return datetime.strptime(f'{booking.date} {booking.time}', '%Y-%m-%d %H:%M')


def should_send_booking_reminder(booking: Booking) -> bool:
    now = datetime.now()
    booking_start = booking_start_datetime_from_booking(booking)
    minutes_until_booking = (booking_start - now).total_seconds() / 60

    return 0 <= minutes_until_booking <= settings.booking_reminder_lookahead_minutes


def process_booking_reminders() -> None:
    if not settings.booking_reminder_enabled:
        return

    if not can_send_email():
        return

    db = SessionLocal()

    try:
        now = datetime.now()
        today = now.date().isoformat()
        tomorrow = (now + timedelta(days=1)).date().isoformat()

        rows = (
            db.query(Booking, Client, Service)
            .join(Client, Booking.client_id == Client.id)
            .join(Service, Booking.service_id == Service.id)
            .filter(
                Booking.status == 'pending',
                Booking.reminder_email_sent_at.is_(None),
                Booking.date >= today,
                Booking.date <= tomorrow,
            )
            .all()
        )

        for booking, client, service in rows:
            if not client.email:
                continue

            if not should_send_booking_reminder(booking):
                continue

            try:
                send_booking_reminder_email(client, booking, service)
                booking.reminder_email_sent_at = utc_now()
                db.commit()

                print(f'Lembrete enviado para {client.email} - agendamento #{booking.id}')
            except Exception as error:
                db.rollback()
                print(f'Erro ao enviar lembrete do agendamento #{booking.id}: {error}')

    finally:
        db.close()


async def booking_reminder_loop() -> None:
    while True:
        try:
            await asyncio.to_thread(process_booking_reminders)
        except Exception as error:
            print(f'Erro no loop de lembretes: {error}')

        await asyncio.sleep(settings.booking_reminder_check_interval_seconds)


@app.on_event('startup')
async def start_booking_reminder_task():
    global BOOKING_REMINDER_TASK

    set_realtime_loop(asyncio.get_running_loop())

    if settings.booking_reminder_enabled:
        BOOKING_REMINDER_TASK = asyncio.create_task(booking_reminder_loop())


@app.on_event('shutdown')
async def stop_booking_reminder_task():
    global BOOKING_REMINDER_TASK

    if BOOKING_REMINDER_TASK:
        BOOKING_REMINDER_TASK.cancel()
        BOOKING_REMINDER_TASK = None


@app.post(f'{settings.api_v1_prefix}/otp/send', response_model=OtpSendResponse)
def send_otp(payload: OtpSendRequest):
    cleanup_expired_otps()

    email = normalize_email(payload.email)

    if not is_valid_email(email):
        raise HTTPException(status_code=400, detail='E-mail inválido')

    cooldown_remaining = get_cooldown_remaining_seconds(email)

    if cooldown_remaining > 0:
        raise HTTPException(
            status_code=429,
            detail=f'Aguarde {cooldown_remaining} segundos para solicitar um novo código',
        )

    code = generate_otp_code()

    OTP_STORE[email] = OtpEntry(
        code_hash=hash_otp(email, code),
        expires_at=utc_now() + timedelta(minutes=OTP_EXPIRATION_MINUTES),
        created_at=utc_now(),
        attempts=0,
    )

    try:
        send_email_code(email, code)
    except Exception:
        OTP_STORE.pop(email, None)
        raise HTTPException(
            status_code=500,
            detail='Erro ao enviar código por e-mail. Verifique as configurações SMTP.',
        )

    if can_send_email():
        return OtpSendResponse(devCode=None)

    return OtpSendResponse(devCode=code)


@app.post(f'{settings.api_v1_prefix}/otp/verify', response_model=OtpVerifyResponse)
def verify_otp(payload: OtpVerifyRequest, db: Session = Depends(get_db)):
    cleanup_expired_otps()

    email = normalize_email(payload.email)
    code = payload.code.strip()

    if not is_valid_email(email):
        raise HTTPException(status_code=400, detail='E-mail inválido')

    if len(code) != 6 or not code.isdigit():
        raise HTTPException(status_code=400, detail='Código inválido')

    otp_entry = OTP_STORE.get(email)

    if not otp_entry:
        raise HTTPException(status_code=400, detail='Código expirado ou não solicitado')

    if otp_entry.expires_at <= utc_now():
        OTP_STORE.pop(email, None)
        raise HTTPException(status_code=400, detail='Código expirado')

    if otp_entry.attempts >= OTP_MAX_ATTEMPTS:
        OTP_STORE.pop(email, None)
        raise HTTPException(
            status_code=400,
            detail='Muitas tentativas inválidas. Solicite um novo código.',
        )

    if not verify_otp_hash(email, code, otp_entry.code_hash):
        otp_entry.attempts += 1

        remaining_attempts = OTP_MAX_ATTEMPTS - otp_entry.attempts

        if remaining_attempts <= 0:
            OTP_STORE.pop(email, None)
            raise HTTPException(
                status_code=400,
                detail='Muitas tentativas inválidas. Solicite um novo código.',
            )

        raise HTTPException(
            status_code=400,
            detail=f'Código inválido. Tentativas restantes: {remaining_attempts}',
        )

    OTP_STORE.pop(email, None)

    client = db.query(Client).filter(Client.email == email).first()

    if not client:
        return OtpVerifyResponse(
            clientId=None,
            clientExists=False,
            email=email,
            name=None,
            phone=None,
        )

    client.email_verified = True

    db.commit()
    db.refresh(client)

    return OtpVerifyResponse(
        clientId=client.id,
        clientExists=True,
        email=client.email,
        name=client.name,
        phone=client.phone,
    )