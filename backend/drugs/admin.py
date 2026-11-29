from django.contrib import admin
from .models import CounterfeitReport, DrugProduct


@admin.register(DrugProduct)
class DrugProductAdmin(admin.ModelAdmin):
    list_display = ("nafdac_reg_no", "brand_name", "status", "manufacturer")
    list_filter = ("status", "is_rx_only")
    search_fields = ("nafdac_reg_no", "brand_name", "generic_name", "manufacturer")


@admin.register(CounterfeitReport)
class CounterfeitReportAdmin(admin.ModelAdmin):
    list_display = ("nafdac_reg_no_entered", "purchase_location", "is_resolved", "created_at")
    list_filter = ("is_resolved",)
    search_fields = ("nafdac_reg_no_entered", "batch_no", "purchase_location")
