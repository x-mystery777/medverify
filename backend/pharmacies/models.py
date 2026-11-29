from django.conf import settings
from django.db import models
from django.utils import timezone

from drugs.models import DrugProduct


class Pharmacy(models.Model):
    class VerificationStatus(models.TextChoices):
        PENDING = "PENDING", "Pending Verification"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"

    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="pharmacy",
    )
    name = models.CharField(max_length=255, db_index=True)
    pcn_license_no = models.CharField(max_length=100, unique=True)
    superintendent_pharmacist = models.CharField(max_length=255, blank=True)
    license_document_url = models.URLField(max_length=500, blank=True)
    address = models.CharField(max_length=255)
    city = models.CharField(max_length=100, db_index=True)
    state = models.CharField(max_length=100, default="Lagos", db_index=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, db_index=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, db_index=True)

    verification_status = models.CharField(
        max_length=20,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING,
        db_index=True,
    )
    subscription_active = models.BooleanField(default=False, db_index=True)
    subscription_expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    paystack_subscription_code = models.CharField(max_length=100, blank=True)
    paystack_customer_code = models.CharField(max_length=100, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Pharmacies"
        ordering = ["name"]
        indexes = [
            models.Index(fields=["verification_status", "subscription_active"]),
            models.Index(fields=["latitude", "longitude"]),
        ]

    @property
    def is_verified_stockist(self):
        return (
            self.verification_status == self.VerificationStatus.APPROVED
            and self.subscription_active
            and self.subscription_expires_at is not None
            and self.subscription_expires_at > timezone.now()
        )

    def __str__(self):
        return f"{self.name} ({self.pcn_license_no})"


class PharmacyInventory(models.Model):
    class StockStatus(models.TextChoices):
        IN_STOCK = "IN_STOCK", "In Stock"
        LOW_STOCK = "LOW_STOCK", "Low Stock"
        OUT_OF_STOCK = "OUT_OF_STOCK", "Out of Stock"

    pharmacy = models.ForeignKey(
        Pharmacy,
        on_delete=models.CASCADE,
        related_name="inventory_items",
    )
    drug = models.ForeignKey(
        DrugProduct,
        on_delete=models.CASCADE,
        related_name="pharmacy_stocks",
    )
    stock_status = models.CharField(
        max_length=20,
        choices=StockStatus.choices,
        default=StockStatus.IN_STOCK,
        db_index=True,
    )
    quantity = models.PositiveIntegerField(default=0)
    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )
    updated_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        verbose_name_plural = "Pharmacy Inventories"
        constraints = [
            models.UniqueConstraint(
                fields=["pharmacy", "drug"],
                name="unique_pharmacy_drug_inventory",
            )
        ]
        indexes = [
            models.Index(fields=["drug", "stock_status"]),
        ]

    def __str__(self):
        return f"{self.pharmacy.name} - {self.drug.brand_name} ({self.stock_status})"


class Reservation(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending Confirmation"
        CONFIRMED = "CONFIRMED", "Confirmed"
        EXPIRED = "EXPIRED", "Expired"
        CANCELLED = "CANCELLED", "Cancelled"

    patient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reservations",
    )
    patient_name = models.CharField(max_length=255)
    patient_phone = models.CharField(max_length=30)
    pharmacy = models.ForeignKey(
        Pharmacy,
        on_delete=models.CASCADE,
        related_name="reservations",
    )
    drug = models.ForeignKey(
        DrugProduct,
        on_delete=models.CASCADE,
        related_name="reservations",
    )
    quantity = models.PositiveIntegerField(default=1)
    prescription_url = models.URLField(max_length=500, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    expires_at = models.DateTimeField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "expires_at"]),
        ]

    def __str__(self):
        return f"Hold #{self.id} - {self.drug.brand_name} @ {self.pharmacy.name} ({self.status})"