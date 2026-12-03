"""Tiny SMTP helper used for password-reset e-mails (works with Gmail app passwords, Brevo, Mailtrap...)."""
import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, parseaddr

from app.config import settings

log = logging.getLogger("travelmate.mail")


def send_email(to: str, subject: str, text: str, html: str | None = None) -> bool:
    """Returns True when the message was handed to the SMTP server."""
    if not settings.smtp_configured:
        return False
    sender = settings.smtp_from or settings.smtp_user
    name, addr = parseaddr(sender)
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((name or "TravelMate AI", addr or settings.smtp_user))
    msg["To"] = to
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
    try:
        ctx = ssl.create_default_context()
        if settings.smtp_use_ssl or settings.smtp_port == 465:
            with smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, context=ctx, timeout=20) as s:
                if settings.smtp_user:
                    s.login(settings.smtp_user, settings.smtp_password)
                s.send_message(msg)
        else:
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as s:
                s.ehlo()
                s.starttls(context=ctx)
                s.ehlo()
                if settings.smtp_user:
                    s.login(settings.smtp_user, settings.smtp_password)
                s.send_message(msg)
        return True
    except Exception as e:  # noqa: BLE001
        log.error("Could not send e-mail to %s: %s", to, type(e).__name__)
        return False


def reset_email(name: str, link: str, minutes: int) -> tuple[str, str, str]:
    subject = "Reset your TravelMate AI password"
    text = (f"Hi {name},\n\nWe received a request to reset your TravelMate AI password.\n"
            f"Open this link within {minutes} minutes to choose a new one:\n\n{link}\n\n"
            "If you didn't ask for this, you can safely ignore this e-mail.\n")
    html = f"""<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#131b2e">
  <h2 style="color:#1e1b4b;margin:0 0 8px">Reset your password</h2>
  <p>Hi {name},</p>
  <p>We received a request to reset your <b>TravelMate AI</b> password. This link works for {minutes} minutes.</p>
  <p style="margin:24px 0"><a href="{link}" style="background:#f97316;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:12px;display:inline-block">Choose a new password</a></p>
  <p style="font-size:12px;color:#64748b">Button not working? Paste this link in your browser:<br>{link}</p>
  <p style="font-size:12px;color:#64748b">If you didn't ask for this, ignore this e-mail - your password stays the same.</p>
</div>"""
    return subject, text, html
