from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from pharmacies.models import PharmacyInventory, Reservation


class Command(BaseCommand):
    help = "Marks overdue PENDING reservations as EXPIRED."

    def handle(self, *args, **options):
        now = timezone.now()
        updated_count = 0
        with transaction.atomic():
            overdue = Reservation.objects.select_for_update().filter(
                status=Reservation.Status.PENDING,
                expires_at__lte=now,
            )
            for reservation in overdue:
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
                updated_count += 1

        self.stdout.write(
            self.style.SUCCESS(f"Expired {updated_count} overdue reservation(s).")
        )