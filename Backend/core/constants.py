"""Shared constants for ElevateU backend."""

# Canonical category / field-of-interest taxonomy used across models & APIs
CATEGORY_CHOICES = [
    ('academics', 'Academics'),
    ('tech', 'Tech'),
    ('sports', 'Sports'),
    ('music', 'Music'),
    ('dance', 'Dance'),
    ('arts', 'Arts'),
    ('leadership', 'Leadership'),
    ('other', 'Other'),
]

CATEGORY_KEYS = [key for key, _ in CATEGORY_CHOICES]

LEADERBOARD_PERIOD_CHOICES = [
    ('weekly', 'Weekly'),
    ('monthly', 'Monthly'),
    ('all_time', 'All Time'),
]

LEADERBOARD_PERIOD_KEYS = [key for key, _ in LEADERBOARD_PERIOD_CHOICES]

# Allowed image upload MIME types and extensions
ALLOWED_IMAGE_CONTENT_TYPES = {
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
}

ALLOWED_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
