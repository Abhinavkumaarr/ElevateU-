from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import CustomUser, EmailVerification


@admin.register(CustomUser)
class CustomUserAdmin(UserAdmin):
    model = CustomUser
    fieldsets = UserAdmin.fieldsets + (
        (
            'ElevateU Profile',
            {
                'fields': (
                    'field_of_interest',
                    'department',
                    'year_of_study',
                    'bio',
                    'avatar',
                    'campus_verified',
                )
            },
        ),
    )
    list_display = (
        'username',
        'email',
        'field_of_interest',
        'department',
        'year_of_study',
        'campus_verified',
        'is_staff',
        'is_active',
    )
    list_filter = ('campus_verified', 'is_staff', 'is_active', 'field_of_interest')
    search_fields = ('username', 'email', 'first_name', 'last_name', 'department')


@admin.register(EmailVerification)
class EmailVerificationAdmin(admin.ModelAdmin):
    model = EmailVerification
    # Security: never display plaintext OTP codes in list view
    list_display = ('user', 'is_verified', 'attempts', 'last_sent_at', 'created_at')
    list_filter = ('is_verified', 'created_at')
    search_fields = ('user__email', 'user__username')
    readonly_fields = ('user', 'otp_code', 'attempts', 'last_sent_at', 'is_verified', 'created_at')
