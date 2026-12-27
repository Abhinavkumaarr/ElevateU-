from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from core.validators import validate_avatar_image


class CustomUser(AbstractUser):
    """Custom user model for ElevateU university students."""

    email = models.EmailField(unique=True)
    field_of_interest = models.CharField(max_length=100, db_index=True)
    bio = models.TextField(blank=True, null=True)
    campus_verified = models.BooleanField(default=False, db_index=True)

    # Profile enhancements (nullable/defaulted for safe non-destructive migration)
    avatar = models.ImageField(
        upload_to='avatars/%Y/%m/',
        blank=True,
        null=True,
        validators=[validate_avatar_image],
    )
    department = models.CharField(max_length=120, blank=True, default='')
    year_of_study = models.PositiveSmallIntegerField(
        blank=True,
        null=True,
        validators=[MinValueValidator(1), MaxValueValidator(8)],
    )
    updated_at = models.DateTimeField(auto_now=True, null=True)

    def __str__(self):
        return self.username

    @property
    def full_name(self) -> str:
        full = f'{self.first_name} {self.last_name}'.strip()
        return full or self.username


class EmailVerification(models.Model):
    """Stores OTPs sent to students for campus email verification."""

    user = models.ForeignKey(
        'users.CustomUser',
        on_delete=models.CASCADE,
        related_name='email_verifications',
    )
    otp_code = models.CharField(max_length=6)
    attempts = models.PositiveSmallIntegerField(default=0)
    last_sent_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    is_verified = models.BooleanField(default=False)

    class Meta:
        indexes = [models.Index(fields=['user', 'otp_code', 'created_at'])]
        ordering = ['-created_at']

    def __str__(self):
        status = 'VERIFIED' if self.is_verified else 'PENDING'
        return f'OTP for {self.user.username} - {status}'
