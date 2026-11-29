from django.urls import path

from .views import (
    NearbyPharmacyStockView,
    PharmacyInventoryUpsertView,
    PharmacyReservationDecisionView,
    PharmacyReservationListView,
    ReservationCreateView,
    PharmacyOnboardingView,
    PharmacyApprovalView,
    PendingPharmacyListView,
)

urlpatterns = [
    path("onboarding/", PharmacyOnboardingView.as_view(), name="pharmacy-onboarding"),
    path("<int:pk>/approval/", PharmacyApprovalView.as_view(), name="pharmacy-approval"),
    path("pending/", PendingPharmacyListView.as_view(), name="pharmacy-pending"),
    path("nearby/", NearbyPharmacyStockView.as_view(), name="pharmacies-nearby"),
    path("inventory/upsert/", PharmacyInventoryUpsertView.as_view(), name="pharmacy-inventory-upsert"),
    path("reservations/", ReservationCreateView.as_view(), name="reservation-create"),
    path("reservations/incoming/", PharmacyReservationListView.as_view(), name="pharmacy-reservations"),
    path(
        "reservations/<int:pk>/decision/",
        PharmacyReservationDecisionView.as_view(),
        name="pharmacy-reservation-decision",
    ),
]