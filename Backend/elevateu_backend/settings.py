"""
Django settings for ElevateU backend.

Single environment-driven settings module supporting:
- Local development (SQLite, console email, local media storage, DEBUG=True)
- Production (PostgreSQL via DATABASE_URL, SMTP email, optional S3/R2 media, DEBUG=False)
"""

import os
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

try:
    import environ
except ImportError:
    environ = None

try:
    import dj_database_url
except ImportError:
    dj_database_url = None

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Load .env file if django-environ is installed
if environ is not None:
    env = environ.Env()
    for env_path in (BASE_DIR / '.env', BASE_DIR.parent / '.env'):
        if env_path.exists():
            environ.Env.read_env(str(env_path), overwrite=False)
else:
    env = None


def get_env(key: str, default: str = '') -> str:
    return os.getenv(key, default)


def get_env_bool(key: str, default: bool = False) -> bool:
    val = os.getenv(key)
    if val is None:
        return default
    return val.strip().lower() in ('1', 'true', 'yes', 'on')


def get_env_int(key: str, default: int) -> int:
    val = os.getenv(key)
    if val is None or not val.strip():
        return default
    return int(val.strip())


def get_env_list(key: str, default: str = '') -> list[str]:
    raw = os.getenv(key, default)
    return [item.strip() for item in raw.split(',') if item.strip()]


# Environment & Security
ENVIRONMENT = get_env('ENVIRONMENT', 'development').strip().lower()
IS_PRODUCTION = ENVIRONMENT == 'production'

DEBUG = get_env_bool('DEBUG', default=not IS_PRODUCTION)

SECRET_KEY = get_env('SECRET_KEY') or get_env('DJANGO_SECRET_KEY')
if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = 'django-insecure-local-dev-only-change-in-production'
    else:
        raise ImproperlyConfigured(
            'SECRET_KEY (or DJANGO_SECRET_KEY) environment variable must be set when DEBUG=False.'
        )

ALLOWED_HOSTS = get_env_list(
    'ALLOWED_HOSTS',
    'localhost,127.0.0.1,0.0.0.0' if DEBUG else '',
)

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third-party apps
    'rest_framework',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'django_filters',
    'drf_spectacular',

    # Local apps
    'core',
    'users',
    'posts',
    'engagement',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'elevateu_backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'elevateu_backend.wsgi.application'
ASGI_APPLICATION = 'elevateu_backend.asgi.application'

# Database (PostgreSQL via DATABASE_URL in prod, SQLite fallback in dev)
DATABASE_URL = get_env('DATABASE_URL')
if DATABASE_URL:
    if dj_database_url is not None:
        DATABASES = {
            'default': dj_database_url.parse(
                DATABASE_URL,
                conn_max_age=get_env_int('DB_CONN_MAX_AGE', 600),
                ssl_require=get_env_bool('DB_SSL_REQUIRE', default=IS_PRODUCTION),
            )
        }
    else:
        raise ImproperlyConfigured(
            'dj-database-url is required when DATABASE_URL is configured.'
        )
elif get_env('DB_NAME') or get_env('DATABASE_NAME'):
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': get_env('DB_NAME') or get_env('DATABASE_NAME'),
            'USER': get_env('DB_USER') or get_env('DATABASE_USER'),
            'PASSWORD': get_env('DB_PASSWORD') or get_env('DATABASE_PASSWORD'),
            'HOST': get_env('DB_HOST') or get_env('DATABASE_HOST', 'localhost'),
            'PORT': get_env('DB_PORT') or get_env('DATABASE_PORT', '5432'),
            'CONN_MAX_AGE': get_env_int('DB_CONN_MAX_AGE', 600),
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

# Custom User Model
AUTH_USER_MODEL = 'users.CustomUser'

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 8}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# Static & Media Files
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

AWS_STORAGE_BUCKET_NAME = get_env('AWS_STORAGE_BUCKET_NAME') or get_env('AWS_S3_BUCKET')
AWS_S3_REGION_NAME = get_env('AWS_S3_REGION_NAME') or get_env('AWS_S3_REGION', 'ap-south-1')
AWS_S3_ENDPOINT_URL = get_env('AWS_S3_ENDPOINT_URL').rstrip('/') or None

# Normalize custom domain to bare hostname (strip scheme and trailing path/slashes)
_raw_custom_domain = get_env('AWS_S3_CUSTOM_DOMAIN').strip()
if _raw_custom_domain.startswith(('https://', 'http://')):
    _raw_custom_domain = _raw_custom_domain.split('://', 1)[1]
_raw_custom_domain = _raw_custom_domain.split('/', 1)[0].strip()
AWS_S3_CUSTOM_DOMAIN = _raw_custom_domain or None

