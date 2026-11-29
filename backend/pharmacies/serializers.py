from django.utils import timezone
from django.db import transaction
from rest_framework import serializers

from .models import Pharmacy, PharmacyInventory, Reservation


class NearbyPharmacyStockSerializer(serializers.Serializer):
    pharmacy_id = serializers.IntegerField(source="id")
    name = serializers.CharField()
    address = serializers.CharField()
    city = serializers.CharField()
    state = serializers.CharField()
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6)
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6)
    distance_km = serializers.FloatField()
    is_verified_stockist = serializers.BooleanField()
    stock_status = serializers.CharField()
    quantity = serializers.IntegerField()
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, allow_null=True)
    stock_updated_at = serializers.DateTimeField()
    stale_warning = serializers.BooleanField()


class PharmacyInventorySerializer(serializers.ModelSerializer):
    drug_brand_name = serializers.CharField(source="drug.brand_name", read_only=True)
    drug_nafdac_reg_no = serializers.CharField(source="drug.nafdac_reg_no", read_only=True)

    class Meta:
        model = PharmacyInventory
        fields = [
            "id",
            "drug",
            "drug_brand_name",
            "drug_nafdac_reg_no",
            "stock_status",
            "quantity",
            "unit_price",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate_stock_status(self, value):
        if value not in PharmacyInventory.StockStatus.values:
            raise serializers.ValidationError("Invalid stock status.")
        return value

    def validate_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError("Quantity cannot be negative.")
        return value


class PharmacyOnboardingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Pharmacy
        fields = [
            "id",
            "name",
            "pcn_license_no",
            "superintendent_pharmacist",
            "license_document_url",
            "address",
            "city",
            "state",
            "latitude",
            "longitude",
            "verification_status",
            "subscription_active",
            "subscription_expires_at",
        ]
        read_only_fields = [
            "id",
            "verification_status",
            "subscription_active",
            "subscription_expires_at",
        ]

    def validate(self, attrs):
        latitude = attrs.get("latitude")
        longitude = attrs.get("longitude")
        if latitude is not None and not (-90 <= float(latitude) <= 90):
            raise serializers.ValidationError({"latitude": "Latitude must be between -90 and 90."})
        if longitude is not None and not (-180 <= float(longitude) <= 180):
            raise serializers.ValidationError({"longitude": "Longitude must be between -180 and 180."})
        return attrs

    def create(self, validated_data):
        request = self.context["request"]
        if getattr(request.user, "role", None) != "PHARMACY":
            raise serializers.ValidationError("Only pharmacy accounts may register a pharmacy profile.")
        if hasattr(request.user, "pharmacy"):
            raise serializers.ValidationError("A pharmacy profile already exists for this account.")
        validated_data["owner"] = request.user
        return super().create(validated_data)


class ReservationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Reservation
        fields = [
            "id",
            "patient_name",
            "patient_phone",
            "pharmacy",
            "drug",
            "quantity",
            "prescription_url",
            "status",
            "expires_at",
            "created_at",
        ]
        read_only_fields = ["id", "status", "expires_at", "created_at"]

    def validate(self, attrs):
        pharmacy = attrs["pharmacy"]
        drug = attrs["drug"]
        qty = attrs.get("quantity", 1)

        if not pharmacy.is_verified_stockist:
            raise serializers.ValidationError(
                "Reservations are only available at active Verified Stockist pharmacies."
            )

        inv = PharmacyInventory.objects.filter(pharmacy=pharmacy, drug=drug).first()
        if not inv or inv.stock_status == PharmacyInventory.StockStatus.OUT_OF_STOCK:
            raise serializers.ValidationError(
                "This medication is currently out of stock at the selected pharmacy."
            )
        if inv.quantity and qty > inv.quantity:
            raise serializers.ValidationError(
                f"Only {inv.quantity} unit(s) currently available."
            )
        return attrs

    def create(self, validated_data):
        request = self.context.get("request")
        with transaction.atomic():
            pharmacy = validated_data["pharmacy"]
            drug = validated_data["drug"]
            inv = PharmacyInventory.objects.select_for_update().filter(
                pharmacy=pharmacy,
                drug=drug,
            ).first()
            qty = validated_data.get("quantity", 1)
            if not inv or inv.stock_status == PharmacyInventory.StockStatus.OUT_OF_STOCK:
                raise serializers.ValidationError("This medication is currently out of stock.")
            if inv.quantity < qty:
                raise serializers.ValidationError(
                    f"Only {inv.quantity} unit(s) currently available."
                )
            inv.quantity -= qty
            if inv.quantity == 0:
                inv.stock_status = PharmacyInventory.StockStatus.OUT_OF_STOCK
            elif inv.quantity <= 5:
                inv.stock_status = PharmacyInventory.StockStatus.LOW_STOCK
            inv.save(update_fields=["quantity", "stock_status", "updated_at"])

            if request and request.user.is_authenticated:
                validated_data["patient"] = request.user
            validated_data["status"] = Reservation.Status.PENDING
            validated_data["expires_at"] = timezone.now() + timezone.timedelta(hours=2)
            return super().create(validated_data)


class ReservationSerializer(serializers.ModelSerializer):
    drug_brand_name = serializers.CharField(source="drug.brand_name", read_only=True)
    pharmacy_name = serializers.CharField(source="pharmacy.name", read_only=True)

    class Meta:
        model = Reservation
        fields = [
            "id",
            "patient_name",
            "patient_phone",
            "pharmacy",
            "pharmacy_name",
            "drug",
            "drug_brand_name",
            "quantity",
            "prescription_url",
            "status",
            "expires_at",
            "created_at",
        ]
        read_only_fields = ["id", "expires_at", "created_at"]