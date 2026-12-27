# ElevateU — Comprehensive Codebase Audit Report (`PROJECT_AUDIT.md`)

> **Audit Phase:** Phase 1 (Read-Only Inspection)  
> **Application Code Modified:** None (only this report was created)  
> **Date:** 2026-12-27  
> **Overall Status:** **NOT Production-Ready** — Significant architectural conflicts, broken builds, missing API wiring, unmigrated models, and security issues exist despite multiple existing markdown reports claiming completion.

---

## 1. Executive Summary

ElevateU is a Django REST Framework + React/Next.js campus achievement-sharing platform currently built around `@bennett.edu.in` university emails. While a solid initial data model exists for users, email OTP verification, posts, generic engagements, likes, comments, follows, rankings, and endorsements, the repository suffers from **severe fragmentation caused by multiple incomplete rewrites layered on top of each other**:

1. **Two competing frontend architectures** (Next.js 14 App Router in `Frontend/app/` vs. a Vite + React Router SPA in `Frontend/src/pages/`), neither of which can currently build or run end-to-end.
2. **Duplicate/parallel backend modules** (`views.py` vs. `views_complete.py`, `urls.py` vs. `urls_complete.py`, `serializers.py` vs. `serializers_complete.py`, `models.py` vs. `models_extended.py`, plus `events_*`, `leaderboard_*`, `skills_*`) where the extended endpoints are **not wired** into URL routing and the scaffold models are **not migrated**.
3. **Critical contract mismatches** between frontend API clients, backend URLs, request/response field names, localStorage token keys, and environment variables.
4. **An entire duplicate nested scaffold** (`ElevateU-1/`) plus dozens of redundant status/completion markdown documents inside the repository root and `Backend/`.

Before adding new features, ElevateU needs consolidation into **one** frontend architecture, **one** clean backend API surface, fixed auth/permissions/security bugs, and real end-to-end verification.

---

## 2. Current Architecture & Technology Stack

### Actual Active Repository Layout

```text
elevateu123/
├── Backend/
│   ├── elevateu_backend/      # Django 5.2 project config (settings.py, settings_production.py, urls.py)
│   ├── users/                 # Active: register, verify-email, JWT token/refresh
│   │                          # Unwired: views_complete.py (profile, detail, followers, following)
│   ├── posts/                 # Active: Post CRUD (URL-only image field)
│   │                          # Unused model: Achievement | Unwired: views_complete.py, serializers_complete.py
│   ├── engagement/            # Active: generic Engagement GFK model CRUD only
│   │                          # Migrated but unwired: Like, Comment, Follow
│   │                          # Unmigrated & unwired: events_*, leaderboard_*, skills_*
│   ├── core/                  # Active: health, leaderboard, user_leaderboards, rankings/calculate, endorsements
│   │                          # Empty models.py; models live in models_extended.py
│   ├── Dockerfile             # Broken (appuser permission + missing requests pkg)
│   └── requirements.txt       # Minimal (7 packages; missing many prod deps)
├── Frontend/
│   ├── app/                   # Next.js 14 App Router pages (mostly placeholders)
│   ├── src/
│   │   ├── components/        # Mixed Next.js and Vite components (many hardcoded/stubbed)
│   │   ├── context/           # AuthContext.tsx (missing ../lib/axios, React Query v4 API)
│   │   ├── hooks/             # usePosts.ts (missing ../lib/axios)
│   │   ├── pages/             # Legacy Vite + react-router-dom SPA pages
│   │   ├── providers/         # Providers.tsx (wraps Navbar/Sidebar globally)
│   │   ├── schemas/           # Zod auth schemas
│   │   ├── services/api.ts    # Vite-style Axios client calling non-existent endpoints
│   │   └── styles/            # Plain CSS files for the Vite SPA pages
│   ├── package.json           # Configured ONLY for Next.js 14 (missing vite, react-router-dom)
│   ├── next.config.js         # Next.js config
│   ├── vite.config.ts         # Competing Vite config
│   ├── index.html             # Competing Vite entry point
│   ├── Dockerfile             # Broken (copies /app/dist instead of .next)
│   └── vercel.json            # Invalid `envs` key
├── e2e/                       # Playwright API tests (targeting wrong routes + hardcoded creds)
├── ElevateU-1/                # Duplicate older project scaffold inside repo root
├── docker-compose.yml         # Mismatched env vars + missing ./infra/nginx.conf
├── render.yaml                # Uses dev settings + misconfigured DB postDeployCommand
├── .env.example               # Variable names do not match settings_production.py
└── *.md / *.sh / *.bat        # ~20+ root status/deployment docs & scripts (many inaccurate)
```

