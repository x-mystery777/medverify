# Create your tests here.
import re
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class AuthenticationTests(APITestCase):
    def test_register_and_me(self):
        response = self.client.post(
            reverse("auth-register"),
            {
                "email": "patient@example.com",
                "password": "StrongPass123!",
                "phone_number": "08012345678",
                "role": "PATIENT",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(mail.outbox), 1)
        user = get_user_model().objects.get(email="patient@example.com")
        self.assertFalse(user.is_active)
        self.assertFalse(user.email_verified)
        code = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)

        verification = self.client.post(
            reverse("auth-verify-email"),
            {"email": "patient@example.com", "code": code},
            format="json",
        )
        self.assertEqual(verification.status_code, 200)

        login = self.client.post(
            reverse("auth-login"),
            {"email": "patient@example.com", "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)

        me = self.client.get(
            reverse("auth-me"),
            HTTP_AUTHORIZATION=f"Bearer {login.data['access']}",
        )
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["email"], "patient@example.com")

    def test_unverified_account_cannot_log_in(self):
        self.client.post(
            reverse("auth-register"),
            {
                "email": "pending@example.com",
                "password": "StrongPass123!",
            },
            format="json",
        )
        response = self.client.post(
            reverse("auth-login"),
            {"email": "pending@example.com", "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        detail = response.data["detail"]
        self.assertIn(
            "Verify your email",
            " ".join(str(item) for item in detail)
            if isinstance(detail, list)
            else str(detail),
        )

    def test_invalid_verification_code_increments_attempt_count(self):
        self.client.post(
            reverse("auth-register"),
            {
                "email": "wrong-code@example.com",
                "password": "StrongPass123!",
            },
            format="json",
        )
        actual_code = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        incorrect_code = "000000" if actual_code != "000000" else "000001"
        response = self.client.post(
            reverse("auth-verify-email"),
            {"email": "wrong-code@example.com", "code": incorrect_code},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        user = get_user_model().objects.get(email="wrong-code@example.com")
        self.assertEqual(user.email_verification_otp.attempts, 1)
        self.assertFalse(user.email_verified)

    def test_expired_code_cannot_verify_account(self):
        self.client.post(
            reverse("auth-register"),
            {
                "email": "expired@example.com",
                "password": "StrongPass123!",
            },
            format="json",
        )
        user = get_user_model().objects.get(email="expired@example.com")
        otp = user.email_verification_otp
        code = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        otp.expires_at = timezone.now() - timedelta(seconds=1)
        otp.save(update_fields=["expires_at"])

        response = self.client.post(
            reverse("auth-verify-email"),
            {"email": "expired@example.com", "code": code},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        user.refresh_from_db()
        self.assertFalse(user.email_verified)

    def test_resend_is_throttled(self):
        self.client.post(
            reverse("auth-register"),
            {
                "email": "resend@example.com",
                "password": "StrongPass123!",
            },
            format="json",
        )
        response = self.client.post(
            reverse("auth-resend-verification"),
            {"email": "resend@example.com"},
            format="json",
        )
        self.assertEqual(response.status_code, 429)
        self.assertEqual(len(mail.outbox), 1)

    def test_registration_allows_127_loopback_frontend_origin(self):
        response = self.client.options(
            reverse("auth-register"),
            HTTP_ORIGIN="http://127.0.0.1:5173",
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS="content-type",
        )
        self.assertEqual(
            response.headers.get("Access-Control-Allow-Origin"),
            "http://127.0.0.1:5173",
        )

    def test_pharmacy_registration_can_continue_to_onboarding(self):
        registration = self.client.post(
            reverse("auth-register"),
            {
                "email": "pharmacy@example.com",
                "password": "StrongPass123!",
                "role": "PHARMACY",
            },
            format="json",
        )
        self.assertEqual(registration.status_code, 201)
        code = re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)
        verification = self.client.post(
            reverse("auth-verify-email"),
            {"email": "pharmacy@example.com", "code": code},
            format="json",
        )
        self.assertEqual(verification.status_code, 200)
        login = self.client.post(
            reverse("auth-login"),
            {"email": "pharmacy@example.com", "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(login.status_code, 200)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['access']}"
        )
        onboarding = self.client.post(
            reverse("pharmacy-onboarding"),
            {
                "name": "Test Pharmacy",
                "pcn_license_no": "PCN-REG-001",
                "address": "1 Test Street",
                "city": "Lagos",
                "state": "Lagos",
                "latitude": 6.5244,
                "longitude": 3.3792,
            },
            format="json",
        )
        self.assertEqual(onboarding.status_code, 201, onboarding.data)
