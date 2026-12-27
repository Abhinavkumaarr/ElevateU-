import logging
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.db.models import BooleanField, Count, Exists, OuterRef, Q, Value
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, parsers, permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from engagement.models import Follow, Like, Skill
from engagement.serializers import SkillSerializer
from posts.models import Achievement, Post
from posts.serializers import AchievementSerializer, PostSerializer
from .email_utils import generate_otp
from .models import EmailVerification
from .serializers import (
    ChangePasswordSerializer,
    EmailOrUsernameTokenObtainPairSerializer,
    RegisterSerializer,
    ResendOTPSerializer,
    UserProfileDetailSerializer,
    UserPublicSerializer,
    UserSerializer,
    VerifyEmailSerializer,
)

logger = logging.getLogger(__name__)
User = get_user_model()


def _send_verification_otp(user) -> None:
    """Create a fresh OTP record and send it via configured email backend."""
    otp = generate_otp()
    EmailVerification.objects.create(
        user=user,
        otp_code=otp,
        last_sent_at=timezone.now(),
    )

    expiry_minutes = getattr(settings, 'OTP_EXPIRY_MINUTES', 10)
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@elevateu.bennett.edu.in')

    send_mail(
        subject='ElevateU Email Verification Code',
        message=(
            f'Hello {user.first_name or user.username},\n\n'
            f'Your ElevateU verification code is: {otp}\n\n'
            f'This code expires in {expiry_minutes} minutes.\n'
            'If you did not request this, you can safely ignore this email.'
        ),
        from_email=from_email,
        recipient_list=[user.email],
        fail_silently=False,
    )


def _annotated_users_queryset(request_user):
    """Annotate user queryset with social/portfolio counts and is_following without N+1."""
    qs = User.objects.filter(is_active=True).annotate(
        followers_count=Count('followers', distinct=True),
        following_count=Count('following', distinct=True),
        posts_count=Count('posts', distinct=True),
        achievements_count=Count('achievements', distinct=True),
    )
    if request_user and request_user.is_authenticated:
        qs = qs.annotate(
            is_following=Exists(
                Follow.objects.filter(follower=request_user, following_id=OuterRef('pk'))
            )
        )
    else:
        qs = qs.annotate(is_following=Value(False, output_field=BooleanField()))
    return qs


