from django.urls import path

from .views import (
    EventDetailAPIView,
    EventListCreateAPIView,
    EventRegisterToggleAPIView,
    MyEventRegistrationsAPIView,
)

app_name = 'events'

urlpatterns = [
    path('', EventListCreateAPIView.as_view(), name='list_create'),
    path('my-registrations/', MyEventRegistrationsAPIView.as_view(), name='my_registrations'),
    path('<int:pk>/', EventDetailAPIView.as_view(), name='detail'),
    path('<int:pk>/register/', EventRegisterToggleAPIView.as_view(), name='register'),
]
