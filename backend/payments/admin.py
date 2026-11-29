from django.contrib import admin
from .models import SubscriptionPayment


@admin.register(SubscriptionPayment)
class SubscriptionPaymentAdmin(admin.ModelAdmin):
    list_display = ("reference", "pharmacy", "amount", "currency", "status", "paid_at")
    list_filter = ("status", "currency")
    search_fields = ("reference", "pharmacy__name", "pharmacy__pcn_license_no")
