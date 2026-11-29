import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone

from .models import EmailVerificationOTP, User

OTP_EXPIRY = timedelta(minutes=10)
OTP_RESEND_COOLDOWN = timedelta(seconds=60)


class EmailDeliveryError(Exception):
    pass


class VerificationCooldownError(Exception):
    def __init__(self, retry_after):
        self.retry_after = retry_after


def send_verification_code(user: User, enforce_cooldown: bool = True):
    now = timezone.now()
    with transaction.atomic():
        record, _ = EmailVerificationOTP.objects.select_for_update().get_or_create(
            user=user
        )
        if (
            enforce_cooldown
            and record.last_sent_at
            and record.last_sent_at > now - OTP_RESEND_COOLDOWN
        ):
            retry_after = int(
                (record.last_sent_at + OTP_RESEND_COOLDOWN - now).total_seconds()
            )
            raise VerificationCooldownError(max(retry_after, 1))

        code = f"{secrets.randbelow(1_000_000):06d}"
        sent_count = send_mail(
            subject="Verify your MedVerify email",
            message=(
                f"Your MedVerify verification code is {code}.\n\n"
                "This code expires in 10 minutes. If you did not create this "
                "account, you can ignore this email."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        if sent_count != 1:
            raise EmailDeliveryError("The verification email was not accepted for delivery.")

        record.code_hash = make_password(code)
        record.expires_at = now + OTP_EXPIRY
        record.last_sent_at = now
        record.attempts = 0
        record.save(
            update_fields=["code_hash", "expires_at", "last_sent_at", "attempts"]
        )
