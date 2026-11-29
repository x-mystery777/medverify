from django.core.management.base import BaseCommand
from django.utils import timezone

from pharmacies.models import Pharmacy


class Command(BaseCommand):
    help = "Deactivates pharmacy subscriptions that have passed their expiry date."

    def handle(self, *args, **options):
        expired_count = Pharmacy.objects.filter(
            subscription_active=True,
            subscription_expires_at__lte=timezone.now(),
        ).update(subscription_active=False)

        self.stdout.write(
            self.style.SUCCESS(
                f"Deactivated {expired_count} expired subscription(s)."
            )
        )
