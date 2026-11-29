# backend/drugs/serializers.py
from rest_framework import serializers

from .models import CounterfeitReport, DrugProduct


class DrugProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = DrugProduct
        fields = [
            "id",
            "nafdac_reg_no",
            "brand_name",
            "generic_name",
            "dosage_form",
            "strength",
            "manufacturer",
            "importer",
            "is_rx_only",
            "status",
            "recall_reason",
        ]


class CounterfeitReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = CounterfeitReport
        fields = [
            "id",
            "nafdac_reg_no_entered",
            "batch_no",
            "purchase_location",
            "image_url",
            "notes",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]

    def create(self, validated_data):
        request = self.context.get("request")
        reg_no = validated_data.get("nafdac_reg_no_entered", "").strip().upper()
        matched_drug = DrugProduct.objects.filter(nafdac_reg_no=reg_no).first()
        if request and request.user.is_authenticated:
            validated_data["reported_by"] = request.user
        validated_data["matched_drug"] = matched_drug
        return super().create(validated_data)