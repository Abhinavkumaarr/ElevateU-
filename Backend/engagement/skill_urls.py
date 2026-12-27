from django.urls import path

from .views import SkillDetailAPIView, SkillEndorseToggleAPIView, SkillListCreateAPIView

app_name = 'skills'

urlpatterns = [
    path('', SkillListCreateAPIView.as_view(), name='list_create'),
    path('<int:pk>/', SkillDetailAPIView.as_view(), name='detail'),
    path('<int:pk>/endorse/', SkillEndorseToggleAPIView.as_view(), name='endorse'),
]
