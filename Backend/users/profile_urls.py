from django.urls import path

from .views import (
    FollowToggleAPIView,
    StudentAchievementsAPIView,
    StudentDetailAPIView,
    StudentFollowersAPIView,
    StudentFollowingAPIView,
    StudentListAPIView,
    StudentPostsAPIView,
    StudentSkillsAPIView,
)

app_name = 'user_profiles'

urlpatterns = [
    path('', StudentListAPIView.as_view(), name='student_list'),
    path('<int:pk>/', StudentDetailAPIView.as_view(), name='student_detail'),
    path('<int:pk>/followers/', StudentFollowersAPIView.as_view(), name='student_followers'),
    path('<int:pk>/following/', StudentFollowingAPIView.as_view(), name='student_following'),
    path('<int:pk>/posts/', StudentPostsAPIView.as_view(), name='student_posts'),
    path('<int:pk>/achievements/', StudentAchievementsAPIView.as_view(), name='student_achievements'),
    path('<int:pk>/skills/', StudentSkillsAPIView.as_view(), name='student_skills'),
    path('<int:pk>/follow/', FollowToggleAPIView.as_view(), name='student_follow'),
]
