from django.contrib.contenttypes.models import ContentType
from rest_framework import serializers

from core.validators import validate_post_image
from users.serializers import UserPublicSerializer, build_file_url
from .models import (
    Comment,
    Engagement,
    Event,
    EventRegistration,
    Follow,
    Like,
    Notification,
    Skill,
)


class EngagementSerializer(serializers.ModelSerializer):
    content_type = serializers.SlugRelatedField(
        slug_field='model',
        queryset=ContentType.objects.all(),
    )

    class Meta:
        model = Engagement
        fields = ('id', 'user', 'content_type', 'object_id', 'type', 'comment', 'reaction', 'created_at')
        read_only_fields = ('id', 'user', 'created_at')

    def validate(self, attrs):
        engagement_type = attrs.get('type')
        if engagement_type == Engagement.COMMENT and not attrs.get('comment'):
            raise serializers.ValidationError({'comment': 'Comment text is required for comment engagements.'})
        if engagement_type == Engagement.REACTION and not attrs.get('reaction'):
            raise serializers.ValidationError({'reaction': 'Reaction label is required for reaction engagements.'})
        return attrs


class LikeSerializer(serializers.ModelSerializer):
    user = UserPublicSerializer(read_only=True)

    class Meta:
        model = Like
        fields = ('id', 'user', 'post', 'created_at')
        read_only_fields = ('id', 'user', 'created_at')


class CommentSerializer(serializers.ModelSerializer):
    user = UserPublicSerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ('id', 'user', 'post', 'text', 'created_at', 'updated_at')
        read_only_fields = ('id', 'user', 'post', 'created_at', 'updated_at')

    def validate_text(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Comment cannot be empty.')
        if len(cleaned) > 1500:
            raise serializers.ValidationError('Comment cannot exceed 1500 characters.')
        return cleaned


class FollowSerializer(serializers.ModelSerializer):
    follower = UserPublicSerializer(read_only=True)
    following = UserPublicSerializer(read_only=True)

    class Meta:
        model = Follow
        fields = ('id', 'follower', 'following', 'created_at')
        read_only_fields = ('id', 'follower', 'following', 'created_at')


class EventSerializer(serializers.ModelSerializer):
    organizer = UserPublicSerializer(read_only=True)
    attendees_count = serializers.IntegerField(read_only=True, default=0)
    is_registered = serializers.BooleanField(read_only=True, default=False)
    image_file = serializers.ImageField(
        required=False,
        allow_null=True,
        write_only=True,
        validators=[validate_post_image],
    )
    image = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = (
            'id',
            'title',
            'description',
            'category',
            'organizer',
            'start_at',
            'end_at',
            'location',
            'capacity',
            'image',
            'image_url',
            'image_file',
            'is_published',
            'attendees_count',
            'is_registered',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'organizer',
            'attendees_count',
            'is_registered',
            'created_at',
            'updated_at',
        )

    def get_image(self, obj) -> str | None:
        uploaded = build_file_url(self.context.get('request'), obj.image_file)
        return uploaded or obj.image_url or None

    def validate(self, attrs):
        start_at = attrs.get('start_at') or getattr(self.instance, 'start_at', None)
        end_at = attrs.get('end_at')
        if start_at and end_at and end_at < start_at:
            raise serializers.ValidationError({'end_at': 'End time must be after start time.'})
        image_url = attrs.get('image_url')
        if image_url and not image_url.startswith(('http://', 'https://')):
            raise serializers.ValidationError({'image_url': 'Image URL must use http:// or https://.'})
        return attrs


class EventRegistrationSerializer(serializers.ModelSerializer):
    event = EventSerializer(read_only=True)
    user = UserPublicSerializer(read_only=True)

    class Meta:
        model = EventRegistration
        fields = ('id', 'event', 'user', 'registered_at')
        read_only_fields = fields


class SkillSerializer(serializers.ModelSerializer):
    user = UserPublicSerializer(read_only=True)

    class Meta:
        model = Skill
        fields = (
            'id',
            'user',
            'name',
            'category',
            'level',
            'endorsements',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'user', 'endorsements', 'created_at', 'updated_at')

    def validate_name(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Skill name is required.')
        return cleaned

    def validate_level(self, value):
        if not 1 <= value <= 10:
            raise serializers.ValidationError('Skill level must be between 1 and 10.')
        return value


class NotificationSerializer(serializers.ModelSerializer):
    actor = UserPublicSerializer(read_only=True)

    class Meta:
        model = Notification
        fields = (
            'id',
            'actor',
            'notification_type',
            'message',
            'target_post',
            'target_event',
            'is_read',
            'created_at',
        )
        read_only_fields = fields
