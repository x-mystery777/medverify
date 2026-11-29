from django.conf import settings
from django.db import models


class DrugProduct(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Verified Active"
        RECALLED = "RECALLED", "Recalled / Flagged"
        EXPIRED = "EXPIRED", "Expired / Inactive"

    nafdac_reg_no = models.CharField(max_length=50, unique=True, db_index=True)
    brand_name = models.CharField(max_length=255, db_index=True)
    generic_name = models.CharField(max_length=255, blank=True, db_index=True)
    dosage_form = models.CharField(max_length=120, blank=True)
    strength = models.CharField(max_length=120, blank=True)
    manufacturer = models.CharField(max_length=255, blank=True)
    importer = models.CharField(max_length=255, blank=True)
    is_rx_only = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    recall_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["brand_name"]
        indexes = [
            models.Index(fields=["brand_name", "generic_name"]),
        ]

    def save(self, *args, **kwargs):
        if self.nafdac_reg_no:
            self.nafdac_reg_no = self.nafdac_reg_no.strip().upper()
        if self.brand_name:
            self.brand_name = self.brand_name.strip()
        if self.generic_name:
            self.generic_name = self.generic_name.strip()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.brand_name} ({self.nafdac_reg_no})"


class CounterfeitReport(models.Model):
    reported_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="counterfeit_reports",
    )
    matched_drug = models.ForeignKey(
        DrugProduct,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="counterfeit_reports",
    )
    nafdac_reg_no_entered = models.CharField(max_length=50, db_index=True)
    batch_no = models.CharField(max_length=100, blank=True)
    purchase_location = models.CharField(max_length=255)
    image_url = models.URLField(max_length=500, blank=True)
    notes = models.TextField(blank=True)
    is_resolved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if self.nafdac_reg_no_entered:
            self.nafdac_reg_no_entered = self.nafdac_reg_no_entered.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Report: {self.nafdac_reg_no_entered} @ {self.purchase_location}"