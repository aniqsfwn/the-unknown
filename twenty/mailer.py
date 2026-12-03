import logging
import smtplib
from datetime import datetime
from email.message import EmailMessage

from twenty import settings

log = logging.getLogger("mailer")

RESET_OFF = "Password reset is off. Add an email in Settings."


class MailOff(Exception):
    pass


def reset_available() -> bool:
    return settings.mail_ready() or settings.mail_outbox()


def message(to: str, subject: str, body: str, sender: str | None = None) -> EmailMessage:
    mail = EmailMessage()
    mail["From"] = sender or settings.setting("MAIL_FROM", "") or f"{settings.GAME_NAME} <no-reply@localhost>"
    mail["To"] = to
    mail["Subject"] = subject
    mail.set_content(body, cte="7bit" if body.isascii() else "quoted-printable")
    return mail


def deliver(mail: EmailMessage, host: str, port: int, user: str, password: str) -> None:
    if port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=20) as server:
            if user:
                server.login(user, password)
            server.send_message(mail)
        return
    with smtplib.SMTP(host, port, timeout=20) as server:
        server.starttls()
        if user:
            server.login(user, password)
        server.send_message(mail)


def send(to: str, subject: str, body: str) -> None:
    mail = message(to, subject, body)
    host = settings.setting("SMTP_HOST", "")
    if host:
        deliver(mail, host, int(settings.setting("SMTP_PORT", "587")), settings.setting("SMTP_USER", ""),
                settings.setting("SMTP_PASSWORD", ""))
        return
    if not settings.mail_outbox():
        raise MailOff(RESET_OFF)
    folder = settings.data_path("outbox")
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / f"{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}.eml"
    path.write_bytes(bytes(mail))
    log.warning("MAIL_OUTBOX is on: the email was saved in %s instead of being sent", path)


def send_test(address: str, host: str, port: int, password: str) -> None:
    mail = message(address, f"{settings.GAME_NAME}: test email",
                   f"This is a test from {settings.GAME_NAME}. If you can read it, password reset emails will work.\n",
                   sender=f"{settings.GAME_NAME} <{address}>")
    deliver(mail, host, port, address, password)


def send_reset(to: str, username: str, token: str, minutes: int) -> None:
    link = f"{settings.app_url()}/reset-password?token={token}"
    send(to, f"Reset your {settings.GAME_NAME} password", (
        f"Hello {username},\n\n"
        f"Someone asked to reset the password for your {settings.GAME_NAME} account. "
        f"Open this link within {minutes} minutes to choose a new one:\n\n{link}\n\n"
        "If you did not ask for this, ignore this email. Your password stays the same.\n"))
