import logging
from email.message import EmailMessage

import aiosmtplib

from app.core.config import settings

logger = logging.getLogger(__name__)


async def _send_email(to: str, subject: str, body: str) -> None:
    if not settings.SMTP_HOST:
        logger.info("SMTP not configured. Email to %s: %s", to, subject)
        return

    message = EmailMessage()
    message["From"] = settings.FROM_EMAIL
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    await aiosmtplib.send(
        message,
        hostname=settings.SMTP_HOST,
        port=settings.SMTP_PORT,
        username=settings.SMTP_USER or None,
        password=settings.SMTP_PASSWORD or None,
        start_tls=True,
    )


async def send_verification_email(email: str, token: str) -> None:
    await _send_email(
        email,
        "Verify your ServerPulse account",
        f"Click the link to verify your email:\n\nhttp://localhost:5173/verify-email?token={token}",
    )


async def send_password_reset_email(email: str, token: str) -> None:
    await _send_email(
        email,
        "Reset your ServerPulse password",
        f"Click the link to reset your password:\n\nhttp://localhost:5173/reset-password?token={token}",
    )


async def send_alert_email(email: str, title: str, message: str) -> None:
    await _send_email(email, f"[ServerPulse Alert] {title}", message)
