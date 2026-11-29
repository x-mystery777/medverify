from django.test import TestCase

# Create your tests here.
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from datetime import timedelta
from django.core.management import call_command
from rest_framework.test import APITestCase

from drugs.models import DrugProduct
from .models import Pharmacy, PharmacyInventory, Reservation


class PharmacyReservationTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.admin = User.objects.create_superuser(
            email="admin@example.com",
            username="admin",
            password="StrongPass123!",
            role=User.Role.ADMIN,
        )
        self.patient = User.objects.create_user(
            email="patient@example.com",
            username="patient",
            password="StrongPass123!",
            role=User.Role.PATIENT,
        )
        self.pharmacy_user = User.objects.create_user(
            email="pharmacy@example.com",
            username="pharmacy",
            password="StrongPass123!",
            role=User.Role.PHARMACY,
        )
        self.pharmacy = Pharmacy.objects.create(
            owner=self.pharmacy_user,
            name="Test Pharmacy",
            pcn_license_no="PCN-001",
            address="Test address",
            city="Lagos",
            state="Lagos",
            latitude="6.4541",
            longitude="3.3947",
            verification_status=Pharmacy.VerificationStatus.APPROVED,
            subscription_active=True,
            subscription_expires_at=timezone.now() + timedelta(days=30),
        )
        self.drug = DrugProduct.objects.create(
            nafdac_reg_no="A4-999",
            brand_name="Stock Drug",
        )
        self.inventory = PharmacyInventory.objects.create(
            pharmacy=self.pharmacy,
            drug=self.drug,
            stock_status=PharmacyInventory.StockStatus.IN_STOCK,
            quantity=2,
        )

    def authenticate(self, user):
        response = self.client.post(
            reverse("auth-login"),
            {"email": user.email, "password": "StrongPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {response.data['access']}"
        )

    def test_reservation_decrements_stock_and_expiry_restores_it(self):
        self.authenticate(self.patient)
        response = self.client.post(
            reverse("reservation-create"),
            {
                "patient_name": "Test Patient",
                "patient_phone": "08011111111",
                "pharmacy": self.pharmacy.id,
                "drug": self.drug.id,
                "quantity": 2,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.quantity, 0)

        self.authenticate(self.pharmacy_user)
        decision = self.client.patch(
            reverse("pharmacy-reservation-decision", args=[response.data["id"]]),
            {"status": Reservation.Status.CANCELLED},
            format="json",
        )
        self.assertEqual(decision.status_code, 200)
        self.inventory.refresh_from_db()
        self.assertEqual(self.inventory.quantity, 2)

    def test_reservation_requires_authentication(self):
        response = self.client.post(
            reverse("reservation-create"),
            {
                "patient_name": "Test Patient",
                "patient_phone": "08011111111",
                "pharmacy": self.pharmacy.id,
                "drug": self.drug.id,
                "quantity": 1,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 401)

    def test_nearby_stock_requires_authentication(self):
        response = self.client.get(reverse("pharmacies-nearby"))
        self.assertEqual(response.status_code, 401)

    def test_admin_can_approve_pharmacy(self):
        self.pharmacy.verification_status = Pharmacy.VerificationStatus.PENDING
        self.pharmacy.save(update_fields=["verification_status"])
        self.authenticate(self.admin)
        response = self.client.patch(
            reverse("pharmacy-approval", args=[self.pharmacy.id]),
            {"verification_status": Pharmacy.VerificationStatus.APPROVED},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.pharmacy.refresh_from_db()
        self.assertEqual(
            self.pharmacy.verification_status,
            Pharmacy.VerificationStatus.APPROVED,
        )

    def test_expiry_command_restores_reserved_stock(self):
        self.inventory.quantity = 0
        self.inventory.stock_status = PharmacyInventory.StockStatus.OUT_OF_STOCK
        self.inventory.save(update_fields=["quantity", "stock_status", "updated_at"])
        reservation = Reservation.objects.create(
            patient_name="Expired Patient",
            patient_phone="08011111111",
            pharmacy=self.pharmacy,
            drug=self.drug,
            quantity=2,
            status=Reservation.Status.PENDING,
            expires_at=timezone.now() - timedelta(minutes=1),
        )
        call_command("expire_reservations")
        reservation.refresh_from_db()
        self.inventory.refresh_from_db()
        self.assertEqual(reservation.status, Reservation.Status.EXPIRED)
        self.assertEqual(self.inventory.quantity, 2)

    def test_expire_subscriptions_command_deactivates_only_expired_subscriptions(self):
        self.pharmacy.subscription_expires_at = timezone.now() - timedelta(minutes=1)
        self.pharmacy.save(update_fields=["subscription_expires_at"])
        active_owner = get_user_model().objects.create_user(
            email="active-pharmacy@example.com",
            username="active-pharmacy",
            password="StrongPass123!",
            role=get_user_model().Role.PHARMACY,
        )
        active_pharmacy = Pharmacy.objects.create(
            owner=active_owner,
            name="Active Pharmacy",
            pcn_license_no="PCN-ACTIVE",
            address="Test address",
            city="Lagos",
            state="Lagos",
            latitude="6.4541",
            longitude="3.3947",
            subscription_active=True,
            subscription_expires_at=timezone.now() + timedelta(days=30),
        )

        call_command("expire_subscriptions")

        self.pharmacy.refresh_from_db()
        active_pharmacy.refresh_from_db()
        self.assertFalse(self.pharmacy.subscription_active)
        self.assertTrue(active_pharmacy.subscription_active)
