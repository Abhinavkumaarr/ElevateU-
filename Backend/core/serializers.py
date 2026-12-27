from rest_framework import serializers

from users.serializers import UserPublicSerializer
from .models import Endorsement, UserFieldRanking


class UserFieldRankingSerializer(serializers.ModelSerializer):
    """Public-safe leaderboard ranking serializer (never leaks student email)."""

    user = UserPublicSerializer(read_only=True)

    class Meta:
        model = UserFieldRanking
        fields = (
            'id',
            'rank',
            'user',
            'field',
            'period',
            'score',
            'total_likes',
            'total_comments',
            'total_follows',
            'updated_at',
        )
        read_only_fields = fields


class EndorsementSerializer(serializers.ModelSerializer):
    endorser = UserPublicSerializer(read_only=True)
    endorsed_user = UserPublicSerializer(read_only=True)
    endorsed_user_id = serializers.IntegerField(write_only=True, required=True)

    class Meta:
        model = Endorsement
        fields = ('id', 'endorser', 'endorsed_user', 'endorsed_user_id', 'skill', 'created_at')
        read_only_fields = ('id', 'endorser', 'endorsed_user', 'created_at')

    def validate_skill(self, value):
        cleaned = (value or '').strip()
        if not cleaned:
            raise serializers.ValidationError('Skill is required.')
        return cleaned