### Technology Stack (Observed vs. Declared)

| Layer | Technology | Version / Status |
|---|---|---|
| Backend framework | Django | `>=5.0` (migrations generated with 5.2.8) |
| REST API | Django REST Framework | `>=3.15` |
| Auth | `djangorestframework-simplejwt` | `>=5.2.2` (with `token_blacklist`) |
| CORS | `django-cors-headers` | `>=4.4` |
| Database | SQLite (dev) / PostgreSQL (intended prod) | `psycopg2-binary>=2.9`; no `db.sqlite3` exists yet |
| WSGI | Gunicorn | `>=22.0` |
| Frontend (declared) | Next.js + React + TypeScript + Tailwind | Next `^14.0.0`, React `^18.2.0`, TS `^5.3.0`, Tailwind `^3.4.0` |
| Data fetching | `@tanstack/react-query` | `^5.0.0` (code uses **v4** API!) + unused `swr` |
| Forms / Validation | `react-hook-form` + `zod` + `@hookform/resolvers` | Installed in `package.json` |
| HTTP | `axios` | `^1.5.0` |
| Competing Frontend | Vite + `react-router-dom` | Referenced in `src/` & `vite.config.ts`, **not** in `package.json` |
| Testing | Django `TestCase` / Playwright | Minimal backend tests; broken E2E tests; no frontend tests |
| Local Runtime Check | Node `v24.21.0`, npm `11.19.0` | `py.exe` could not be accessed in the audit environment |

---

## 3. Existing Features & True Implementation Status

| Feature Area | Feature | UI Exists? | Backend Exists? | Wired & Working? | Actual Status |
|---|---|---|---|---|---|
| **Auth** | Register with `@bennett.edu.in` + OTP generation | Partial (two forms, both incomplete/broken) | Yes (`users/views.py`) | Backend wired; frontend broken | **Partial / Broken UI** |
| **Auth** | Verify email with 6-digit OTP | Only in `services/api.ts` (wrong field name `otp` vs `otp_code`) | Yes (`users/views.py`) | Backend wired; no active UI page | **Partial** |
| **Auth** | Resend OTP | No | No | No | **Missing** |
| **Auth** | Login (JWT) | Yes (both Next & Vite) | Yes (`/api/auth/token/`) | **Mismatch**: UI sends `email`, backend expects `username`; unverified users can log in | **Broken** |
| **Auth** | Logout (token blacklist) | Partial (client-only clear) | No endpoint (`token_blacklist` installed but unused) | Client-only; server tokens remain valid | **Partial** |
| **Auth** | Token refresh | Yes (both Axios layers) | Yes (`/api/auth/token/refresh/`) | `services/api.ts` calls `/token/refresh/` (wrong); `AuthContext` misses `lib/axios` | **Broken** |
| **Auth** | Password reset / change | No | No | No | **Missing** |
| **Auth** | Current user (`/me`) & protected routes | `ProtectedRoute.tsx` | No active `/me/` endpoint | Broken (`AuthContext` calls `/api/auth/me/` -> 404) | **Broken** |
| **Profiles** | View own / other student profile | Hardcoded placeholder (`ProfileHeader.tsx`) & broken Vite `ProfilePage.tsx` | Only in unwired `users/views_complete.py` | **Not wired** | **Missing / Stub** |
| **Profiles** | Edit profile (bio, name, interest) | No | Only in unwired `users/views_complete.py` | **Not wired** | **Missing** |
| **Profiles** | Profile picture upload | Referenced in TS type only | No model field on `CustomUser` | No | **Missing** |
| **Profiles** | Skills & endorsements | No UI | `Endorsement` active in `core/urls.py`; `Skill` unmigrated & unwired | Endorsements backend-only; Skills dead scaffold | **Partial / Scaffold** |
| **Posts** | List / view posts | Yes (Next & Vite) | Yes (`/api/posts/`) | Backend wired; frontend build broken (`lib/axios` missing) | **Partial / Broken UI** |
| **Posts** | Create post | Yes (`CreatePostModal.tsx` & Vite modal) | Yes (`POST /api/posts/`) | URL image only; no file upload; missing `lib/axios` | **Partial / Broken UI** |
| **Posts** | Edit / delete own post | Delete button in Vite `PostCard` only; no edit UI | Yes (`PUT/PATCH/DELETE /api/posts/<id>/`) | Uses `PermissionError` -> **HTTP 500** instead of 403 | **Buggy / Partial** |
| **Posts** | Image file upload | No (URL input only) | No (`URLField`, no `MEDIA_ROOT`/`MEDIA_URL`) | No | **Missing** |
| **Posts** | `Achievement` model | Hardcoded single card in `app/achievements/page.tsx` | Model exists in `posts/models.py` | **No API endpoints or views** | **Stub / Unwired** |
| **Social** | Like / unlike posts | Non-functional button in Next.js; broken call in Vite | Model migrated; active URL only exposes generic `Engagement` | **Not wired** | **Missing / Broken** |
| **Social** | Comment on posts | Non-functional button | Model migrated; not exposed in active URLs | **Not wired** | **Missing / Broken** |
| **Social** | Follow / unfollow users | Non-functional button in Next.js; broken call in Vite | Model migrated; not exposed in active URLs | **Not wired** | **Missing / Broken** |
| **Social** | Followers / following lists | Vite `ProfilePage` only (wrong endpoints) | Only in unwired `users/views_complete.py` | **Not wired** | **Missing / Broken** |
| **Social** | Discover students / search / filter | No | No | No | **Missing** |
| **Social** | Activity / following feed | No (only global post list) | No | No | **Missing** |
| **Leaderboard** | Campus rankings & filters | Next.js uses **hardcoded sample** (`Alice`, `Bob`); Vite calls wrong shape | Active in `core/views_extended.py` (`UserFieldRanking`) | Competing unmigrated `engagement/leaderboard_models.py`; leaks email; N+1 & stale rows | **Buggy / Fragmented** |
| **Events** | University events & registration | No | Unmigrated scaffold in `engagement/events_*.py` | **Not migrated, not wired** | **Scaffold / Missing** |
| **Ops** | Health check | N/A | Yes (`GET /api/health/`) | Works (minimal, no DB check) | **Implemented** |

