import logging

from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .models import Comment, EventRegistration, Follow, Like
from .services import NotificationService

logger = logging.getLogger(__name__)


def _sync_post_like_count(post) -> None:
    count = Like.objects.filter(post_id=post.pk).count()
    post.__class__.objects.filter(pk=post.pk).update(like_count=count)


def _sync_post_comment_count(post) -> None:
    count = Comment.objects.filter(post_id=post.pk).count()
    post.__class__.objects.filter(pk=post.pk).update(comment_count=count)


@receiver(post_save, sender=Like)
def handle_like_saved(sender, instance, created, **kwargs):
    if created:
        _sync_post_like_count(instance.post)
        try:
            NotificationService.create_notification(
                recipient=instance.post.user,
                actor=instance.user,
                notification_type='like',
                message=f'{instance.user.full_name} liked your post "{instance.post.title}".',
                target_post=instance.post,
            )
        except Exception:
            logger.exception('Failed to create like notification for like_id=%s', instance.pk)


@receiver(post_delete, sender=Like)
def handle_like_deleted(sender, instance, **kwargs):
    _sync_post_like_count(instance.post)


@receiver(post_save, sender=Comment)
def handle_comment_saved(sender, instance, created, **kwargs):
    if created:
        _sync_post_comment_count(instance.post)
        try:
            NotificationService.create_notification(
                recipient=instance.post.user,
                actor=instance.user,
                notification_type='comment',
                message=f'{instance.user.full_name} commented on "{instance.post.title}".',
                target_post=instance.post,
            )
        except Exception:
            logger.exception('Failed to create comment notification for comment_id=%s', instance.pk)


@receiver(post_delete, sender=Comment)
def handle_comment_deleted(sender, instance, **kwargs):
    _sync_post_comment_count(instance.post)


@receiver(post_save, sender=Follow)
def handle_follow_saved(sender, instance, created, **kwargs):
    if created:
        try:
            NotificationService.create_notification(
                recipient=instance.following,
                actor=instance.follower,
                notification_type='follow',
                message=f'{instance.follower.full_name} started following you.',
            )
        except Exception:
            logger.exception('Failed to create follow notification for follow_id=%s', instance.pk)


@receiver(post_save, sender=EventRegistration)
def handle_event_registration_saved(sender, instance, created, **kwargs):
    if created:
        try:
            NotificationService.create_notification(
                recipient=instance.event.organizer,
                actor=instance.user,
                notification_type='event',
                message=f'{instance.user.full_name} registered for "{instance.event.title}".',
                target_event=instance.event,
            )
        except Exception:
            logger.exception(
                'Failed to create event notification for registration_id=%s', instance.pk
            )
