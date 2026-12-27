from django.urls import path

from .views import AchievementDetailAPIView, AchievementListCreateAPIView

app_name = 'achievements'

urlpatterns = [
    path('', AchievementListCreateAPIView.as_view(), name='list_create'),
    path('<int:pk>/', AchievementDetailAPIView.as_view(), name='detail'),
]
