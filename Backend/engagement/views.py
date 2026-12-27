from django.contrib.contenttypes.models import ContentType
from django.db.models import BooleanField, Count, Exists, OuterRef, Value
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, parsers, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from core.models import Endorsement
from core.permissions import IsOrganizerOrAdminOrReadOnly, IsOwnerOrReadOnly
from .models import (
    Comment,
    Engagement,
    Event,
    EventRegistration,
    Notification,
    Skill,
)
from .serializers import (
    CommentSerializer,
    EngagementSerializer,
    EventRegistrationSerializer,
    EventSerializer,
    NotificationSerializer,
    SkillSerializer,
)
from .services import EventService, NotificationService, SkillService


# ==============================================================================
# Legacy Generic Engagement Endpoints (preserved for compatibility)
# ==============================================================================


class EngagementListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = EngagementSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = Engagement.objects.select_related('user', 'content_type').all()
        ct = self.request.query_params.get('content_type')
        obj_id = self.request.query_params.get('object_id')
        if ct and obj_id:
            try:
                content_type = ContentType.objects.get(model=ct.lower())
                qs = qs.filter(content_type=content_type, object_id=int(obj_id))
            except (ContentType.DoesNotExist, ValueError):
                return Engagement.objects.none()
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class EngagementDetailAPIView(generics.RetrieveDestroyAPIView):
    serializer_class = EngagementSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    queryset = Engagement.objects.select_related('user', 'content_type').all()
    owner_field = 'user'


# ==============================================================================
# Comments Detail (/api/comments/<id>/)
# ==============================================================================


class CommentDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    queryset = Comment.objects.select_related('user', 'post').all()
    owner_field = 'user'


# ==============================================================================
# Events (/api/events/)
# ==============================================================================


def _annotated_events(request_user):
    qs = Event.objects.select_related('organizer').annotate(
        attendees_count=Count('registrations', distinct=True)
    )
    if request_user and request_user.is_authenticated:
        qs = qs.annotate(
            is_registered=Exists(
                EventRegistration.objects.filter(event_id=OuterRef('pk'), user=request_user)
            )
        )
    else:
        qs = qs.annotate(is_registered=Value(False, output_field=BooleanField()))
    return qs


class EventListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = EventSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    parser_classes = [parsers.JSONParser, parsers.MultiPartParser, parsers.FormParser]
    search_fields = ['title', 'description', 'location', 'category']
    ordering_fields = ['start_at', 'created_at', 'attendees_count']
    ordering = ['start_at']

    def get_queryset(self):
        qs = _annotated_events(self.request.user).filter(is_published=True)
        category = self.request.query_params.get('category')
        scope = self.request.query_params.get('scope')
        if category and category.lower() != 'all':
            qs = qs.filter(category__iexact=category.strip())
        now = timezone.now()
        if scope == 'upcoming':
            qs = qs.filter(start_at__gte=now)
        elif scope == 'past':
            qs = qs.filter(start_at__lt=now).order_by('-start_at')
        return qs

    def perform_create(self, serializer):
        serializer.save(organizer=self.request.user)


class EventDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = EventSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOrganizerOrAdminOrReadOnly]
    parser_classes = [parsers.JSONParser, parsers.MultiPartParser, parsers.FormParser]

    def get_queryset(self):
        return _annotated_events(self.request.user)


