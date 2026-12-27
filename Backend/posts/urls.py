from django.urls import path

from .views import (
    PostCommentListCreateAPIView,
    PostDetailAPIView,
    PostLikeAPIView,
    PostListCreateAPIView,
)

app_name = 'posts'

urlpatterns = [
    path('', PostListCreateAPIView.as_view(), name='list_create'),
    path('<int:pk>/', PostDetailAPIView.as_view(), name='detail'),
    path('<int:pk>/like/', PostLikeAPIView.as_view(), name='like'),
    path('<int:pk>/comments/', PostCommentListCreateAPIView.as_view(), name='comments'),
]
