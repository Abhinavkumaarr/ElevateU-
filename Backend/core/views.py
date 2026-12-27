import logging

from django.contrib.auth import get_user_model
from django.db import connection
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsOwnerOrReadOnly
from engagement.services import NotificationService
from .constants import CATEGORY_KEYS, LEADERBOARD_PERIOD_KEYS
from .models import Endorsement, UserFieldRanking
from .serializers import EndorsementSerializer, UserFieldRankingSerializer
from .services import calculate_all_rankings, get_scoring_weights

logger = logging.getLogger(__name__)
User = get_user_model()


def health(request):
    """Lightweight health check that verifies database connectivity."""
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        return JsonResponse({'status': 'ok', 'database': 'ok'}, status=200)
    except Exception:
        logger.exception('Health check failed')
        return JsonResponse({'status': 'error', 'database': 'unavailable'}, status=503)


class LeaderboardAPIView(generics.ListAPIView):
    """List leaderboard rankings for a given field and time period.

    Public-safe: NEVER exposes student email addresses.
    """

    serializer_class = UserFieldRankingSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def list(self, request, *args, **kwargs):
        field = request.query_params.get('field', 'all').strip().lower()
        period = request.query_params.get('period', 'all_time').strip().lower()
        raw_limit = request.query_params.get('limit')

        valid_fields = set(CATEGORY_KEYS) | {'all'}
        if field not in valid_fields:
            return Response(
                {'detail': f'Invalid field. Choose from: {", ".join(sorted(valid_fields))}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if period not in LEADERBOARD_PERIOD_KEYS:
            return Response(
                {'detail': f'Invalid period. Choose from: {", ".join(LEADERBOARD_PERIOD_KEYS)}.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        qs = (
            UserFieldRanking.objects.filter(field=field, period=period)
            .select_related('user')
            .order_by('rank', '-score')
        )

        if raw_limit is not None:
            try:
                limit = max(1, min(int(raw_limit), 100))
            except ValueError:
                return Response(
                    {'detail': 'limit must be a positive integer.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            qs = qs[:limit]
            serializer = self.get_serializer(qs, many=True)
            return Response(
                {
                    'field': field,
                    'period': period,
                    'weights': get_scoring_weights(),
                    'results': serializer.data,
                }
            )

        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            response = self.get_paginated_response(serializer.data)
            response.data['field'] = field
            response.data['period'] = period
            response.data['weights'] = get_scoring_weights()
            return response

        serializer = self.get_serializer(qs, many=True)
        return Response(
            {
                'field': field,
                'period': period,
                'weights': get_scoring_weights(),
                'results': serializer.data,
            }
        )


class UserLeaderboardsAPIView(APIView):
    """Get all rankings for a specific student (public-safe, no email)."""

    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get(self, request, user_id: int):
        user = get_object_or_404(User, pk=user_id)
        rankings = (
            UserFieldRanking.objects.filter(user=user)
            .select_related('user')
            .order_by('period', 'rank')
        )
        return Response(
            {
                'user_id': user.id,
                'username': user.username,
                'weights': get_scoring_weights(),
                'rankings': UserFieldRankingSerializer(
                    rankings, many=True, context={'request': request}
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class CalculateRankingsAPIView(APIView):
    """Admin-only endpoint to trigger a full leaderboard recalculation."""

    permission_classes = [permissions.IsAdminUser]

    def post(self, request):
        summary = calculate_all_rankings()
        return Response(
            {'message': 'Rankings calculated successfully.', **summary},
            status=status.HTTP_200_OK,
        )


class EndorsementListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = EndorsementSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = Endorsement.objects.select_related('endorser', 'endorsed_user').all()
        user_id = self.request.query_params.get('user_id')
        if user_id:
            try:
                qs = qs.filter(endorsed_user_id=int(user_id))
            except ValueError:
                return qs.none()
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        endorsed_user_id = serializer.validated_data['endorsed_user_id']
        skill = serializer.validated_data['skill']
        endorsed_user = get_object_or_404(User, pk=endorsed_user_id)

        if endorsed_user == request.user:
            return Response(
                {'detail': 'You cannot endorse yourself.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        endorsement, created = Endorsement.objects.get_or_create(
            endorser=request.user,
            endorsed_user=endorsed_user,
            skill=skill,
        )
        if not created:
            return Response(
                {'detail': 'Already endorsed this user for this skill.'},
                status=status.HTTP_409_CONFLICT,
            )

        NotificationService.create_notification(
            recipient=endorsed_user,
            actor=request.user,
            notification_type='endorsement',
            message=f'{request.user.full_name} endorsed you for "{skill}".',
        )

        return Response(
            EndorsementSerializer(endorsement, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class EndorsementDetailAPIView(generics.DestroyAPIView):
    serializer_class = EndorsementSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]
    queryset = Endorsement.objects.select_related('endorser', 'endorsed_user').all()
    owner_field = 'endorser'