---

## 4. Detailed Findings by Severity

### Critical

1. **Missing `Frontend/src/lib/axios.ts` — Next.js build cannot compile**
   - Imported by `Frontend/src/context/AuthContext.tsx`, `Frontend/src/hooks/usePosts.ts`, and `Frontend/src/components/auth/RegisterForm.tsx`.
   - File/directory `Frontend/src/lib/` does not exist.

2. **Competing Frontend Architectures (Next.js vs. Vite)**
   - `Frontend/package.json` configures Next.js 14 (`next dev`, `next build`).
   - `Frontend/src/main.tsx`, `src/App.tsx`, `src/pages/*`, `index.html`, `vite.config.ts`, and `Frontend/Dockerfile` belong to a Vite + `react-router-dom` SPA whose dependencies (`vite`, `@vitejs/plugin-react`, `react-router-dom`) are not installed.
   - `Frontend/src/services/api.ts` uses `import.meta.env.VITE_API_URL` (invalid in Next.js) and stores tokens under `access_token`/`refresh_token`, while `AuthContext.tsx` uses `access`/`refresh`.

3. **React Query v4 vs. v5 breaking incompatibility**
   - `Frontend/package.json` installs `@tanstack/react-query: ^5.0.0`.
   - `Frontend/src/context/AuthContext.tsx` calls v4 APIs (`useQuery(['auth', 'me'], fetchMe, { onError: ... })` and `invalidateQueries(['auth', 'me'])`), which fail TypeScript compilation and runtime under v5.

4. **Authentication Contract Breakdown**
   - Both login UIs send `{ email, password }`, whereas `LoginTokenObtainPairView` inherits SimpleJWT's default serializer expecting `{ username, password }` (since `CustomUser.USERNAME_FIELD` is `'username'`).
   - `LoginTokenObtainPairView` does **not** block users where `campus_verified=False`, contradicting the documented security model ("Returns JWT tokens only after email verification").
   - `RegisterForm.tsx` sends only `{ email, password }`, omitting required `username`, `password2`, and `field_of_interest` fields, and has no OTP verification step or user feedback.
   - `AuthContext.tsx` calls `GET /api/auth/me/`, which does not exist in `Backend/users/urls.py`.

5. **Runtime 500 Crashes in Active Backend Views**
   - `Backend/posts/views.py` lines 23 & 28: raises Python `PermissionError('Not allowed')` instead of DRF `rest_framework.exceptions.PermissionDenied` (produces HTTP 500 instead of 403).
   - `Backend/engagement/views.py` line 43: calls `generics.Response(...)`, which does not exist (`AttributeError` -> HTTP 500).
   - `Backend/core/views_extended.py` line 26: `int(request.query_params.get('limit', 100))` executes *outside* `try` (unhandled `ValueError` -> HTTP 500 on invalid input, no min/max bounds).