class EventRegisterToggleAPIView(APIView):
    """Register (POST) or cancel registration (DELETE) for an event."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: int):
        event = get_object_or_404(Event, pk=pk, is_published=True)
        reg, created, message = EventService.register_user(event, request.user)
        if reg is None:
            return Response({'detail': message}, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            {
                'event_id': event.id,
                'is_registered': True,
                'attendees_count': event.registrations.count(),
                'message': message,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request, pk: int):
        event = get_object_or_404(Event, pk=pk)
        EventRegistration.objects.filter(event=event, user=request.user).delete()
        return Response(
            {
                'event_id': event.id,
                'is_registered': False,
                'attendees_count': event.registrations.count(),
                'message': 'Registration cancelled.',
            },
            status=status.HTTP_200_OK,
        )


class MyEventRegistrationsAPIView(generics.ListAPIView):
    serializer_class = EventRegistrationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return EventRegistration.objects.filter(user=self.request.user).select_related(
            'event', 'event__organizer', 'user'
        )


# ==============================================================================
# Skills (/api/skills/)
# ==============================================================================


class SkillListCreateAPIView(generics.ListCreateAPIView):
    serializer_class = SkillSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    search_fields = ['name', 'category', 'user__username']
    ordering_fields = ['endorsements', 'level', 'name']

    def get_queryset(self):
        qs = Skill.objects.select_related('user').all()
        user_id = self.request.query_params.get('user')
        mine = self.request.query_params.get('mine')
        if user_id:
            try:
                qs = qs.filter(user_id=int(user_id))
            except ValueError:
                return qs.none()
        if mine and mine.lower() in ('true', '1') and self.request.user.is_authenticated:
            qs = qs.filter(user=self.request.user)
        return qs

    def perform_create(self, serializer):
        name = serializer.validated_data['name']
        if Skill.objects.filter(user=self.request.user, name__iexact=name).exists():
            from rest_framework.exceptions import ValidationError
            raise ValidationError({'name': 'You already have this skill listed.'})
        serializer.save(user=self.request.user)


class SkillDetailAPIView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = SkillSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    queryset = Skill.objects.select_related('user').all()
    owner_field = 'user'


class SkillEndorseToggleAPIView(APIView):
    """Endorse (POST) or remove endorsement (DELETE) for another student's skill."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: int):
        skill = get_object_or_404(Skill.objects.select_related('user'), pk=pk)
        if skill.user == request.user:
            return Response(
                {'detail': 'You cannot endorse your own skill.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        _, created = Endorsement.objects.get_or_create(
            endorser=request.user,
            endorsed_user=skill.user,
            skill=skill.name,
        )
        if created:
            SkillService.endorse_skill(skill, delta=1)
            NotificationService.create_notification(
                recipient=skill.user,
                actor=request.user,
                notification_type='endorsement',
                message=f'{request.user.full_name} endorsed your skill "{skill.name}".',
            )
        return Response(
            {
                'skill_id': skill.id,
                'endorsements': skill.endorsements,
                'message': 'Skill endorsed.' if created else 'Already endorsed.',
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )

    def delete(self, request, pk: int):
        skill = get_object_or_404(Skill.objects.select_related('user'), pk=pk)
        deleted, _ = Endorsement.objects.filter(
            endorser=request.user,
            endorsed_user=skill.user,
            skill=skill.name,
        ).delete()
        if deleted:
            SkillService.endorse_skill(skill, delta=-1)
        return Response(
            {
                'skill_id': skill.id,
                'endorsements': skill.endorsements,
                'message': 'Endorsement removed.' if deleted else 'No endorsement found.',
            },
            status=status.HTTP_200_OK,
        )


# ==============================================================================
# Notifications (/api/notifications/)
# ==============================================================================


class NotificationListAPIView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Notification.objects.filter(recipient=self.request.user).select_related('actor')
        unread = self.request.query_params.get('unread')
        if unread and unread.lower() in ('true', '1'):
            qs = qs.filter(is_read=False)
        return qs


class NotificationUnreadCountAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        count = Notification.objects.filter(recipient=request.user, is_read=False).count()
        return Response({'unread_count': count}, status=status.HTTP_200_OK)


class NotificationMarkReadAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: int):
        notification = get_object_or_404(Notification, pk=pk, recipient=request.user)
        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=['is_read'])
        return Response({'id': notification.id, 'is_read': True}, status=status.HTTP_200_OK)


class NotificationMarkAllReadAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        updated = Notification.objects.filter(recipient=request.user, is_read=False).update(
            is_read=True
        )
        return Response({'marked_read': updated}, status=status.HTTP_200_OK)
