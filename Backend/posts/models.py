from django.conf import settings
from django.db import models

from core.constants import CATEGORY_CHOICES
from core.validators import validate_post_image


class Post(models.Model):
    """Student achievement post shared on the campus feed."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='posts',
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(
        max_length=100,
        blank=True,
        default='other',
        db_index=True,
    )
    # Optional external image URL (kept for backwards compatibility)
    image = models.URLField(blank=True, null=True)
    # Validated uploaded image file
    image_file = models.ImageField(
        upload_to='posts/%Y/%m/',
        blank=True,
        null=True,
        validators=[validate_post_image],
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    like_count = models.PositiveIntegerField(default=0)
    comment_count = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['category', '-created_at']),
            models.Index(fields=['user', '-created_at']),
        ]

    def __str__(self):
        return f'{self.title} by {self.user.username}'


class Achievement(models.Model):
    """Structured portfolio milestone record for a student."""

    CATEGORY_CHOICES = CATEGORY_CHOICES

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='achievements',
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=32, choices=CATEGORY_CHOICES, default='academics')
    date_achieved = models.DateField(blank=True, null=True)
    proof_url = models.URLField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['author', '-created_at']),
            models.Index(fields=['category', '-created_at']),
        ]

    def __str__(self):
        return f'{self.title} by {self.author.username}'