6. **Broken Unwired Backend Modules (`*_complete.py`, `events_*`, `leaderboard_*`, `skills_*`)**
   - `Backend/posts/views_complete.py` imports `CommentSerializer` and `LikeSerializer` from `.serializers` (does not exist -> `ImportError`). It also manually mutates `like_count`/`comment_count` alongside `engagement/signals.py`, causing double-writes/race conditions.
   - `Backend/engagement/events_models.py`, `leaderboard_models.py`, and `skills_models.py` are not imported in `engagement/models.py`, so Django has **no migrations** for `Event`, `EventRegistration`, `Leaderboard`, `LeaderboardUpdate`, or `Skill`.
   - `Backend/users/views_complete.py` and `Backend/engagement/urls_complete.py` are completely unwired.

7. **Public PII (Email) Exposure**
   - `Backend/posts/serializers.py` uses `StringRelatedField` for `user`, which invokes `CustomUser.__str__()` returning `"username <email@bennett.edu.in>"` — leaking student email addresses on **every public post response**.
   - `Backend/core/views_extended.py` explicitly returns `'email': r.user.email` in the unauthenticated `LeaderboardAPIView` response (`permission_classes = [IsAuthenticatedOrReadOnly]`).

8. **Broken Production & Docker Configuration**
   - `Backend/requirements.txt` omits packages imported by `settings_production.py` (`django-redis`, `argon2-cffi`, `django-filter`, `whitenoise`, `django-storages`, `boto3`) and `Dockerfile` (`requests`).
   - `Backend/Dockerfile` installs packages to `/root/.local` and then switches to `USER appuser` (permission/path failure) and sets `DJANGO_SETTINGS_MODULE=elevateu_backend.settings` (dev settings).
   - `Frontend/Dockerfile` copies `/app/dist` instead of `.next`.
   - `render.yaml` points to dev `elevateu_backend.settings`, passes ignored `DATABASE_URL`, and places `postDeployCommand: python Backend/manage.py migrate` on the database service (`pserv`).
   - `docker-compose.yml` passes ignored `DATABASE_URL`, mounts missing `./infra/nginx.conf` and `./infra/ssl`, and uses hardcoded default `ADMIN_PASSWORD: admin123456`.
   - `.env.example` variable names (`DB_NAME`, `SECRET_KEY`, `AWS_STORAGE_BUCKET_NAME`, `VITE_API_BASE_URL`) do not match `settings_production.py` (`DATABASE_NAME`, `DJANGO_SECRET_KEY`, `AWS_S3_BUCKET`).

---

### High Priority

