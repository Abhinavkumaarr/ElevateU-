from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from core.validators import validate_avatar_image
from .models import EmailVerification

User = get_user_model()


def is_allowed_campus_email(email: str) -> bool:
    """Check email domain against configurable ALLOWED_EMAIL_DOMAINS."""
    domains = getattr(settings, 'ALLOWED_EMAIL_DOMAINS', ['bennett.edu.in'])
    if not domains or '*' in domains:
        return True
    email_lower = email.strip().lower()
    if '@' not in email_lower:
        return False
    domain = email_lower.rsplit('@', 1)[1]
    return domain in domains


def build_file_url(request, file_field) -> str | None:
    if not file_field:
        return None
    try:
        url = file_field.url
    except ValueError:
        return None
    return request.build_absolute_uri(url) if request else url


class UserPublicSerializer(serializers.ModelSerializer):
    """Public-safe student representation. NEVER exposes private email."""

    full_name = serializers.SerializerMethodField()
    avatar = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'first_name',
            'last_name',
            'full_name',
            'field_of_interest',
            'department',
            'year_of_study',
            'bio',
            'avatar',
            'campus_verified',
            'date_joined',
        )
        read_only_fields = fields

    def get_full_name(self, obj) -> str:
        full = f'{obj.first_name} {obj.last_name}'.strip()
        return full or obj.username

    def get_avatar(self, obj) -> str | None:
        return build_file_url(self.context.get('request'), obj.avatar)


class UserProfileDetailSerializer(UserPublicSerializer):
    """Extended public profile with annotated social/portfolio counts."""

    followers_count = serializers.IntegerField(read_only=True, default=0)
    following_count = serializers.IntegerField(read_only=True, default=0)
    posts_count = serializers.IntegerField(read_only=True, default=0)
    achievements_count = serializers.IntegerField(read_only=True, default=0)
    is_following = serializers.BooleanField(read_only=True, default=False)

    class Meta(UserPublicSerializer.Meta):
        fields = UserPublicSerializer.Meta.fields + (
            'followers_count',
            'following_count',
            'posts_count',
            'achievements_count',
            'is_following',
        )
        read_only_fields = fields


class UserSerializer(serializers.ModelSerializer):
    """Private serializer for the authenticated user (/api/auth/me/)."""

    full_name = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    avatar = serializers.ImageField(
        required=False,
        allow_null=True,
        write_only=True,
        validators=[validate_avatar_image],
    )

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'field_of_interest',
            'department',
            'year_of_study',
            'bio',
            'avatar',
            'avatar_url',
            'campus_verified',
            'date_joined',
        )
        read_only_fields = ('id', 'email', 'username', 'campus_verified', 'date_joined')

    def get_full_name(self, obj) -> str:
        full = f'{obj.first_name} {obj.last_name}'.strip()
        return full or obj.username

    def get_avatar_url(self, obj) -> str | None:
        return build_file_url(self.context.get('request'), obj.avatar)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Keep `avatar` key consistent across public & private serializers as URL
        data['avatar'] = data.pop('avatar_url', None)
        return data


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password],
    )
    password2 = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'email',
            'password',
            'password2',
            'field_of_interest',
            'first_name',
            'last_name',
            'department',
            'year_of_study',
            'bio',
        )
        read_only_fields = ('id',)

    def validate_email(self, value):
        normalized = value.strip().lower()
        if not is_allowed_campus_email(normalized):
            domains = ', '.join(
                f'@{d}' for d in getattr(settings, 'ALLOWED_EMAIL_DOMAINS', ['bennett.edu.in'])
            )
            raise serializers.ValidationError(
                f'Registration is allowed only with university email addresses ({domains}).'
            )
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('Email is already registered.')
        return normalized

    def validate_username(self, value):
        normalized = value.strip()
        if User.objects.filter(username__iexact=normalized).exists():
            raise serializers.ValidationError('Username is already taken.')
        return normalized

    def validate(self, attrs):
        password = attrs.get('password')
        password2 = attrs.pop('password2', None)
        if password != password2:
            raise serializers.ValidationError({'password2': "Passwords don't match."})
        return attrs

    def create(self, validated_data):
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.email = user.email.strip().lower()
        user.set_password(password)
        user.campus_verified = False
        user.save()
        return user


