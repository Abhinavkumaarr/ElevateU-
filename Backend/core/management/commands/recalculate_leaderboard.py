from django.core.management.base import BaseCommand

from core.services import calculate_all_rankings


class Command(BaseCommand):
    help = 'Recalculate ElevateU leaderboard rankings across all categories and periods.'

    def handle(self, *args, **options):
        summary = calculate_all_rankings()
        self.stdout.write(
            self.style.SUCCESS(
                f"Leaderboard updated: {summary['entries_updated']} ranking entries across "
                f"{summary['fields_processed']} categories."
            )
        )