if AWS_STORAGE_BUCKET_NAME:
    _s3_options = {
        'bucket_name': AWS_STORAGE_BUCKET_NAME,
        'region_name': AWS_S3_REGION_NAME,
        'endpoint_url': AWS_S3_ENDPOINT_URL,
        'custom_domain': AWS_S3_CUSTOM_DOMAIN,
        'querystring_auth': get_env_bool('AWS_S3_QUERYSTRING_AUTH', default=False),
        'location': 'media',
    }
    STORAGES = {
        'default': {
            'BACKEND': 'storages.backends.s3.S3Storage',
            'OPTIONS': _s3_options,
        },
        'staticfiles': {
            'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage',
        },
    }
    if AWS_S3_CUSTOM_DOMAIN:
        MEDIA_URL = f'https://{AWS_S3_CUSTOM_DOMAIN}/media/'
    elif AWS_S3_ENDPOINT_URL:
        # S3-compatible endpoint (e.g. Cloudflare R2, MinIO) — avoid incorrect amazonaws.com URL
        MEDIA_URL = f'{AWS_S3_ENDPOINT_URL}/{AWS_STORAGE_BUCKET_NAME}/media/'
    else:
        MEDIA_URL = f'https://{AWS_STORAGE_BUCKET_NAME}.s3.{AWS_S3_REGION_NAME}.amazonaws.com/media/'
else:
    STORAGES = {
        'default': {
            'BACKEND': 'django.core.files.storage.FileSystemStorage',
        },
        'staticfiles': {
            'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'
            if not DEBUG
            else 'django.contrib.staticfiles.storage.StaticFilesStorage',
        },
    }

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# CORS & CSRF
CORS_ALLOWED_ORIGINS = get_env_list(
    'CORS_ALLOWED_ORIGINS',
    'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173' if DEBUG else '',
)
CORS_ALLOW_CREDENTIALS = True

CSRF_TRUSTED_ORIGINS = get_env_list(
    'CSRF_TRUSTED_ORIGINS',
    'http://localhost:3000,http://127.0.0.1:3000' if DEBUG else '',
)

# Production Security Headers
if not DEBUG:
    SECURE_SSL_REDIRECT = get_env_bool('SECURE_SSL_REDIRECT', default=True)
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SESSION_COOKIE_HTTPONLY = True
    SECURE_HSTS_SECONDS = get_env_int('SECURE_HSTS_SECONDS', 31536000)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'
    SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'

# Email Configuration
EMAIL_BACKEND = get_env(
    'EMAIL_BACKEND',
    'django.core.mail.backends.console.EmailBackend'
    if DEBUG
    else 'django.core.mail.backends.smtp.EmailBackend',
)
EMAIL_HOST = get_env('EMAIL_HOST', '')
EMAIL_PORT = get_env_int('EMAIL_PORT', 587)
EMAIL_USE_TLS = get_env_bool('EMAIL_USE_TLS', default=True)
EMAIL_HOST_USER = get_env('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = get_env('EMAIL_HOST_PASSWORD', '')
DEFAULT_FROM_EMAIL = get_env('DEFAULT_FROM_EMAIL', 'noreply@elevateu.bennett.edu.in')

# ElevateU Application Settings
ALLOWED_EMAIL_DOMAINS = [
    d.lstrip('@').lower()
    for d in get_env_list('ALLOWED_EMAIL_DOMAINS', 'bennett.edu.in')
]
REQUIRE_EMAIL_VERIFICATION = get_env_bool('REQUIRE_EMAIL_VERIFICATION', default=True)
OTP_EXPIRY_MINUTES = get_env_int('OTP_EXPIRY_MINUTES', 10)
OTP_MAX_ATTEMPTS = get_env_int('OTP_MAX_ATTEMPTS', 5)
OTP_RESEND_COOLDOWN_SECONDS = get_env_int('OTP_RESEND_COOLDOWN_SECONDS', 60)

# Configurable Leaderboard Weights
LEADERBOARD_WEIGHT_LIKE = get_env_int('LEADERBOARD_WEIGHT_LIKE', 2)
LEADERBOARD_WEIGHT_COMMENT = get_env_int('LEADERBOARD_WEIGHT_COMMENT', 3)
LEADERBOARD_WEIGHT_FOLLOW = get_env_int('LEADERBOARD_WEIGHT_FOLLOW', 5)

# Image Upload Limits (MB)
MAX_POST_IMAGE_SIZE_MB = get_env_int('MAX_POST_IMAGE_SIZE_MB', 5)
MAX_AVATAR_SIZE_MB = get_env_int('MAX_AVATAR_SIZE_MB', 2)

# REST Framework Configuration
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_FILTER_BACKENDS': [
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ],
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': get_env('THROTTLE_ANON', '120/hour'),
        'user': get_env('THROTTLE_USER', '1200/hour'),
        'auth': get_env('THROTTLE_AUTH', '30/hour'),
        'otp': get_env('THROTTLE_OTP', '10/hour'),
    },
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
}

# SimpleJWT Configuration
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=get_env_int('JWT_ACCESS_MINUTES', 60)),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=get_env_int('JWT_REFRESH_DAYS', 7)),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# OpenAPI Documentation Settings
SPECTACULAR_SETTINGS = {
    'TITLE': 'ElevateU API',
    'DESCRIPTION': 'University campus achievement-sharing platform REST API.',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
}

# Caching (LocMem by default; Redis optional via REDIS_URL)
REDIS_URL = get_env('REDIS_URL')
if REDIS_URL:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.redis.RedisCache',
            'LOCATION': REDIS_URL,
        }
    }
else:
    CACHES = {
        'default': {
            'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
            'LOCATION': 'elevateu-local',
        }
    }

# Console Logging (safe for containers & PaaS)
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'standard': {
            'format': '{levelname} {asctime} {name} {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'standard',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': 'INFO',
    },
    'loggers': {
        'django.request': {
            'handlers': ['console'],
            'level': 'WARNING',
            'propagate': False,
        },
    },
}