class RegisterAPIView(APIView):
    """Register a new student account and send an OTP to their campus email."""

    permission_classes = (permissions.AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'auth'

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        try:
            _send_verification_otp(user)
        except Exception:
            logger.exception('Failed to send OTP email for user_id=%s', user.id)
            return Response(
                {
                    'user': UserSerializer(user, context={'request': request}).data,
                    'message': (
                        'Account created, but we could not send the verification email. '
                        'Please use resend OTP shortly.'
                    ),
                },
                status=status.HTTP_201_CREATED,
            )

        return Response(
            {
                'user': UserSerializer(user, context={'request': request}).data,
                'message': 'OTP sent to your campus email for verification.',
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyEmailAPIView(APIView):
    """Verify campus email with 6-digit OTP and issue JWT tokens."""

    permission_classes = (permissions.AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'otp'

    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data['user']
        email_verification = serializer.validated_data['email_verification']

        email_verification.is_verified = True
        email_verification.save(update_fields=['is_verified'])

        user.campus_verified = True
        user.save(update_fields=['campus_verified'])

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'user': UserSerializer(user, context={'request': request}).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'message': 'Email verified successfully!',
            },
            status=status.HTTP_200_OK,
        )


class ResendOTPAPIView(APIView):
    """Resend a fresh OTP with cooldown protection."""

    permission_classes = (permissions.AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'otp'

    def post(self, request):
        serializer = ResendOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']

        user = User.objects.filter(email__iexact=email).first()
        generic_msg = {
            'message': 'If an unverified account exists for that email, a new OTP has been sent.'
        }
        if not user or user.campus_verified:
            return Response(generic_msg, status=status.HTTP_200_OK)

        cooldown = getattr(settings, 'OTP_RESEND_COOLDOWN_SECONDS', 60)
        latest = EmailVerification.objects.filter(user=user).order_by('-created_at').first()
        if latest:
            reference_time = latest.last_sent_at or latest.created_at
            if timezone.now() < reference_time + timedelta(seconds=cooldown):
                wait_seconds = int(
                    (reference_time + timedelta(seconds=cooldown) - timezone.now()).total_seconds()
                ) + 1
                return Response(
                    {'detail': f'Please wait {wait_seconds} seconds before requesting another OTP.'},
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                )

        try:
            _send_verification_otp(user)
        except Exception:
            logger.exception('Failed to resend OTP email for user_id=%s', user.id)
            return Response(
                {'detail': 'Unable to send verification email right now. Please try again later.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(generic_msg, status=status.HTTP_200_OK)


class LoginTokenObtainPairView(TokenObtainPairView):
    """Login using email or username; blocks unverified accounts."""

    permission_classes = (permissions.AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'auth'
    serializer_class = EmailOrUsernameTokenObtainPairSerializer


class LogoutAPIView(APIView):
    """Blacklist the provided refresh token to log out."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response(
                {'detail': 'Refresh token is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except TokenError:
            return Response(
                {'detail': 'Invalid or expired refresh token.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({'message': 'Logged out successfully.'}, status=status.HTTP_200_OK)


class MeAPIView(generics.RetrieveUpdateAPIView):
    """Retrieve or update the currently authenticated student's profile (supports avatar upload)."""

    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)
    parser_classes = (parsers.JSONParser, parsers.MultiPartParser, parsers.FormParser)

    def get_object(self):
        return self.request.user


class ChangePasswordAPIView(APIView):
    """Change password for the currently authenticated user."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        if not user.check_password(serializer.validated_data['old_password']):
            return Response(
                {'old_password': ['Current password is incorrect.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(serializer.validated_data['new_password'])
        user.save(update_fields=['password'])
        return Response({'message': 'Password updated successfully.'}, status=status.HTTP_200_OK)


# ==============================================================================
# Public Student Discovery, Profiles & Social Graph (/api/users/)
# ==============================================================================


class StudentListAPIView(generics.ListAPIView):
    """Discover students across campus with search and field/skill filters."""

    serializer_class = UserProfileDetailSerializer
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    search_fields = ('username', 'first_name', 'last_name', 'field_of_interest', 'department', 'bio')
    ordering_fields = ('date_joined', 'followers_count', 'posts_count', 'username')
    ordering = ('-followers_count', '-date_joined', 'id')

    def get_queryset(self):
        qs = _annotated_users_queryset(self.request.user)
        field = self.request.query_params.get('field')
        skill = self.request.query_params.get('skill')
        verified_only = self.request.query_params.get('verified')

        if field and field.lower() != 'all':
            qs = qs.filter(field_of_interest__iexact=field.strip())
        if skill:
            qs = qs.filter(skills__name__icontains=skill.strip()).distinct()
        if verified_only and verified_only.lower() in ('true', '1'):
            qs = qs.filter(campus_verified=True)
        return qs


class StudentDetailAPIView(generics.RetrieveAPIView):
    """Public student profile details with social counts (never leaks email)."""

    serializer_class = UserProfileDetailSerializer
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)

    def get_queryset(self):
        return _annotated_users_queryset(self.request.user)


class StudentFollowersAPIView(generics.ListAPIView):
    """List students following a given user."""

    serializer_class = UserProfileDetailSerializer
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)

    def get_queryset(self):
        user_id = self.kwargs['pk']
        get_object_or_404(User, pk=user_id)
        follower_ids = Follow.objects.filter(following_id=user_id).values_list(
            'follower_id', flat=True
        )
        return (
            _annotated_users_queryset(self.request.user)
            .filter(id__in=follower_ids)
            .order_by('username', 'id')
        )


class StudentFollowingAPIView(generics.ListAPIView):
    """List students that a given user is following."""

    serializer_class = UserProfileDetailSerializer
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)

    def get_queryset(self):
        user_id = self.kwargs['pk']
        get_object_or_404(User, pk=user_id)
        following_ids = Follow.objects.filter(follower_id=user_id).values_list(
            'following_id', flat=True
        )
        return (
            _annotated_users_queryset(self.request.user)
            .filter(id__in=following_ids)
            .order_by('username', 'id')
        )


class StudentPostsAPIView(generics.ListAPIView):
    """List achievement posts authored by a given student."""

    serializer_class = PostSerializer
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)

    def get_queryset(self):
        user_id = self.kwargs['pk']
        get_object_or_404(User, pk=user_id)
        qs = Post.objects.filter(user_id=user_id).select_related('user')
        if self.request.user.is_authenticated:
            qs = qs.annotate(
                is_liked_by_user=Exists(
                    Like.objects.filter(user=self.request.user, post_id=OuterRef('pk'))
                )
            )
        else:
            qs = qs.annotate(is_liked_by_user=Value(False, output_field=BooleanField()))
        return qs


class StudentAchievementsAPIView(generics.ListAPIView):
    """List milestone achievements for a given student."""

    serializer_class = AchievementSerializer
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)

    def get_queryset(self):
        user_id = self.kwargs['pk']
        get_object_or_404(User, pk=user_id)
        return Achievement.objects.filter(author_id=user_id).select_related('author')


class StudentSkillsAPIView(generics.ListAPIView):
    """List skills for a given student."""

    serializer_class = SkillSerializer
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)

    def get_queryset(self):
        user_id = self.kwargs['pk']
        get_object_or_404(User, pk=user_id)
        return Skill.objects.filter(user_id=user_id).select_related('user')


class FollowToggleAPIView(APIView):
    """Follow (POST) or unfollow (DELETE) another student."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request, pk: int):
        target = get_object_or_404(User, pk=pk)
        if target == request.user:
            return Response(
                {'detail': 'You cannot follow yourself.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        _, created = Follow.objects.get_or_create(follower=request.user, following=target)
        followers_count = Follow.objects.filter(following=target).count()
        return Response(
            {
                'is_following': True,
                'followers_count': followers_count,
                'message': 'Followed successfully.' if created else 'Already following.',
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request, pk: int):
        target = get_object_or_404(User, pk=pk)
        Follow.objects.filter(follower=request.user, following=target).delete()
        followers_count = Follow.objects.filter(following=target).count()
        return Response(
            {
                'is_following': False,
                'followers_count': followers_count,
                'message': 'Unfollowed successfully.',
            },
            status=status.HTTP_200_OK,
        )
