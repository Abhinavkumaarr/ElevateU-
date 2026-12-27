from rest_framework import serializers

from core.constants import CATEGORY_KEYS
from core.validators import validate_post_image
from users.serializers import UserPublicSerializer, build_file_url
from .models import Achievement, Post


class PostSerializer(serializers.ModelSerializer):
    # Public-safe author summary (never leaks student email)
    user = UserPublicSerializer(read_only=True)
    is_liked_by_user = serializers.BooleanField(read_only=True, default=False)
    image_file = serializers.ImageField(
        required=False,
        allow_null=True,
        write_only=True,
        validators=[validate_post_image],
    )
    image_url = serializers.URLField(source='image', required=False, allow_blank=True, allow_null=True, write_only=True)

    class Meta:
        model = Post
        fields = (
            'id',
            'user',
            'title',
            'description',
            'category',
            'image',
            'image_url',
            'image_file',
            'created_at',
            'updated_at',
            'like_count',
            'comment_count',
            'is_liked_by_user',
        )
        read_only_fields = ('id', 'user', 'created_at', 'updated_at', 'like_count', 'comment_count', 'is_liked_by_user')

    def validate_image(self, value):
        if value and not value.startswith(('http://', 'https://')):
            raise serializers.ValidationError('Image URL must use http:// or https://.')
        return value

    def validate_image_url(self, value):
        if value and not value.startswith(('http://', 'https://')):
            raise serializers.ValidationError('Image URL must use http:// or https://.')
        return value

    def validate_category(self, value):
        cleaned = (value or '').strip().lower()
        if not cleaned:
            return 'other'
        if cleaned not in CATEGORY_KEYS:
            raise serializers.ValidationError(
                f'Invalid category. Choose one of: {", ".join(CATEGORY_KEYS)}.'
            )
        return cleaned

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Prefer uploaded image_file URL; fall back to external image URL
        uploaded_url = build_file_url(self.context.get('request'), instance.image_file)
        if uploaded_url:
            data['image'] = uploaded_url
        return data


class AchievementSerializer(serializers.ModelSerializer):
    author = UserPublicSerializer(read_only=True)

    class Meta:
        model = Achievement
        fields = (
            'id',
            'author',
            'title',
            'description',
            'category',
            'date_achieved',
            'proof_url',
            'created_at',
        )
        read_only_fields = ('id', 'author', 'created_at')

    def validate_proof_url(self, value):
        if value and not value.startswith(('http://', 'https://')):
            raise serializers.ValidationError('Proof URL must use http:// or https://.')
        return value
