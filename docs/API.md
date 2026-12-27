# ElevateU — REST API Reference

An interactive OpenAPI 3 / Swagger UI schema is generated directly from the codebase:

- **OpenAPI JSON/YAML schema:** `GET /api/schema/`
- **Swagger UI:** `GET /api/docs/`

All list endpoints use standard DRF `PageNumberPagination` (`PAGE_SIZE = 20`):

```json
{
  "count": 42,
  "next": "http://localhost:8000/api/posts/?page=2",
  "previous": null,
  "results": []
}
```

> **Privacy guarantee:** Public endpoints never expose student email addresses. A user's own email is returned only via `/api/auth/me/` and auth token responses.

---

## Health

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health/` | Public | Returns `{"status": "ok", "database": "ok"}` or `503`. |

## Authentication (`/api/auth/`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register/` | Public (throttled) | Register with allowed campus email, send 6-digit OTP. |
| `POST` | `/api/auth/verify-email/` | Public (throttled) | Verify OTP (`email`, `otp_code`). Max 5 attempts; returns JWT pair. |
| `POST` | `/api/auth/resend-otp/` | Public (throttled) | Resend verification OTP (cooldown enforced, neutral response). |
| `POST` | `/api/auth/login/` | Public (throttled) | Login with `email` **or** `username` + `password`. Blocks unverified (`403`). |
| `POST` | `/api/auth/token/` | Public (throttled) | Alias of `/api/auth/login/`. |
| `POST` | `/api/auth/token/refresh/` | Public | Rotate refresh token and issue new access token. |
| `POST` | `/api/auth/logout/` | Bearer JWT | Blacklist provided `refresh` token. |
| `GET`, `PATCH` | `/api/auth/me/` | Bearer JWT | Read or update profile (supports `multipart/form-data` `avatar` upload). |
| `POST` | `/api/auth/change-password/` | Bearer JWT | Change authenticated user's password. |

## Students & Social Graph (`/api/users/`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/users/` | Public | Discover students (`?search=`, `?field=`, `?skill=`, `?verified=`). |
| `GET` | `/api/users/<id>/` | Public | Public profile with social/portfolio counts & `is_following`. |
| `GET` | `/api/users/<id>/followers/` | Public | Paginated followers list. |
| `GET` | `/api/users/<id>/following/` | Public | Paginated following list. |
| `GET` | `/api/users/<id>/posts/` | Public | Posts authored by the student. |
| `GET` | `/api/users/<id>/achievements/` | Public | Milestones recorded by the student. |
| `GET` | `/api/users/<id>/skills/` | Public | Skills listed by the student. |
| `POST` / `DELETE` | `/api/users/<id>/follow/` | Bearer JWT | Idempotent follow / unfollow (self-follow blocked). |

## Posts & Achievements (`/api/posts/`, `/api/achievements/`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/posts/` | Public | Feed (`?category=`, `?user=`, `?feed=following`, `?search=`). |
| `POST` | `/api/posts/` | Bearer JWT | Create post (JSON or multipart with `image_file` / `image_url`). |
| `GET` | `/api/posts/<id>/` | Public | Retrieve single post. |
| `PATCH`, `DELETE` | `/api/posts/<id>/` | Owner / Staff | Update or delete post (`403` for non-owners). |
| `POST` / `DELETE` | `/api/posts/<id>/like/` | Bearer JWT | Idempotent like / unlike. |
| `GET`, `POST` | `/api/posts/<id>/comments/` | Public read / JWT write | List or add comments on a post. |
| `GET`, `PATCH`, `DELETE` | `/api/comments/<id>/` | Owner / Staff (write) | Manage individual comment (`403` for non-owners). |
| `GET`, `POST` | `/api/achievements/` | Public read / JWT write | List (`?category=`, `?author=`, `?mine=true`) or add milestones. |
| `GET`, `PATCH`, `DELETE` | `/api/achievements/<id>/` | Owner / Staff (write) | Manage individual milestone. |

## Events (`/api/events/`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`, `POST` | `/api/events/` | Public read / JWT write | List (`?category=`, `?scope=upcoming\|past`) or create events. |
| `GET`, `PATCH`, `DELETE` | `/api/events/<id>/` | Organizer / Staff (write) | View or manage event. |
| `POST` / `DELETE` | `/api/events/<id>/register/` | Bearer JWT | RSVP / cancel (enforces `capacity`). |
| `GET` | `/api/events/my-registrations/` | Bearer JWT | Current user's registered events. |

## Skills & Endorsements (`/api/skills/`, `/api/endorsements/`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET`, `POST` | `/api/skills/` | Public read / JWT write | List or add skills (`level` 1–10). |
| `GET`, `PATCH`, `DELETE` | `/api/skills/<id>/` | Owner / Staff (write) | Manage own skill. |
| `POST` / `DELETE` | `/api/skills/<id>/endorse/` | Bearer JWT | Endorse / remove endorsement (self-endorse blocked). |
| `GET`, `POST` | `/api/endorsements/` | Public read / JWT write | Direct endorsement records (`409` on duplicate). |
| `DELETE` | `/api/endorsements/<id>/` | Endorser / Staff | Remove endorsement. |

## Leaderboard (`/api/leaderboard/`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/leaderboard/` | Public | Rankings (`?field=all\|academics\|tech\|...`, `?period=weekly\|monthly\|all_time`, `?limit=1..100`). |
| `GET` | `/api/leaderboard/user/<id>/` | Public | All rankings for a given student. |
| `POST` | `/api/rankings/calculate/` | Admin (`is_staff`) | Trigger full leaderboard recalculation. |

## Notifications (`/api/notifications/`)

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/notifications/` | Bearer JWT | Recipient's notifications (`?unread=true`). |
| `GET` | `/api/notifications/unread-count/` | Bearer JWT | Unread count badge value. |
| `POST` | `/api/notifications/<id>/read/` | Bearer JWT (recipient) | Mark single notification as read. |
| `POST` | `/api/notifications/read-all/` | Bearer JWT | Mark all notifications as read. |
