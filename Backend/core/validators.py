"""Reusable validation helpers for ElevateU."""

import os
from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

from .constants import ALLOWED_IMAGE_CONTENT_TYPES, ALLOWED_IMAGE_EXTENSIONS


def _validate_image_file(file_obj, max_size_mb: int) -> None:
    """Validate uploaded image extension, MIME type, file size, and actual image bytes."""
    if not file_obj:
        return

    max_bytes = max_size_mb * 1024 * 1024
    if file_obj.size > max_bytes:
        raise ValidationError(f'Image file size must not exceed {max_size_mb} MB.')

    ext = os.path.splitext(file_obj.name or '')[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError(
            f'Unsupported file extension "{ext}". Allowed: {", ".join(sorted(ALLOWED_IMAGE_EXTENSIONS))}.'
        )

    content_type = getattr(file_obj, 'content_type', None)
    if content_type and content_type.lower() not in ALLOWED_IMAGE_CONTENT_TYPES:
        raise ValidationError(
            'Unsupported image content type. Allowed formats: JPEG, PNG, WebP.'
        )

    # Verify image integrity using Pillow (prevents spoofed executables/HTML)
    try:
        pos = file_obj.tell()
        file_obj.seek(0)
        with Image.open(file_obj) as img:
            img.verify()
        file_obj.seek(pos)
    except (UnidentifiedImageError, OSError, SyntaxError):
        raise ValidationError('Uploaded file is not a valid or supported image.')


def validate_post_image(file_obj) -> None:
    max_mb = getattr(settings, 'MAX_POST_IMAGE_SIZE_MB', 5)
    _validate_image_file(file_obj, max_mb)


def validate_avatar_image(file_obj) -> None:
    max_mb = getattr(settings, 'MAX_AVATAR_SIZE_MB', 2)
    _validate_image_file(file_obj, max_mb)
