from django.contrib import admin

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


@admin.register(Engagement)
class EngagementAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'type', 'content_type', 'object_id', 'created_at')
    list_filter = ('type', 'created_at')
    search_fields = ('user__email', 'user__username', 'reaction', 'comment')


@admin.register(Like)
class LikeAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'post', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('user__username', 'post__title')
    readonly_fields = ('created_at',)


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'post', 'text', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('user__username', 'post__title', 'text')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(Follow)
class FollowAdmin(admin.ModelAdmin):
    list_display = ('id', 'follower', 'following', 'created_at')
    list_filter = ('created_at',)
    search_fields = ('follower__username', 'following__username')


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'category', 'organizer', 'start_at', 'is_published')
    list_filter = ('category', 'is_published', 'start_at')
    search_fields = ('title', 'description', 'location', 'organizer__username')


@admin.register(EventRegistration)
class EventRegistrationAdmin(admin.ModelAdmin):
    list_display = ('id', 'event', 'user', 'registered_at')
    list_filter = ('registered_at',)
    search_fields = ('event__title', 'user__username')


@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'name', 'category', 'level', 'endorsements')
    list_filter = ('category',)
    search_fields = ('user__username', 'name')


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('id', 'recipient', 'actor', 'notification_type', 'is_read', 'created_at')
    list_filter = ('notification_type', 'is_read', 'created_at')
    search_fields = ('recipient__username', 'message')
