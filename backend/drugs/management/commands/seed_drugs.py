import csv
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from drugs.models import DrugProduct


class Command(BaseCommand):
    help = "Bulk import or update NAFDAC drug records from a CSV file into MySQL."

    def add_arguments(self, parser):
        parser.add_argument("csv_path", type=str, help="Path to the CSV file")

    def handle(self, *args, **options):
        csv_file = Path(options["csv_path"])
        if not csv_file.exists():
            raise CommandError(f"CSV file not found: {csv_file}")

        records = []
        with csv_file.open(mode="r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                reg_no = (row.get("nafdac_reg_no") or "").strip().upper()
                brand = (row.get("brand_name") or "").strip()
                if not reg_no or not brand:
                    continue

                rx_raw = (row.get("is_rx_only") or "false").strip().lower()
                is_rx_only = rx_raw in {"1", "true", "yes", "rx"}

                status_raw = (row.get("status") or "ACTIVE").strip().upper()
                valid_statuses = {c[0] for c in DrugProduct.Status.choices}
                drug_status = status_raw if status_raw in valid_statuses else DrugProduct.Status.ACTIVE

                records.append(
                    DrugProduct(
                        nafdac_reg_no=reg_no,
                        brand_name=brand,
                        generic_name=(row.get("generic_name") or "").strip(),
                        dosage_form=(row.get("dosage_form") or "").strip(),
                        strength=(row.get("strength") or "").strip(),
                        manufacturer=(row.get("manufacturer") or "").strip(),
                        importer=(row.get("importer") or "").strip(),
                        is_rx_only=is_rx_only,
                        status=drug_status,
                        recall_reason=(row.get("recall_reason") or "").strip(),
                    )
                )

        if not records:
            self.stdout.write(self.style.WARNING("No valid rows found in CSV."))
            return

        DrugProduct.objects.bulk_create(
            records,
            batch_size=500,
            update_conflicts=True,
            unique_fields=["nafdac_reg_no"],
            update_fields=[
                "brand_name",
                "generic_name",
                "dosage_form",
                "strength",
                "manufacturer",
                "importer",
                "is_rx_only",
                "status",
                "recall_reason",
            ],
        )
        self.stdout.write(
            self.style.SUCCESS(f"Successfully upserted {len(records)} drug records.")
        )