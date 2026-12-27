"""Shared DRF permission classes for ElevateU."""

from rest_framework import permissions


class IsOwnerOrReadOnly(permissions.BasePermission):
    """Allow read access to anyone permitted by view, write access only to object owner.

    Checks `owner_field` attribute on the view (defaults to checking `user`, then `author`).
    """

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_staff:
            return True

        owner_field = getattr(view, 'owner_field', None)
        if owner_field:
            return getattr(obj, owner_field, None) == request.user

        if hasattr(obj, 'user'):
            return obj.user == request.user
        if hasattr(obj, 'author'):
            return obj.author == request.user
        return False


class IsOrganizerOrAdminOrReadOnly(permissions.BasePermission):
    """Allow read access to all, modification only to event organizer or staff."""

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.is_staff:
            return True
        return getattr(obj, 'organizer', None) == request.user


class IsVerifiedUser(permissions.BasePermission):
    """Require authenticated user whose campus email is verified."""

    message = 'Please verify your campus email before performing this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, 'campus_verified', False)
        )
