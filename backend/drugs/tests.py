from django.core.files.uploadedfile import SimpleUploadedFile
from django.contrib.auth import get_user_model

from django.urls import reverse
from rest_framework.test import APITestCase

from .models import DrugProduct


class DrugVerificationTests(APITestCase):
    def setUp(self):
        self.patient = get_user_model().objects.create_user(
            email="patient@example.com",
            username="patient",
            password="StrongPass123!",
            role=get_user_model().Role.PATIENT,
        )
        self.client.force_authenticate(user=self.patient)
        self.drug = DrugProduct.objects.create(
            nafdac_reg_no="A4-1234",
            brand_name="Test Drug",
            generic_name="Test Generic",
            status=DrugProduct.Status.ACTIVE,
        )

    def test_exact_verification_has_disclaimer(self):
        response = self.client.get(reverse("drug-verify"), {"q": "A4-1234"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["outcome"], "VERIFIED")
        self.assertIn("disclaimer", response.data)

    def test_recalled_verification(self):
        self.drug.status = DrugProduct.Status.RECALLED
        self.drug.save(update_fields=["status"])
        response = self.client.get(reverse("drug-verify"), {"q": "A4-1234"})
        self.assertEqual(response.data["outcome"], "RECALLED")

    def test_verification_requires_authentication(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(reverse("drug-verify"), {"q": "A4-1234"})
        self.assertEqual(response.status_code, 401)

    def test_counterfeit_report_requires_authentication(self):
        self.client.force_authenticate(user=None)
        response = self.client.post(
            reverse("drug-report-counterfeit"),
            {
                "nafdac_reg_no_entered": "A4-1234",
                "purchase_location": "Test pharmacy",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 401)

    def test_admin_can_import_csv(self):
        admin = get_user_model().objects.create_superuser(
            email="admin@example.com",
            username="admin",
            password="StrongPass123!",
            role=get_user_model().Role.ADMIN,
        )
        self.client.force_authenticate(user=admin)
        csv_file = SimpleUploadedFile(
            "drugs.csv",
            b"nafdac_reg_no,brand_name,generic_name,status\nB4-2026,CSV Drug,Generic Active,ACTIVE\n",
            content_type="text/csv",
        )
        imported = self.client.post(
            reverse("admin-drug-import-csv"),
            {"file": csv_file},
            format="multipart",
        )
        self.assertEqual(imported.status_code, 200)
        self.assertTrue(DrugProduct.objects.filter(nafdac_reg_no="B4-2026").exists())
