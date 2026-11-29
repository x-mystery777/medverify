# backend/drugs/views.py
import csv
from io import TextIOWrapper

from django.db.models import Q
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404
from users.permissions import IsAdminRole

from .models import CounterfeitReport, DrugProduct
from .serializers import CounterfeitReportSerializer, DrugProductSerializer


class VerifyDrugView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        raw_query = (request.query_params.get("q") or "").strip()
        if not raw_query:
            return Response(
                {"detail": "Query parameter 'q' is required (NAFDAC number or drug name)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        normalized_code = raw_query.upper()

        # 1. Exact match on NAFDAC registration number first
        exact_drug = DrugProduct.objects.filter(nafdac_reg_no=normalized_code).first()
        if exact_drug:
            if exact_drug.status == DrugProduct.Status.RECALLED:
                outcome = "RECALLED"
            elif exact_drug.status == DrugProduct.Status.EXPIRED:
                outcome = "EXPIRED"
            else:
                outcome = "VERIFIED"

            return Response(
                {
                    "outcome": outcome,
                    "match_type": "exact_nafdac_reg_no",
                    "drug": DrugProductSerializer(exact_drug).data,
                    "matches": [DrugProductSerializer(exact_drug).data],
                    "disclaimer": (
                        "Registry match reflects database records. Always inspect physical "
                        "packaging, batch numbers, expiry dates, and security seals."
                    ),
                }
            )

        # 2. Search by brand name, generic name, or partial NAFDAC number
        matches = DrugProduct.objects.filter(
            Q(nafdac_reg_no__icontains=normalized_code)
            | Q(brand_name__icontains=raw_query)
            | Q(generic_name__icontains=raw_query)
        )[:20]

        if matches.exists():
            serialized = DrugProductSerializer(matches, many=True).data
            return Response(
                {
                    "outcome": "SEARCH_MATCHES",
                    "match_type": "catalog_search",
                    "drug": None,
                    "matches": serialized,
                    "disclaimer": (
                        "Showing matching catalog entries. Verify the exact NAFDAC number "
                        "printed on your pack for authenticity confirmation."
                    ),
                }
            )

        # 3. Unrecognized code or drug
        return Response(
            {
                "outcome": "UNRECOGNIZED",
                "match_type": "none",
                "query_entered": raw_query,
                "drug": None,
                "matches": [],
                "disclaimer": (
                    "No matching NAFDAC registration number or drug record was found. "
                    "Do not consume medication of uncertain origin; report it immediately."
                ),
            },
            status=status.HTTP_200_OK,
        )


class ReportCounterfeitView(generics.CreateAPIView):
    queryset = CounterfeitReport.objects.all()
    serializer_class = CounterfeitReportSerializer
    permission_classes = [permissions.IsAuthenticated]


class AdminDrugStatusView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        drug = get_object_or_404(DrugProduct, pk=pk)
        status_value = request.data.get("status")
        allowed = {choice[0] for choice in DrugProduct.Status.choices}
        if status_value not in allowed:
            return Response(
                {"detail": "status must be ACTIVE, RECALLED, or EXPIRED."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        drug.status = status_value
        drug.recall_reason = request.data.get("recall_reason", drug.recall_reason)
        drug.save(update_fields=["status", "recall_reason", "updated_at"])
        return Response(DrugProductSerializer(drug).data)


class AdminDrugCsvImportView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request):
        uploaded_file = request.FILES.get("file")
        if not uploaded_file:
            return Response(
                {"detail": "A CSV file is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not uploaded_file.name.lower().endswith(".csv"):
            return Response(
                {"detail": "Only .csv files are supported."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            text_file = TextIOWrapper(uploaded_file.file, encoding="utf-8-sig")
            reader = csv.DictReader(text_file)
            imported = 0
            updated = 0

            for row in reader:
                reg_no = (row.get("nafdac_reg_no") or "").strip().upper()
                brand_name = (row.get("brand_name") or "").strip()
                if not reg_no or not brand_name:
                    continue

                status_raw = (row.get("status") or "ACTIVE").strip().upper()
                valid_statuses = {choice[0] for choice in DrugProduct.Status.choices}
                drug_status = status_raw if status_raw in valid_statuses else DrugProduct.Status.ACTIVE
                rx_raw = (row.get("is_rx_only") or "false").strip().lower()

                defaults = {
                    "brand_name": brand_name,
                    "generic_name": (row.get("generic_name") or "").strip(),
                    "dosage_form": (row.get("dosage_form") or "").strip(),
                    "strength": (row.get("strength") or "").strip(),
                    "manufacturer": (row.get("manufacturer") or "").strip(),
                    "importer": (row.get("importer") or "").strip(),
                    "is_rx_only": rx_raw in {"1", "true", "yes", "rx"},
                    "status": drug_status,
                    "recall_reason": (row.get("recall_reason") or "").strip(),
                }
                _, created = DrugProduct.objects.update_or_create(
                    nafdac_reg_no=reg_no,
                    defaults=defaults,
                )
                imported += 1
                if not created:
                    updated += 1
        except (csv.Error, UnicodeDecodeError):
            return Response(
                {"detail": "The uploaded CSV is invalid or could not be decoded."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if imported == 0:
            return Response(
                {"detail": "No valid drug records found. Each row requires nafdac_reg_no and brand_name."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({"imported": imported, "updated": updated})


class AdminCounterfeitReportListView(generics.ListAPIView):
    serializer_class = CounterfeitReportSerializer
    permission_classes = [IsAdminRole]
    queryset = CounterfeitReport.objects.all()


class AdminCounterfeitReportResolveView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        report = get_object_or_404(CounterfeitReport, pk=pk)
        is_resolved = request.data.get("is_resolved")
        if not isinstance(is_resolved, bool):
            return Response(
                {"detail": "is_resolved must be a boolean."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        report.is_resolved = is_resolved
        report.save(update_fields=["is_resolved"])
        return Response(CounterfeitReportSerializer(report).data)