from django.contrib import admin

from .models import Pharmacy, PharmacyInventory, Reservation


@admin.register(Pharmacy)
class PharmacyAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "pcn_license_no",
        "city",
        "verification_status",
        "subscription_active",
        "subscription_expires_at",
    )
    list_filter = ("verification_status", "subscription_active", "state")
    search_fields = ("name", "pcn_license_no", "city")


@admin.register(PharmacyInventory)
class PharmacyInventoryAdmin(admin.ModelAdmin):
    list_display = ("pharmacy", "drug", "stock_status", "quantity", "unit_price", "updated_at")
    list_filter = ("stock_status",)
    search_fields = ("pharmacy__name", "drug__brand_name", "drug__nafdac_reg_no")


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):
    list_display = ("id", "patient_name", "pharmacy", "drug", "quantity", "status", "expires_at")
    list_filter = ("status",)