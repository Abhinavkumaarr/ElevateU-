from django.urls import path

from .views import (
    NotificationListAPIView,
    NotificationMarkAllReadAPIView,
    NotificationMarkReadAPIView,
    NotificationUnreadCountAPIView,
)

app_name = 'notifications'

urlpatterns = [
    path('', NotificationListAPIView.as_view(), name='list'),
    path('unread-count/', NotificationUnreadCountAPIView.as_view(), name='unread_count'),
    path('read-all/', NotificationMarkAllReadAPIView.as_view(), name='read_all'),
    path('<int:pk>/read/', NotificationMarkReadAPIView.as_view(), name='mark_read'),
]
