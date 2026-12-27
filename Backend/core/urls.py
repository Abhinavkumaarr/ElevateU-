from django.urls import path

from .views import (
    CalculateRankingsAPIView,
    EndorsementDetailAPIView,
    EndorsementListCreateAPIView,
    LeaderboardAPIView,
    UserLeaderboardsAPIView,
)

app_name = 'core'

urlpatterns = [
    path('leaderboard/', LeaderboardAPIView.as_view(), name='leaderboard'),
    path('leaderboard/user/<int:user_id>/', UserLeaderboardsAPIView.as_view(), name='user_leaderboards'),
    path('rankings/calculate/', CalculateRankingsAPIView.as_view(), name='calculate_rankings'),
    path('endorsements/', EndorsementListCreateAPIView.as_view(), name='endorsements'),
    path('endorsements/<int:pk>/', EndorsementDetailAPIView.as_view(), name='endorsement_detail'),
]
