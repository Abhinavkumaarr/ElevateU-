from django.conf import settings
from django.db import models
from django.db.models import F, Q

from .constants import CATEGORY_CHOICES, LEADERBOARD_PERIOD_CHOICES


class UserFieldRanking(models.Model):
    """Canonical leaderboard rankings across categories and time periods.

    Uses configurable weights: Likes * W_LIKE + Comments * W_COMMENT + Followers * W_FOLLOW.
    """

    FIELD_CHOICES = CATEGORY_CHOICES + [('all', 'Overall')]
    PERIOD_CHOICES = LEADERBOARD_PERIOD_CHOICES

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='field_rankings',
    )
    field = models.CharField(max_length=32, choices=FIELD_CHOICES)
    period = models.CharField(max_length=20, choices=PERIOD_CHOICES)
    rank = models.IntegerField()
    score = models.IntegerField(default=0)
    total_likes = models.PositiveIntegerField(default=0)
    total_comments = models.PositiveIntegerField(default=0)
    total_follows = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'field', 'period')
        ordering = ['rank']
        indexes = [
            models.Index(fields=['field', 'period', '-score']),
        ]

    def __str__(self):
        return f'{self.user.username} - Rank {self.rank} in {self.field} ({self.period})'


class Endorsement(models.Model):
    """Peer skill endorsement from one student to another."""

    endorser = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='endorsements_given',
    )
    endorsed_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='endorsements_received',
    )
    skill = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('endorser', 'endorsed_user', 'skill')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['endorsed_user', 'skill']),
        ]
        constraints = [
            models.CheckConstraint(
                condition=~Q(endorser=F('endorsed_user')),
                name='prevent_self_endorsement',
            )
        ]

    def __str__(self):
        return f'{self.endorser.username} endorsed {self.endorsed_user.username} for {self.skill}'
