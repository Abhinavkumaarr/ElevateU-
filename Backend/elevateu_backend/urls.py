"""URL configuration for ElevateU backend."""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from core.views import health

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', health, name='health'),

    # Core Auth & Profiles
    path('api/auth/', include('users.urls')),
    path('api/users/', include('users.profile_urls')),

    # Content & Portfolio
    path('api/posts/', include('posts.urls')),
    path('api/achievements/', include('posts.achievement_urls')),

    # Social, Events, Skills, Notifications
    path('api/comments/', include('engagement.comment_urls')),
    path('api/events/', include('engagement.event_urls')),
    path('api/skills/', include('engagement.skill_urls')),
    path('api/notifications/', include('engagement.notification_urls')),
    path('api/engagement/', include('engagement.urls')),

    # Leaderboard & Endorsements
    path('api/', include('core.urls')),

    # OpenAPI schema & interactive docs
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
