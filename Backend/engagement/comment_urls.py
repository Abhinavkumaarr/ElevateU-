from django.urls import path

from .views import CommentDetailAPIView

app_name = 'comments'

urlpatterns = [
    path('<int:pk>/', CommentDetailAPIView.as_view(), name='detail'),
]
