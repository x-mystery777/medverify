# backend/payments/views.py
import hashlib
import hmac
import json
import logging
import uuid
from datetime import timedelta
from decimal import Decimal

import requests
from django.conf import settings
from django.db import transaction
from django.http import HttpResponse, HttpResponseBadRequest
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from pharmacies.models import Pharmacy
from users.permissions import IsApprovedPharmacy

from .models import SubscriptionPayment

PAYSTACK_INIT_URL = "https://api.paystack.co/transaction/initialize"
logger = logging.getLogger(__name__)


def _record_successful_payment(
    payment,
    pharmacy,
    event_data,
    payment_data,
    amount_kobo,
    currency,
    subscription_code="",
    customer_code="",
):
    if payment.pharmacy_id != pharmacy.pk:
        logger.warning("Paystack payment reference belongs to a different pharmacy.")
        return

    if (
        subscription_code
        and pharmacy.paystack_subscription_code
        and pharmacy.paystack_subscription_code != subscription_code
    ):
        logger.warning("Paystack invoice subscription does not match its pharmacy.")
        return
    if (
        customer_code
        and pharmacy.paystack_customer_code
        and pharmacy.paystack_customer_code != customer_code
    ):
        logger.warning("Paystack invoice customer does not match its pharmacy.")
        return

    if payment.status == SubscriptionPayment.PaymentStatus.SUCCESS:
        pharmacy_fields = []
        if customer_code and not pharmacy.paystack_customer_code:
            pharmacy.paystack_customer_code = customer_code
            pharmacy_fields.append("paystack_customer_code")
        if subscription_code and not pharmacy.paystack_subscription_code:
            pharmacy.paystack_subscription_code = subscription_code
            pharmacy_fields.append("paystack_subscription_code")
        if pharmacy_fields:
            pharmacy.save(update_fields=pharmacy_fields)
        return

    metadata = payment_data.get("metadata") or {}
    metadata_pharmacy_id = metadata.get("pharmacy_id")
    if (
        amount_kobo != int(payment.amount * 100)
        or currency != payment.currency
        or (
            metadata_pharmacy_id is not None
            and str(metadata_pharmacy_id) != str(pharmacy.pk)
        )
    ):
        payment.status = SubscriptionPayment.PaymentStatus.FAILED
        payment.raw_payload = event_data
        payment.save(update_fields=["status", "raw_payload"])
        return

    now = timezone.now()
    payment.status = SubscriptionPayment.PaymentStatus.SUCCESS
    payment.paid_at = now
    payment.raw_payload = event_data
    payment.save(update_fields=["status", "paid_at", "raw_payload"])

    base_date = (
        pharmacy.subscription_expires_at
        if pharmacy.subscription_expires_at and pharmacy.subscription_expires_at > now
        else now
    )
    pharmacy.subscription_active = True
    pharmacy.subscription_expires_at = base_date + timedelta(days=30)
    pharmacy_fields = ["subscription_active", "subscription_expires_at"]
    if customer_code:
        pharmacy.paystack_customer_code = customer_code
        pharmacy_fields.append("paystack_customer_code")
    if subscription_code:
        pharmacy.paystack_subscription_code = subscription_code
        pharmacy_fields.append("paystack_subscription_code")
    pharmacy.save(update_fields=pharmacy_fields)


def _process_invoice_update(data, event_data):
    transaction_data = data.get("transaction")
    if not isinstance(transaction_data, dict):
        transaction_data = {}
    subscription_data = data.get("subscription")
    if not isinstance(subscription_data, dict):
        subscription_data = {}
    customer_data = data.get("customer")
    if not isinstance(customer_data, dict):
        customer_data = {}

    invoice_status = str(
        data.get("status") or transaction_data.get("status") or ""
    ).lower()
    if invoice_status not in {"success", "paid"}:
        return

    reference = transaction_data.get("reference") or data.get("reference")
    amount_kobo = transaction_data.get("amount")
    if amount_kobo is None:
        amount_kobo = data.get("amount")
    currency = transaction_data.get("currency") or data.get("currency") or "NGN"
    subscription_code = (
        subscription_data.get("subscription_code")
        or data.get("subscription_code")
        or ""
    )
    customer_code = customer_data.get("customer_code") or ""

    if (
        not reference
        or not isinstance(amount_kobo, int)
        or isinstance(amount_kobo, bool)
        or not isinstance(currency, str)
    ):
        logger.warning("Ignoring a Paystack invoice update with incomplete payment data.")
        return

    with transaction.atomic():
        payment = (
            SubscriptionPayment.objects.select_for_update()
            .filter(reference=reference)
            .first()
        )
        pharmacy = payment.pharmacy if payment else None

        if pharmacy is None and subscription_code:
            pharmacy = Pharmacy.objects.filter(
                paystack_subscription_code=subscription_code
            ).first()

        customer_pharmacies = []
        if customer_code:
            customer_pharmacies = list(
                Pharmacy.objects.filter(paystack_customer_code=customer_code)
                .order_by("pk")[:2]
            )
            if pharmacy and customer_pharmacies and all(
                match.pk != pharmacy.pk for match in customer_pharmacies
            ):
                logger.warning("Paystack invoice customer and subscription do not match.")
                return
            if pharmacy is None and len(customer_pharmacies) == 1:
                pharmacy = customer_pharmacies[0]

        if pharmacy is None:
            logger.warning("Could not match a Paystack invoice to a pharmacy.")
            return

        pharmacy = Pharmacy.objects.select_for_update().get(pk=pharmacy.pk)
        payment = (
            SubscriptionPayment.objects.select_for_update()
            .filter(reference=reference)
            .first()
        )
        if payment and payment.pharmacy_id != pharmacy.pk:
            logger.warning("Paystack invoice reference belongs to a different pharmacy.")
            return
        expected_amount = (
            payment.amount
            if payment
            else Decimal(settings.PAYSTACK_SUBSCRIPTION_AMOUNT_NAIRA)
        )
        if (
            amount_kobo != int(expected_amount * 100)
            or currency != (payment.currency if payment else "NGN")
        ):
            if payment and payment.status != SubscriptionPayment.PaymentStatus.SUCCESS:
                payment.status = SubscriptionPayment.PaymentStatus.FAILED
                payment.raw_payload = event_data
                payment.save(update_fields=["status", "raw_payload"])
            logger.warning("Paystack invoice amount or currency did not match.")
            return

        if payment is None:
            payment = SubscriptionPayment.objects.create(
                pharmacy=pharmacy,
                reference=reference,
                amount=expected_amount,
                currency=currency,
            )

        _record_successful_payment(
            payment,
            pharmacy,
            event_data,
            data,
            amount_kobo,
            currency,
            subscription_code=subscription_code,
            customer_code=customer_code,
        )


