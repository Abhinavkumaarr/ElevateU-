"""Compatibility shim for production settings.

All configuration is now unified and environment-driven in `settings.py`.
Set ENVIRONMENT=production and DEBUG=False in your deployment environment.
"""

import os

os.environ.setdefault('ENVIRONMENT', 'production')
os.environ.setdefault('DEBUG', 'False')

from .settings import *  # noqa: F401, F403, E402
