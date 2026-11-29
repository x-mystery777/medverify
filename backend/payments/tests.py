from django.test import TestCase

# Create your tests here.
import hashlib
import hmac
import json
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.test import override_settings
from rest_framework.test import APITestCase

from pharmacies.models import Pharmacy
from .models import SubscriptionPayment


class PaystackWebhookTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        owner = User.objects.create_user(
            email="owner@example.com",
            username="owner",
            password="StrongPass123!",
            role=User.Role.PHARMACY,
        )
        self.pharmacy = Pharmacy.objects.create(
            owner=owner,
            name="Webhook Pharmacy",
            pcn_license_no="PCN-WEBHOOK",
            address="Test",
            city="Lagos",
            state="Lagos",
            latitude="6.4541",
            longitude="3.3947",
        )
        self.payment = SubscriptionPayment.objects.create(
            pharmacy=self.pharmacy,
            reference="MV-WEBHOOK-TEST",
            amount=Decimal("10000.00"),
            currency="NGN",
        )

    def post_signed_event(self, payload):
        body = json.dumps(payload).encode("utf-8")
        signature = hmac.new(
            settings.PAYSTACK_SECRET_KEY.encode("utf-8"),
            body,
            hashlib.sha512,
        ).hexdigest()
        return self.client.post(
            reverse("paystack-webhook"),
            data=body,
            content_type="application/json",
            HTTP_X_PAYSTACK_SIGNATURE=signature,
        )

    def test_valid_signed_webhook_activates_subscription(self):
        payload = {
            "event": "charge.success",
            "data": {
                "reference": self.payment.reference,
                "amount": 1000000,
                "currency": "NGN",
                "metadata": {"pharmacy_id": self.pharmacy.id},
                "customer": {"customer_code": "CUS_TEST"},
            },
        }
        response = self.post_signed_event(payload)
        self.assertEqual(response.status_code, 200)
        self.payment.refresh_from_db()
        self.pharmacy.refresh_from_db()
        self.assertEqual(self.payment.status, SubscriptionPayment.PaymentStatus.SUCCESS)
        self.assertTrue(self.pharmacy.subscription_active)

    def test_invoice_update_activates_and_extends_only_once(self):
        self.pharmacy.paystack_customer_code = "CUS_TEST"
        self.pharmacy.save(update_fields=["paystack_customer_code"])
        payload = {
            "event": "invoice.update",
            "data": {
                "status": "success",
                "subscription": {"subscription_code": "SUB_TEST"},
                "customer": {"customer_code": "CUS_TEST"},
                "transaction": {
                    "reference": "MV-RECURRING-TEST",
                    "status": "success",
                    "amount": 1000000,
                    "currency": "NGN",
                },
            },
        }

        first_response = self.post_signed_event(payload)
        self.assertEqual(first_response.status_code, 200)
        self.pharmacy.refresh_from_db()
        first_expiry = self.pharmacy.subscription_expires_at
        self.assertTrue(self.pharmacy.subscription_active)
        self.assertEqual(self.pharmacy.paystack_subscription_code, "SUB_TEST")

        second_response = self.post_signed_event(payload)
        self.assertEqual(second_response.status_code, 200)
        self.pharmacy.refresh_from_db()
        self.assertEqual(self.pharmacy.subscription_expires_at, first_expiry)
        self.assertEqual(
            SubscriptionPayment.objects.filter(reference="MV-RECURRING-TEST").count(),
            1,
        )

    def test_invoice_update_rejects_amount_mismatch(self):
        self.pharmacy.paystack_customer_code = "CUS_TEST"
        self.pharmacy.save(update_fields=["paystack_customer_code"])
        payload = {
            "event": "invoice.update",
            "data": {
                "status": "success",
                "customer": {"customer_code": "CUS_TEST"},
                "transaction": {
                    "reference": "MV-RECURRING-WRONG-AMOUNT",
                    "status": "success",
                    "amount": 500,
                    "currency": "NGN",
                },
            },
        }

        response = self.post_signed_event(payload)

        self.assertEqual(response.status_code, 200)
        self.pharmacy.refresh_from_db()
        self.assertFalse(self.pharmacy.subscription_active)
        self.assertFalse(
            SubscriptionPayment.objects.filter(
                reference="MV-RECURRING-WRONG-AMOUNT"
            ).exists()
        )

    def test_initialize_requires_recurring_plan_configuration(self):
        self.pharmacy.verification_status = Pharmacy.VerificationStatus.APPROVED
        self.pharmacy.save(update_fields=["verification_status"])
        self.client.force_authenticate(user=self.pharmacy.owner)
        with override_settings(
            PAYSTACK_SECRET_KEY="test-secret",
            PAYSTACK_PLAN_CODE="",
        ):
            response = self.client.post(reverse("paystack-initialize"), {}, format="json")

        self.assertEqual(response.status_code, 503)