class InitializeSubscriptionView(APIView):
    permission_classes = [IsApprovedPharmacy]

    def post(self, request):
        if not settings.PAYSTACK_SECRET_KEY or not settings.PAYSTACK_PLAN_CODE:
            return Response(
                {
                    "detail": (
                        "Paystack subscriptions are not configured. Set "
                        "PAYSTACK_SECRET_KEY and PAYSTACK_PLAN_CODE."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        pharmacy = request.user.pharmacy
        amount_naira = Decimal(settings.PAYSTACK_SUBSCRIPTION_AMOUNT_NAIRA)
        amount_kobo = int(amount_naira * 100)
        reference = f"MV-{pharmacy.id}-{uuid.uuid4().hex[:10].upper()}"

        SubscriptionPayment.objects.create(
            pharmacy=pharmacy,
            reference=reference,
            amount=amount_naira,
            currency="NGN",
            status=SubscriptionPayment.PaymentStatus.PENDING,
        )

        payload = {
            "email": request.user.email,
            "amount": amount_kobo,
            "reference": reference,
            "metadata": {
                "pharmacy_id": pharmacy.id,
                "pcn_license_no": pharmacy.pcn_license_no,
            },
        }
        if settings.PAYSTACK_PLAN_CODE:
            payload["plan"] = settings.PAYSTACK_PLAN_CODE

        headers = {
            "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
            "Content-Type": "application/json",
        }

        try:
            resp = requests.post(
                PAYSTACK_INIT_URL, json=payload, headers=headers, timeout=15
            )
            resp_data = resp.json()
        except requests.RequestException as exc:
            return Response(
                {"detail": f"Paystack request failed: {exc}"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        if not resp.ok or not resp_data.get("status"):
            return Response(
                {"detail": resp_data.get("message", "Unable to initialize Paystack payment.")},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "reference": reference,
                "authorization_url": resp_data["data"]["authorization_url"],
                "access_code": resp_data["data"]["access_code"],
            }
        )


@method_decorator(csrf_exempt, name="dispatch")
class PaystackWebhookView(APIView):
    authentication_classes = []
    permission_classes = []

    def post(self, request):
        if not settings.PAYSTACK_SECRET_KEY:
            return HttpResponseBadRequest("Paystack webhook is not configured")
        signature = request.headers.get("X-Paystack-Signature", "")
        secret = settings.PAYSTACK_SECRET_KEY.encode("utf-8")
        computed = hmac.new(secret, request.body, hashlib.sha512).hexdigest()

        if not hmac.compare_digest(signature, computed):
            return HttpResponseBadRequest("Invalid signature")

        try:
            event_data = json.loads(request.body.decode("utf-8"))
        except json.JSONDecodeError:
            return HttpResponseBadRequest("Invalid JSON")

        event = event_data.get("event")
        data = event_data.get("data", {})
        if not isinstance(data, dict):
            return HttpResponseBadRequest("Invalid event data")

        if event == "charge.success":
            reference = data.get("reference")
            if reference:
                with transaction.atomic():
                    payment = (
                        SubscriptionPayment.objects.select_for_update()
                        .filter(reference=reference)
                        .first()
                    )
                    if payment:
                        pharmacy = Pharmacy.objects.select_for_update().get(
                            pk=payment.pharmacy_id
                        )
                        customer = data.get("customer")
                        if not isinstance(customer, dict):
                            customer = {}
                        _record_successful_payment(
                            payment,
                            pharmacy,
                            event_data,
                            data,
                            data.get("amount"),
                            data.get("currency", payment.currency),
                            customer_code=customer.get("customer_code", ""),
                        )
            else:
                logger.warning("Ignoring a Paystack charge.success without a reference.")
        elif event == "invoice.update":
            _process_invoice_update(data, event_data)

        return HttpResponse(status=200)