class VerifyEmailSerializer(serializers.Serializer):
    """Verify student email using a 6-digit OTP with expiry and DB-backed attempt lockout."""

    email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6, min_length=6)

    def validate_email(self, value):
        return value.strip().lower()

    def validate_otp_code(self, value):
        code = value.strip()
        if not code.isdigit():
            raise serializers.ValidationError('OTP must be a 6-digit numeric code.')
        return code

    def validate(self, attrs):
        email = attrs['email']
        otp_code = attrs['otp_code']
        expiry_minutes = getattr(settings, 'OTP_EXPIRY_MINUTES', 10)
        max_attempts = getattr(settings, 'OTP_MAX_ATTEMPTS', 5)

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            raise serializers.ValidationError('Invalid email or OTP.')

        if user.campus_verified:
            raise serializers.ValidationError('Email is already verified.')

        email_verification = (
            EmailVerification.objects.filter(user=user, is_verified=False)
            .order_by('-created_at')
            .first()
        )
        if email_verification is None:
            raise serializers.ValidationError('No active OTP found. Please request a new one.')

        expiry_time = email_verification.created_at + timedelta(minutes=expiry_minutes)
        if timezone.now() > expiry_time:
            raise serializers.ValidationError('OTP has expired. Please request a new one.')

        if email_verification.attempts >= max_attempts:
            raise serializers.ValidationError(
                'Too many invalid attempts. Please request a new OTP.'
            )

        if email_verification.otp_code != otp_code:
            email_verification.attempts += 1
            email_verification.save(update_fields=['attempts'])
            remaining = max(0, max_attempts - email_verification.attempts)
            raise serializers.ValidationError(
                f'Invalid OTP. {remaining} attempt(s) remaining.'
            )

        attrs['email_verification'] = email_verification
        attrs['user'] = user
        return attrs


class ResendOTPSerializer(serializers.Serializer):
    """Request a fresh verification OTP for an unverified account."""

    email = serializers.EmailField()

    def validate_email(self, value):
        return value.strip().lower()


class EmailOrUsernameTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Allow JWT login using either email or username, blocking unverified accounts."""

    username_field = 'identifier'

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields.pop(self.username_field, None)
        self.fields['username'] = serializers.CharField(required=False, allow_blank=False)
        self.fields['email'] = serializers.EmailField(required=False, allow_blank=False)

    def validate(self, attrs):
        identifier = attrs.get('email') or attrs.get('username')
        password = attrs.get('password')

        if not identifier or not password:
            raise serializers.ValidationError(
                'Please provide your email (or username) and password.'
            )

        identifier = identifier.strip()
        user = (
            User.objects.filter(email__iexact=identifier).first()
            or User.objects.filter(username__iexact=identifier).first()
        )

        if user is None or not user.check_password(password):
            raise AuthenticationFailed('Invalid email/username or password.')

        if not user.is_active:
            raise PermissionDenied('This account has been deactivated.')

        require_verification = getattr(settings, 'REQUIRE_EMAIL_VERIFICATION', True)
        if require_verification and not user.campus_verified and not user.is_staff:
            raise PermissionDenied(
                'Please verify your campus email before logging in.'
            )

        refresh = self.get_token(user)
        return {
            'refresh': str(refresh),
            'access': str(refresh.access_token),
            'user': UserSerializer(user, context=self.context).data,
        }


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True, required=True)
    new_password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password],
    )
    new_password2 = serializers.CharField(write_only=True, required=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password2']:
            raise serializers.ValidationError({'new_password2': "New passwords don't match."})
        return attrs
