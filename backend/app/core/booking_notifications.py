import smtplib
from datetime import datetime
from decimal import Decimal, InvalidOperation
from email.message import EmailMessage
from html import escape

from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.models import AdminNotification, Booking, Client, Service
from app.realtime import publish_realtime_event


def create_admin_notification_for_new_booking(
    db: Session,
    booking: Booking,
    client: Client,
    service: Service,
) -> None:
    notification = AdminNotification(
        notification_type='new_booking',
        title='Novo agendamento',
        message=(
            f'{client.name} agendou {service.name} para '
            f'{format_date_br(booking.date)} das {booking.time} às {booking.end_time}.'
        ),
        booking_id=booking.id,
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
            'bookingId': booking.id,
        },
    )


def format_date_br(date_value: str) -> str:
    try:
        return datetime.strptime(date_value, '%Y-%m-%d').strftime('%d/%m/%Y')
    except ValueError:
        return date_value


def format_currency_br(value) -> str:
    try:
        amount = Decimal(str(value or 0))
    except (InvalidOperation, ValueError, TypeError):
        amount = Decimal('0.00')

    formatted = f'{amount:,.2f}'
    formatted = formatted.replace(',', 'X').replace('.', ',').replace('X', '.')

    return f'R$ {formatted}'


def build_new_booking_admin_plain_text(client: Client, service: Service, booking: Booking) -> str:
    return f'''Novo agendamento recebido - JuMakeup

Cliente: {client.name}
Telefone: {client.phone}
E-mail: {client.email}

Serviço: {service.name}
Data: {format_date_br(booking.date)}
Horário: {booking.time} às {booking.end_time}
Valor: {format_currency_br(booking.payment_amount)}

Observações:
{booking.notes or 'Sem observações.'}

Acesse o painel administrativo para visualizar e acompanhar esse atendimento.
'''


def build_new_booking_admin_html(client: Client, service: Service, booking: Booking) -> str:
    safe_client_name = escape(client.name)
    safe_client_phone = escape(client.phone)
    safe_client_email = escape(client.email or '')
    safe_service_name = escape(service.name)
    safe_date = escape(format_date_br(booking.date))
    safe_time = escape(f'{booking.time} às {booking.end_time}')
    safe_amount = escape(format_currency_br(booking.payment_amount))
    safe_notes = escape(booking.notes or 'Sem observações.')

    return f"""
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Novo agendamento - JuMakeup</title>
      </head>

      <body style="margin:0; padding:0; background-color:#F9F1F5; font-family:Arial, sans-serif;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F9F1F5; padding:34px 12px;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background:#ffffff; border-radius:26px; overflow:hidden; box-shadow:0 18px 44px rgba(45,26,26,0.13); border:1px solid #E8D5C4;">
                <tr>
                  <td style="background:#1A0D12; padding:32px 28px; text-align:center;">
                    <div style="font-family:Georgia, serif; font-size:34px; font-style:italic; color:#ffffff; letter-spacing:1px;">
                      JuMakeup
                    </div>
                    <div style="font-size:10px; letter-spacing:4px; color:#C9A84C; text-transform:uppercase; margin-top:6px;">
                      Studio de Beleza
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:30px 30px 10px 30px; text-align:center;">
                    <div style="display:inline-block; padding:8px 14px; background:#F0FDF4; border:1px solid #BBF7D0; border-radius:999px; color:#15803D; font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:1px;">
                      Novo agendamento
                    </div>
                    <h1 style="margin:18px 0 0 0; font-size:24px; color:#2D1A1A; font-weight:700;">
                      Um novo horário foi marcado
                    </h1>
                    <p style="margin:12px 0 0 0; font-size:14px; color:#6f5a5f; line-height:1.6;">
                      Confira os detalhes abaixo e acompanhe o atendimento pelo painel administrativo.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:22px 30px 10px 30px;">
                    <div style="background:#FFFDFB; border:1px solid #E8D5C4; border-radius:20px; padding:22px;">
                      <p style="margin:0 0 14px 0; font-size:12px; color:#9B4D6B; font-weight:800; text-transform:uppercase; letter-spacing:1px;">
                        Cliente
                      </p>
                      <p style="margin:0 0 8px 0; font-size:16px; color:#2D1A1A;"><strong>Nome:</strong> {safe_client_name}</p>
                      <p style="margin:0 0 8px 0; font-size:15px; color:#5C3A3A;"><strong>Telefone:</strong> {safe_client_phone}</p>
                      <p style="margin:0; font-size:15px; color:#5C3A3A;"><strong>E-mail:</strong> {safe_client_email}</p>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:12px 30px;">
                    <div style="background:#F9F1F5; border:1px solid #E8D5C4; border-radius:20px; padding:22px;">
                      <p style="margin:0 0 14px 0; font-size:12px; color:#9B4D6B; font-weight:800; text-transform:uppercase; letter-spacing:1px;">
                        Atendimento
                      </p>
                      <p style="margin:0 0 8px 0; font-size:16px; color:#2D1A1A;"><strong>Serviço:</strong> {safe_service_name}</p>
                      <p style="margin:0 0 8px 0; font-size:15px; color:#5C3A3A;"><strong>Data:</strong> {safe_date}</p>
                      <p style="margin:0 0 8px 0; font-size:15px; color:#5C3A3A;"><strong>Horário:</strong> {safe_time}</p>
                      <p style="margin:0; font-size:15px; color:#15803D;"><strong>Valor:</strong> {safe_amount}</p>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:12px 30px 30px 30px;">
                    <div style="background:#ffffff; border:1px dashed #E8D5C4; border-radius:18px; padding:18px;">
                      <p style="margin:0 0 8px 0; font-size:12px; color:#C9A84C; font-weight:800; text-transform:uppercase; letter-spacing:1px;">
                        Observações
                      </p>
                      <p style="margin:0; font-size:14px; color:#5C3A3A; line-height:1.6;">
                        {safe_notes}
                      </p>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="background:#2D1A1A; padding:18px 24px; text-align:center;">
                    <p style="margin:0; font-size:12px; color:#ffffff99;">
                      JuMakeup Studio de Beleza • Painel administrativo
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


def send_new_booking_email_to_admin(client: Client, service: Service, booking: Booking) -> None:
    if not settings.smtp_host or not settings.smtp_user or not settings.smtp_password:
        return

    admin_email = settings.admin_seed_email

    if not admin_email:
        return

    message = EmailMessage()
    message['Subject'] = 'Novo agendamento recebido - JuMakeup'
    message['From'] = settings.smtp_from or settings.smtp_user
    message['To'] = admin_email

    message.set_content(build_new_booking_admin_plain_text(client, service, booking))
    message.add_alternative(build_new_booking_admin_html(client, service, booking), subtype='html')

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as smtp:
        smtp.starttls()
        smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(message)