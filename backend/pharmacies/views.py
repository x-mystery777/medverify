import math
from datetime import timedelta
from django.db import transaction

from django.db.models import F, FloatField, OuterRef, Subquery
from django.db.models.functions import ASin, Cos, Power, Radians, Sin, Sqrt
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from drugs.models import DrugProduct
from users.permissions import IsApprovedPharmacy
from users.permissions import IsAdminRole

from .models import Pharmacy, PharmacyInventory, Reservation
from .serializers import (
    NearbyPharmacyStockSerializer,
    PharmacyInventorySerializer,
    PharmacyOnboardingSerializer,
    ReservationCreateSerializer,
    ReservationSerializer,
)

EARTH_RADIUS_KM = 6371.0


class NearbyPharmacyStockView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        drug_id = request.query_params.get("drug_id")
        lat_raw = request.query_params.get("lat")
        lng_raw = request.query_params.get("lng")
        radius_raw = request.query_params.get("radius", "5")

        if not drug_id or lat_raw is None or lng_raw is None:
            return Response(
                {"detail": "Query params 'drug_id', 'lat', and 'lng' are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_lat = float(lat_raw)
            user_lng = float(lng_raw)
            radius_km = float(radius_raw)
        except ValueError:
            return Response(
                {"detail": "'lat', 'lng', and 'radius' must be valid numbers."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not (-90.0 <= user_lat <= 90.0 and -180.0 <= user_lng <= 180.0):
            return Response(
                {"detail": "Coordinates out of valid range."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        radius_km = max(1.0, min(radius_km, 100.0))
        drug = get_object_or_404(DrugProduct, pk=drug_id)
        now = timezone.now()

        # Bounding-box pre-filter for fast MySQL index range scan
        lat_delta = radius_km / 111.0
        cos_lat = max(math.cos(math.radians(user_lat)), 0.01)
        lng_delta = radius_km / (111.0 * cos_lat)

        # Haversine formula in MySQL (in kilometers)
        dlat = Radians(F("latitude") - user_lat)
        dlng = Radians(F("longitude") - user_lng)
        a_expr = (
            Power(Sin(dlat / 2.0), 2.0)
            + Cos(Radians(user_lat))
            * Cos(Radians(F("latitude")))
            * Power(Sin(dlng / 2.0), 2.0)
        )
        haversine_km = 2.0 * EARTH_RADIUS_KM * ASin(Sqrt(a_expr))

        inv_qs = PharmacyInventory.objects.filter(
            pharmacy=OuterRef("pk"),
            drug=drug,
            stock_status__in=[
                PharmacyInventory.StockStatus.IN_STOCK,
                PharmacyInventory.StockStatus.LOW_STOCK,
            ],
        )

        pharmacies = (
            Pharmacy.objects.filter(
                verification_status=Pharmacy.VerificationStatus.APPROVED,
                subscription_active=True,
                subscription_expires_at__gt=now,
                latitude__range=(user_lat - lat_delta, user_lat + lat_delta),
                longitude__range=(user_lng - lng_delta, user_lng + lng_delta),
                inventory_items__drug=drug,
                inventory_items__stock_status__in=[
                    PharmacyInventory.StockStatus.IN_STOCK,
                    PharmacyInventory.StockStatus.LOW_STOCK,
                ],
            )
            .annotate(
                distance_km=haversine_km,
                stock_status=Subquery(inv_qs.values("stock_status")[:1]),
                quantity=Subquery(inv_qs.values("quantity")[:1]),
                unit_price=Subquery(inv_qs.values("unit_price")[:1]),
                stock_updated_at=Subquery(inv_qs.values("updated_at")[:1]),
            )
            .filter(distance_km__lte=radius_km)
            .order_by("distance_km")
            .distinct()
        )

        stale_cutoff = now - timedelta(days=7)
        payload = []
        for p in pharmacies:
            payload.append(
                {
                    "id": p.id,
                    "name": p.name,
                    "address": p.address,
                    "city": p.city,
                    "state": p.state,
                    "latitude": p.latitude,
                    "longitude": p.longitude,
                    "distance_km": round(float(p.distance_km), 2),
                    "is_verified_stockist": True,
                    "stock_status": p.stock_status,
                    "quantity": p.quantity or 0,
                    "unit_price": p.unit_price,
                    "stock_updated_at": p.stock_updated_at,
                    "stale_warning": bool(
                        p.stock_updated_at and p.stock_updated_at < stale_cutoff
                    ),
                }
            )

        serializer = NearbyPharmacyStockSerializer(payload, many=True)
        return Response(
            {
                "drug": {
                    "id": drug.id,
                    "brand_name": drug.brand_name,
                    "nafdac_reg_no": drug.nafdac_reg_no,
                },
                "radius_km": radius_km,
                "count": len(payload),
                "results": serializer.data,
            }
        )


class PharmacyInventoryUpsertView(APIView):
    permission_classes = [IsApprovedPharmacy]

    def post(self, request):
        pharmacy = request.user.pharmacy
        drug_id = request.data.get("drug")
        drug = get_object_or_404(DrugProduct, pk=drug_id)
        input_data = dict(request.data)
        input_data["drug"] = drug.id
        existing = PharmacyInventory.objects.filter(pharmacy=pharmacy, drug=drug).first()
        serializer = PharmacyInventorySerializer(
            existing,
            data=input_data,
            partial=existing is not None,
        )
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        quantity = serializer.validated_data.get(
            "quantity", existing.quantity if existing else 0
        )
        stock_status = serializer.validated_data.get(
            "stock_status",
            existing.stock_status if existing else PharmacyInventory.StockStatus.IN_STOCK,
        )
        if quantity == 0:
            stock_status = PharmacyInventory.StockStatus.OUT_OF_STOCK
        elif stock_status == PharmacyInventory.StockStatus.OUT_OF_STOCK and quantity > 0:
            stock_status = PharmacyInventory.StockStatus.IN_STOCK

        if existing:
            inv = existing
            inv.stock_status = stock_status
            inv.quantity = quantity
            inv.unit_price = serializer.validated_data.get("unit_price", inv.unit_price)
            inv.save(update_fields=["stock_status", "quantity", "unit_price", "updated_at"])
        else:
            inv = PharmacyInventory.objects.create(
                pharmacy=pharmacy,
                drug=drug,
                stock_status=stock_status,
                quantity=quantity,
                unit_price=serializer.validated_data.get("unit_price"),
            )
        return Response(PharmacyInventorySerializer(inv).data, status=status.HTTP_200_OK)


class PharmacyOnboardingView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        pharmacy = getattr(request.user, "pharmacy", None)
        if not pharmacy:
            return Response({"detail": "Pharmacy profile not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(PharmacyOnboardingSerializer(pharmacy).data)

    def post(self, request):
        serializer = PharmacyOnboardingSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        pharmacy = serializer.save()
        return Response(PharmacyOnboardingSerializer(pharmacy).data, status=status.HTTP_201_CREATED)

    def patch(self, request):
        pharmacy = getattr(request.user, "pharmacy", None)
        if not pharmacy:
            return Response({"detail": "Pharmacy profile not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = PharmacyOnboardingSerializer(
            pharmacy,
            data=request.data,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        pharmacy = serializer.save()
        return Response(PharmacyOnboardingSerializer(pharmacy).data)


class ReservationCreateView(generics.CreateAPIView):
    queryset = Reservation.objects.all()
    serializer_class = ReservationCreateSerializer
    permission_classes = [permissions.IsAuthenticated]


class PharmacyReservationListView(generics.ListAPIView):
    serializer_class = ReservationSerializer
    permission_classes = [IsApprovedPharmacy]

    def get_queryset(self):
        return Reservation.objects.filter(pharmacy=self.request.user.pharmacy)


class PharmacyReservationDecisionView(APIView):
    permission_classes = [IsApprovedPharmacy]

    def patch(self, request, pk):
        reservation = get_object_or_404(
            Reservation, pk=pk, pharmacy=request.user.pharmacy
        )
        new_status = request.data.get("status")
        allowed = {Reservation.Status.CONFIRMED, Reservation.Status.CANCELLED}
        if new_status not in allowed:
            return Response(
                {"detail": "Status must be CONFIRMED or CANCELLED."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        with transaction.atomic():
            reservation = Reservation.objects.select_for_update().get(pk=reservation.pk)
            if reservation.status != Reservation.Status.PENDING:
                return Response(
                    {"detail": "This reservation is no longer pending."},
                    status=status.HTTP_409_CONFLICT,
                )
            if reservation.expires_at <= timezone.now():
                inv = PharmacyInventory.objects.select_for_update().filter(
                    pharmacy=reservation.pharmacy,
                    drug=reservation.drug,
                ).first()
                if inv:
                    inv.quantity += reservation.quantity
                    inv.stock_status = (
                        PharmacyInventory.StockStatus.IN_STOCK
                        if inv.quantity > 0
                        else PharmacyInventory.StockStatus.OUT_OF_STOCK
                    )
                    inv.save(update_fields=["quantity", "stock_status", "updated_at"])
                reservation.status = Reservation.Status.EXPIRED
                reservation.save(update_fields=["status"])
                return Response(
                    {"detail": "This reservation has expired."},
                    status=status.HTTP_409_CONFLICT,
                )
            if new_status == Reservation.Status.CANCELLED:
                inv = PharmacyInventory.objects.select_for_update().filter(
                    pharmacy=reservation.pharmacy,
                    drug=reservation.drug,
                ).first()
                if inv:
                    inv.quantity += reservation.quantity
                    inv.stock_status = (
                        PharmacyInventory.StockStatus.IN_STOCK
                        if inv.quantity > 0
                        else PharmacyInventory.StockStatus.OUT_OF_STOCK
                    )
                    inv.save(update_fields=["quantity", "stock_status", "updated_at"])
            reservation.status = new_status
            reservation.save(update_fields=["status"])
        return Response(ReservationSerializer(reservation).data)


class PharmacyApprovalView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        pharmacy = get_object_or_404(Pharmacy, pk=pk)
        verification_status = request.data.get("verification_status")
        allowed = {
            Pharmacy.VerificationStatus.PENDING,
            Pharmacy.VerificationStatus.APPROVED,
            Pharmacy.VerificationStatus.REJECTED,
        }
        if verification_status not in allowed:
            return Response(
                {"detail": "verification_status must be PENDING, APPROVED, or REJECTED."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        pharmacy.verification_status = verification_status
        pharmacy.save(update_fields=["verification_status"])
        return Response(PharmacyOnboardingSerializer(pharmacy).data)


class PendingPharmacyListView(generics.ListAPIView):
    serializer_class = PharmacyOnboardingSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        return Pharmacy.objects.filter(
            verification_status=Pharmacy.VerificationStatus.PENDING
        ).order_by("-created_at")