1. **Security Hardening Gaps**
   - Hardcoded insecure `SECRET_KEY` in `Backend/elevateu_backend/settings.py` and as fallback in `settings_production.py`.
   - Hardcoded `admin123456` password in `docker-compose.yml` and `e2e/tests/api.spec.ts`.
   - Plaintext 6-digit OTPs stored in `EmailVerification` with **no attempt limit**, **no rate limiting / throttling**, and `otp_code` displayed in `EmailVerificationAdmin.list_display`.
   - No throttling configured in `settings.py` (login, register, OTP verification are all vulnerable to brute force).
   - `settings.py` lacks `DEBUG`/env parsing, `ALLOWED_HOSTS` configuration, `CORS` support for port 3000, and production HTTPS/cookie flags.
   - `settings_production.py` defines `SECURE_CONTENT_SECURITY_POLICY` (not a built-in Django setting — no-op without `django-csp`) and mixes `WhiteNoiseMiddleware` + removed `STATICFILES_STORAGE` with `STORAGES['staticfiles']` set to S3.
   - `settings_production.py` configures `RotatingFileHandler` for `logs/django.log` without ensuring `logs/` exists (startup crash in fresh containers).
   - `settings_production.py` passes PostgreSQL-only `OPTIONS` (`connect_timeout`, `options`) even when `ENGINE` is SQLite.
   - Scaffold `EventViewSet` and `SkillViewSet` lack object-level permissions (any authenticated user could modify/delete others' records if wired).
   - Case-sensitivity bug in `users/serializers.py`: `RegisterSerializer.validate_email` checks duplicates case-sensitively and does not lowercase the stored email, while `VerifyEmailSerializer` queries `email.lower()`.

2. **Two Competing Leaderboard Implementations & Scoring Inconsistency**
   - `core/models_extended.py` (`UserFieldRanking`, migrated): `score = likes * 2 + comments * 1`.
   - `engagement/leaderboard_models.py` (`Leaderboard`, unmigrated): `score = likes * 1 + comments * 2 + follows * 5`.
   - Four conflicting category taxonomies across the repo:
     - `Post.category`: free-text `CharField(max_length=100)`
     - `Achievement.CATEGORY_CHOICES`: `academics`, `sports`, `music`, `dance`
     - `UserFieldRanking.FIELD_CHOICES`: `academics`, `sports`, `music`, `dance`, `tech`, `arts`
     - `Leaderboard.FIELD_CHOICES`: `academics`, `sports`, `music`, `dance`, `art`, `technology`, `leadership`, `other`
     - Frontend `SignupPage.tsx` & `LeaderboardPage.tsx`: includes `leadership`, omits `tech`/`arts`!

3. **Missing Core End-to-End APIs & Functionality**
   - No active endpoints for Like/Unlike, Comment CRUD, Follow/Unfollow, Followers/Following lists, User Profile read/update, User Discovery/Search, Resend OTP, Logout (refresh blacklist), Password Reset, Achievements CRUD, Skills CRUD, or Events CRUD/Registration.
   - No real image upload support (`Post.image` is `URLField`; `CustomUser` has no avatar field; `settings.py` has no `MEDIA_URL` / `MEDIA_ROOT`; `urls.py` doesn't serve media in dev).
   - `users.urls` is mounted redundantly at **both** `/api/auth/` and `/api/users/`.

4. **Database Integrity & Migration Issues**
   - `core/models.py` is empty while `core/0001_initial.py` creates `Endorsement` and `UserFieldRanking` (fragile — relies on side-effect import from `views_extended.py`).
   - `core/0002_add_indexes.py` was manually emptied out.
   - No DB-level `CheckConstraint` preventing self-follow (`Follow`) or self-endorsement (`Endorsement`), and no `CheckConstraint` for `Skill.level` range (1–10).
   - `engagement/signals.py` updates `like_count`/`comment_count` via `.count()` queries without atomic `F()` updates and swallows import exceptions in `EngagementConfig.ready()` (`except Exception: pass`).
   - Missing indexes on `Post(category, -created_at)`, `Post(user, -created_at)`, `Comment(post, created_at)`, `Follow(follower)`, `Follow(following)`.
   - `calculate_field_period_ranking` does not clear stale rankings when posts are deleted or time windows roll over.

5. **Misleading / Broken Test Suites**
   - `Backend/core/tests.py` is empty.
   - `Backend/users/tests.py` line 161 contains a Python bug (`... if ... else False` passed as 2nd arg to `assertIn`, raising `TypeError` if key missing).
   - `Backend/engagement/tests.py` only tests generic `Engagement` (and assumes unpaginated list `len(resp.data) == 1`).
   - `e2e/tests/api.spec.ts` calls non-existent endpoints (`/auth/login/`, `/engagement/follows/toggle/`, `/engagement/likes/`, `/engagement/leaderboard/`), omits required registration fields, uses hardcoded credentials, and asserts `status >= 200` (passes on 404/500!).
   - No frontend unit/component/build tests or ESLint configuration exist.

---

### Medium Priority

1. **Frontend UI/UX & Accessibility Deficiencies**
   - `Frontend/app/achievements/page.tsx`, `LeaderboardTable.tsx`, and `ProfileHeader.tsx` show hardcoded placeholder content instead of real API data.
   - `Frontend/src/components/Sidebar.tsx` renders literal text: `"Sidebar content (navigation, filters)"`.
   - `Frontend/src/providers/Providers.tsx` renders `Navbar` + `Sidebar` on `/login` and `/register` pages too, and unconditionally renders `ReactQueryDevtools`.
   - `Frontend/src/components/Navbar.tsx` uses `<a href>` instead of `next/link`, has no mobile drawer, no auth/profile menu, no active link state, and ignores the `onLogout` prop passed by legacy `src/App.tsx`.
   - `Frontend/src/components/ProtectedRoute.tsx` returns `null` while loading (blank white screen).
   - Missing skeleton loaders, toast notifications, error boundaries, empty-state illustrations, confirmation dialogs (uses browser `confirm()`/`alert()`), and form validation error messages in `LoginForm`/`RegisterForm`.
   - `FeedContent` renders raw emoji + non-interactive like/comment counts and doesn't show author avatars, profiles links, or post images.
   - No `next/font` typography, design tokens, or cohesive responsive layout system.

2. **Performance Issues**
   - **N+1 queries** in `PostListCreateAPIView` (`Post.objects.all()` without `select_related('user')`), `core/views_extended.py` (`calculate_field_period_ranking` loops `for post in posts_query: post.user`), and `posts/serializers_complete.py` (`get_is_liked_by_user` runs a DB query per post).
   - **No pagination** in `Backend/elevateu_backend/settings.py` (all list endpoints return unbounded result sets).
   - `LeaderboardAPIView` uses manual dict serialization and ignores DRF serializers/pagination/filtering (`UserFieldRankingSerializer` is literally `pass`).
   - `swr` and `@tanstack/react-query` are both installed in `Frontend/package.json` (redundant bundle weight).
   - No `next/image` optimization or lazy loading.

3. **Duplicate Files & Repository Hygiene**
   - `ElevateU-1/` is an entire older duplicate scaffold inside the repo root.
   - ~20+ root markdown files (`PROJECT_COMPLETION_FINAL.md`, `PRODUCTION_DEPLOYMENT_COMPLETE.md`, `DEPLOYMENT_READINESS_REPORT.md`, etc.) and ~15+ in `Backend/` make **contradictory, inaccurate claims** of completion and production readiness.
   - Hardcoded personal machine paths in `START_ALL_SERVERS.sh` (`/Users/mahatwasharma/...`) and `Backend/run_tests.ps1` (`c:\Users\ABHINAV KUMAR\...`).
   - `Backend/run_tests.ps1` runs POSIX `grep` inside PowerShell.
   - `.DS_Store` tracked/present at repo root.
   - `.gitignore` specifies `frontend/node_modules/` (lowercase) instead of `Frontend/node_modules/` (breaks on Linux/case-sensitive Git).
   - `Frontend/vercel.json` contains an invalid `envs` field alongside `env`.
   - `Frontend/next-env.d.ts` and `Frontend/README.md` + `README_FRONTEND.md` overlap.

---

### Low Priority

1. **Developer Experience & Tooling**
   - No root `README.md` or `SETUP.md` (currently scattered across many contradictory files).
   - No `.eslintrc` / Prettier / Ruff / Black configuration.
   - No OpenAPI/Swagger schema generation (`drf-spectacular`) for authoritative API docs.
   - `Backend/elevateu_backend/urls.py` has unused template docstrings; `posts/views.py` has a stray `from django.shortcuts import render` at the bottom.
   - `Backend/core/views.py` health check doesn't verify database connectivity.
   - `Frontend/src/components/FollowButton.tsx`, `LikeButton.tsx`, `CommentButton.tsx`, `FeedCard.tsx` are minimal unstyled stubs.
   - `Backend/elevateu_backend/settings.py` has `import timedelta` placed at line 154 instead of top of file.
   - `Backend/users/models.py` `CustomUser` lacks `created_at`/`updated_at` helpers (uses `date_joined`) and profile fields (`avatar`, `year_of_study`, `department`).

---

## 5. Security Checklist Summary

| Control | Current State | Risk |
|---|---|---|
| Secret key management | Hardcoded in `settings.py`; insecure fallback in `settings_production.py` | **Critical** |
| Hardcoded credentials | `admin123456` in `docker-compose.yml` & `e2e/tests/api.spec.ts` | **Critical** |
| PII exposure | `user.email` leaked in `PostSerializer` and public `LeaderboardAPIView` | **Critical** |
| Email verification enforcement | Unverified users can log in and obtain valid JWTs | **High** |
| OTP security | Plaintext storage, no attempt counter, no throttle, shown in Admin list | **High** |
| Rate limiting / throttling | Missing in `settings.py` | **High** |
| Object-level permissions | `PermissionError` (500) in `posts`; missing on scaffold viewsets | **High** |
| CORS / CSRF | Hardcoded localhost:5173 only in `settings.py`; missing port 3000 & env config | **High** |
| File upload validation | Not implemented (no upload endpoint / Pillow / size & MIME checks) | **Medium** |
| Token storage (frontend) | `localStorage` (acceptable for MVP with short access TTL + CSP, but needs logout blacklist & rotation) | **Medium** |
| HTTPS / Security headers | Only partially configured in `settings_production.py`; invalid CSP setting | **Medium** |
| Dependency vulnerabilities | Cannot verify yet (no venv / `node_modules` installed in audit env) | **Unknown** |

---

## 6. Deployment Readiness Assessment

**Current Verdict: NOT READY for deployment.**

| Component | Target Option (Recommended) | Current Readiness | Blockers |
|---|---|---|---|
| **Frontend** | Vercel (Next.js 14 App Router) | **Blocked** | Missing `lib/axios.ts`, React Query v4/v5 errors, Vite/Next conflict, broken `vercel.json` |
| **Backend** | Render / Railway / Fly.io (Gunicorn + Django) | **Blocked** | Dev settings used in `render.yaml`, missing prod deps in `requirements.txt`, ignored `DATABASE_URL`, crashes in views |
| **Database** | Managed PostgreSQL (Neon / Supabase / Render PG) | **Blocked** | Env var mismatch (`DATABASE_URL` vs `DATABASE_NAME`), unmigrated models, inconsistent category schema |
| **Media Storage** | Cloudinary or AWS S3 / Cloudflare R2 | **Not Configured** | `Post.image` is URL-only, no `CustomUser.avatar`, no upload validation |
| **Email (OTP)** | Resend / Brevo / SMTP (Gmail App Password) | **Dev Only** | Console backend only in `settings.py`; no env-driven SMTP config |
| **CI/CD & Repo Hygiene** | Clean independent GitHub repo | **Blocked** | Duplicate `ElevateU-1/`, misleading docs, lowercase `.gitignore` path, broken E2E suite |

---

## 7. Prioritized Development Roadmap

This roadmap aligns directly with the requested 9-phase workflow:

### Phase 2 — Alignment & Approval (Current Next Step)
- Confirm key architectural decisions:
  1. Keep **Next.js 14 App Router** (`Frontend/app/`) as the single frontend and archive/remove the dead Vite SPA files (recommended, since `package.json`, `tsconfig.json`, and `vercel.json` already target Next.js).
  2. Archive/remove duplicate `ElevateU-1/` and misleading legacy status markdowns (or move them outside the clean repo).
  3. Confirm campus email restriction (`@bennett.edu.in` configurable via `ALLOWED_EMAIL_DOMAINS` env var so any university can configure it later).
  4. Choose canonical leaderboard scoring formula (recommended: single `UserFieldRanking` model using `post_likes*2 + post_comments*3 + followers*5`, or configurable weights, with a unified category enum).
  5. Confirm whether to support **real image uploads** (`ImageField` + Pillow + S3/Cloudinary/local media) in addition to URLs.

### Phase 3 — Fix Critical Bugs & Unify Architecture
- Consolidate frontend onto Next.js 14: create clean `Frontend/src/lib/api.ts`, unify token storage, fix React Query v5 hooks, remove unused Vite files/config/deps (`swr`).
- Fix backend crashes (`PermissionDenied` instead of `PermissionError`, `Response` import bug, safe `limit` parsing, `users/tests.py` bug).
- Fix auth contract: email-or-username login, block unverified users from login (or return clear 403), case-insensitive email normalization, wire `/api/auth/me/`, `/api/auth/logout/` (token blacklist), `/api/auth/resend-otp/`.
- Stop PII leaks (`user.email` removed from public `PostSerializer` and `LeaderboardAPIView`).
- Unify `settings.py` with environment-driven configuration (`.env.example` aligned), fix `requirements.txt`, `CORS_ALLOWED_ORIGINS`, `MEDIA_ROOT`/`MEDIA_URL`, throttling, and pagination.

### Phase 4 — Frontend UI/UX Overhaul
- Build a clean, cohesive university social platform design system (typography, neutral palette + restrained university accent, spacing scale, light/dark-ready tokens — no generic AI gradients).
- Build responsive shell: sidebar navigation (desktop) + mobile bottom/drawer nav + top header with search, notifications placeholder, and profile menu (hidden cleanly on auth pages).
- Implement polished pages:
  - Auth: Login, Register (multi-step), OTP Email Verification with resend timer.
  - Feed: Achievement cards with author avatar/info, category badges, images, timestamps, like toggle, expandable comments, edit/delete for owner, category filter, create/edit modal.
  - Discover Students: Search & filter by field/skills, follow buttons.
  - Student Profile: Avatar, bio, field, skills/endorsements, follower/following counts & modals, personal achievement portfolio.
  - Leaderboard: Real API rankings, podium/top-3 treatment, category & period filters, transparent scoring explanation.
  - Events: Event listing, details, RSVP/registration toggle.
- Add loading skeletons, empty states, inline validation, toast notifications, and accessible focus/ARIA handling.

### Phase 5 — Backend Architecture, APIs & Database Cleanup
- Consolidate duplicate files (`views_complete.py`, `serializers_complete.py`, `urls_complete.py`, `models_extended.py`) into canonical app modules (`models.py`, `serializers.py`, `views.py`, `urls.py`).
- Unify category taxonomy into a shared enum across `Post`, `Achievement`, `UserFieldRanking`, and `CustomUser`.
- Add missing fields (`CustomUser.avatar`, `year_of_study`, `department`; `Post.image_file` / validated `ImageField`; `EmailVerification.attempts`).
- Add DB constraints (no self-follow, no self-endorsement, `Skill.level` 1–10) and missing composite indexes.
- Replace N+1 queries with `select_related` / `prefetch_related` / SQL annotations (`Exists`, `Count`, `Sum`) and atomic `F()` updates.
- Add proper object-level permissions (`IsOwnerOrReadOnly`), DRF pagination, filtering (`django-filter`), and OpenAPI schema.
- Create clean non-destructive migrations and verify `makemigrations --check`.

### Phase 6 — Complete Missing Core Features End-to-End
- Like/unlike posts, comment CRUD, follow/unfollow, followers/following lists.
- Discover students & search/filter API + UI.
- Real leaderboard calculation service (single source of truth, automatic updates + stale row cleanup).
- Events & event registration (migrated, secured, exposed via API + UI).
- Skills & endorsements (migrated, secured, integrated into student profiles).
- Optional Achievement portfolio showcase (linked or unified with Posts so students aren't confused by two competing concepts).

### Phase 7 — Comprehensive Testing & Debugging
- Backend unit + API + permission + security tests across `users`, `posts`, `engagement`, `core`, `events`, `skills`.
- Frontend lint (`eslint`), TypeScript (`tsc --noEmit`), production build (`next build`), and component tests.
- Fixed Playwright E2E test suite verifying real critical user journeys (no hardcoded creds, strict assertions).
- Manual/automated responsive check and console/network error verification.

### Phase 8 — Documentation & Deployment Configuration
- Author clean root `README.md`, `SETUP.md`, `.env.example`, and OpenAPI/API documentation.
- Fix `Backend/Dockerfile`, `Frontend/Dockerfile`, `docker-compose.yml`, `render.yaml`, and `Frontend/vercel.json`.
- Fix `.gitignore` (`Frontend/node_modules/`, `.env`, `media/`, `staticfiles/`, `.DS_Store`).
- Provide step-by-step free/low-cost deployment guide (Vercel + Render/Railway + Neon/Supabase PG + Cloudinary/R2).

### Phase 9 — Final Code Review & Deployment-Readiness Report
- Security, performance, and cleanliness audit of the finished codebase.
- Produce updated `DEPLOYMENT_READINESS_REPORT.md` based strictly on verified test/build results.

---

## 8. Key Files Referenced During Audit

- Backend config: `Backend/elevateu_backend/settings.py`, `settings_production.py`, `urls.py`, `wsgi.py`, `asgi.py`, `Backend/requirements.txt`, `Backend/Dockerfile`
- Backend apps: `Backend/users/*`, `Backend/posts/*`, `Backend/engagement/*` (including `events_*`, `leaderboard_*`, `skills_*`), `Backend/core/*`
- Backend migrations: `users/migrations/0001_initial.py`, `posts/migrations/0001_initial.py`, `engagement/migrations/0001_initial.py`, `core/migrations/0001_initial.py`, `core/migrations/0002_add_indexes.py`
- Frontend config: `Frontend/package.json`, `tsconfig.json`, `next.config.js`, `vite.config.ts`, `tailwind.config.js`, `index.html`, `Dockerfile`, `vercel.json`
- Frontend source: `Frontend/app/*`, `Frontend/src/context/AuthContext.tsx`, `src/hooks/usePosts.ts`, `src/services/api.ts`, `src/providers/Providers.tsx`, `src/schemas/authSchema.ts`, `src/components/*`, `src/pages/*`, `src/App.tsx`, `src/main.tsx`
- Root/Infra/Tests: `.env.example`, `.gitignore`, `docker-compose.yml`, `render.yaml`, `START_ALL_SERVERS.sh`, `Backend/run_tests.ps1`, `Backend/manual_api_test.ps1`, `e2e/package.json`, `e2e/tests/api.spec.ts`, and directory inspection of `ElevateU-1/`
