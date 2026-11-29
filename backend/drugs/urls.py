# backend/drugs/urls.py
from django.urls import path

from .views import (
    AdminCounterfeitReportListView,
    AdminCounterfeitReportResolveView,
    AdminDrugCsvImportView,
    AdminDrugStatusView,
    ReportCounterfeitView,
    VerifyDrugView,
)

urlpatterns = [
    path("verify/", VerifyDrugView.as_view(), name="drug-verify"),
    path("report-counterfeit/", ReportCounterfeitView.as_view(), name="drug-report-counterfeit"),
    path("<int:pk>/admin-status/", AdminDrugStatusView.as_view(), name="admin-drug-status"),
    path("import-csv/", AdminDrugCsvImportView.as_view(), name="admin-drug-import-csv"),
    path("counterfeit-reports/", AdminCounterfeitReportListView.as_view(), name="admin-counterfeit-list"),
    path(
        "counterfeit-reports/<int:pk>/resolve/",
        AdminCounterfeitReportResolveView.as_view(),
        name="admin-counterfeit-resolve",
    ),
]