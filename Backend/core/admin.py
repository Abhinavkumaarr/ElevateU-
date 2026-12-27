from django.contrib import admin

from .models import Endorsement, UserFieldRanking


@admin.register(UserFieldRanking)
class UserFieldRankingAdmin(admin.ModelAdmin):
    list_display = ('rank', 'user', 'field', 'period', 'score', 'total_likes', 'total_comments', 'total_follows', 'updated_at')
    list_filter = ('field', 'period')
    search_fields = ('user__username',)
    ordering = ('field', 'period', 'rank')


@admin.register(Endorsement)
class EndorsementAdmin(admin.ModelAdmin):
    list_display = ('id', 'endorser', 'endorsed_user', 'skill', 'created_at')
    search_fields = ('endorser__username', 'endorsed_user__username', 'skill')
