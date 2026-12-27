"""Service layer for events, skills, and notifications."""

from django.db import transaction
from django.db.models import F
from django.utils import timezone

from .models import Event, EventRegistration, Notification, Skill


class EventService:
    @staticmethod
    def is_event_live(event: Event) -> bool:
        now = timezone.now()
        return event.start_at <= now and (event.end_at is None or now <= event.end_at)

    @staticmethod
    def register_user(event: Event, user) -> tuple[EventRegistration | None, bool, str]:
        if event.capacity is not None:
            current = event.registrations.count()
            already = event.registrations.filter(user=user).exists()
            if not already and current >= event.capacity:
                return None, False, 'Event has reached maximum capacity.'
        obj, created = EventRegistration.objects.get_or_create(event=event, user=user)
        return obj, created, 'Registered successfully.' if created else 'Already registered.'


class SkillService:
    @staticmethod
    def endorse_skill(skill: Skill, delta: int = 1) -> Skill:
        with transaction.atomic():
            if delta >= 0:
                Skill.objects.filter(pk=skill.pk).update(endorsements=F('endorsements') + delta)
            else:
                Skill.objects.filter(pk=skill.pk, endorsements__gt=0).update(
                    endorsements=F('endorsements') + delta
                )
            skill.refresh_from_db(fields=['endorsements'])
        return skill


class NotificationService:
    @staticmethod
    def create_notification(
        *,
        recipient,
        notification_type: str,
        message: str,
        actor=None,
        target_post=None,
        target_event=None,
    ) -> Notification | None:
        if actor is not None and recipient == actor:
            return None
        return Notification.objects.create(
            recipient=recipient,
            actor=actor,
            notification_type=notification_type,
            message=message[:280],
            target_post=target_post,
            target_event=target_event,
        )
