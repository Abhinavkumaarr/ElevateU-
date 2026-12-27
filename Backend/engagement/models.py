from django.conf import settings
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import F, Q

from core.constants import CATEGORY_CHOICES
from core.validators import validate_post_image


class Engagement(models.Model):
    """Legacy generic engagement record preserved for migration compatibility."""

    LIKE = 'like'
    COMMENT = 'comment'
    REACTION = 'reaction'

    TYPE_CHOICES = [
        (LIKE, 'Like'),
        (COMMENT, 'Comment'),
        (REACTION, 'Reaction'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='engagements',
    )
    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    object_id = models.PositiveIntegerField()
    content_object = GenericForeignKey('content_type', 'object_id')

    type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    comment = models.TextField(blank=True, null=True)
    reaction = models.CharField(max_length=30, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user']),
            models.Index(fields=['content_type', 'object_id']),
        ]

    def __str__(self):
        return f'{self.user.username} {self.type} -> {self.content_type}#{self.object_id}'


class Like(models.Model):
    """Like on an achievement Post."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='likes',
    )
    post = models.ForeignKey(
        'posts.Post',
        on_delete=models.CASCADE,
        related_name='likes',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'post')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['post', 'user']),
        ]

    def __str__(self):
        return f'{self.user.username} likes post#{self.post_id}'


class Comment(models.Model):
    """Comment on an achievement Post."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='comments',
    )
    post = models.ForeignKey(
        'posts.Post',
        on_delete=models.CASCADE,
        related_name='comments',
    )
    text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True, null=True)

    class Meta:
        ordering = ['created_at']
        indexes = [
            models.Index(fields=['post', 'created_at']),
        ]

    def __str__(self):
        return f'Comment by {self.user.username} on post#{self.post_id}'


class Follow(models.Model):
    """Student-to-student follow relationship."""

    follower = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='following',
    )
    following = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='followers',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('follower', 'following')
        indexes = [
            models.Index(fields=['follower', 'created_at']),
            models.Index(fields=['following', 'created_at']),
        ]
        constraints = [
            models.CheckConstraint(
                condition=~Q(follower=F('following')),
                name='prevent_self_follow',
            )
        ]

    def __str__(self):
        return f'{self.follower.username} -> {self.following.username}'


class Event(models.Model):
    """University event or campus activity."""

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=32, choices=CATEGORY_CHOICES, default='other', db_index=True)
    organizer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='organized_events',
    )
    start_at = models.DateTimeField(db_index=True)
    end_at = models.DateTimeField(null=True, blank=True)
    location = models.CharField(max_length=255, blank=True)
    capacity = models.PositiveIntegerField(null=True, blank=True)
    image_url = models.URLField(blank=True, null=True)
    image_file = models.ImageField(
        upload_to='events/%Y/%m/',
        blank=True,
        null=True,
        validators=[validate_post_image],
    )
    is_published = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['start_at']
        indexes = [
            models.Index(fields=['is_published', 'start_at']),
            models.Index(fields=['category', 'start_at']),
        ]

    def __str__(self):
        return self.title


class EventRegistration(models.Model):
    """Student RSVP/registration for a university event."""

    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name='registrations',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='event_registrations',
    )
    registered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('event', 'user')
        ordering = ['-registered_at']

    def __str__(self):
        return f'{self.user.username} -> {self.event.title}'


class SkillCategory(models.TextChoices):
    TECHNICAL = 'technical', 'Technical'
    SOFT = 'soft', 'Soft Skills'
    CREATIVE = 'creative', 'Creative'
    ACADEMIC = 'academic', 'Academic'
    LEADERSHIP = 'leadership', 'Leadership'


class Skill(models.Model):
    """A student skill with self-rated proficiency and peer endorsement count."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='skills',
    )
    name = models.CharField(max_length=120)
    category = models.CharField(
        max_length=32,
        choices=SkillCategory.choices,
        default=SkillCategory.TECHNICAL,
    )
    level = models.PositiveSmallIntegerField(
        default=1,
        validators=[MinValueValidator(1), MaxValueValidator(10)],
    )
    endorsements = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'name')
        ordering = ['-endorsements', '-level', 'name']
        indexes = [
            models.Index(fields=['name']),
            models.Index(fields=['user', 'name']),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(level__gte=1) & Q(level__lte=10),
                name='skill_level_between_1_and_10',
            )
        ]

    def __str__(self):
        return f'{self.user.username} - {self.name} (lvl {self.level})'


class Notification(models.Model):
    """In-app notification for social and campus activity."""

    TYPE_CHOICES = [
        ('like', 'Like'),
        ('comment', 'Comment'),
        ('follow', 'Follow'),
        ('endorsement', 'Endorsement'),
        ('event', 'Event'),
        ('system', 'System'),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications_sent',
    )
    notification_type = models.CharField(max_length=20, choices=TYPE_CHOICES, db_index=True)
    message = models.CharField(max_length=280)
    target_post = models.ForeignKey(
        'posts.Post',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications',
    )
    target_event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='notifications',
    )
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['recipient', 'is_read', '-created_at']),
        ]

    def __str__(self):
        return f'Notification({self.notification_type}) -> {self.recipient.username}'
