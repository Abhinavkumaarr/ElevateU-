# ElevateU

ElevateU is a full-stack university campus achievement-sharing platform built with **Next.js 14 (App Router)** and **Django REST Framework**. Students can showcase academic, technical, extracurricular, and personal milestones, connect with peers, explore university events, endorse skills, and climb transparent campus leaderboards.

---

## Key Features

- **Campus-Verified Authentication**
  - Registration restricted to configurable university email domains (`ALLOWED_EMAIL_DOMAINS`, default `bennett.edu.in`).
  - 6-digit email OTP verification with expiry, DB-backed attempt lockout, and resend cooldown.
  - Login with **email or username** (unverified accounts are blocked with `403`).
  - JWT access/refresh tokens with rotation, blacklisting on logout, and password change.
- **Achievement Feed & Posts**
  - Share achievements with title, story, unified category, and **image file upload** (Pillow-validated JPEG/PNG/WebP up to 5 MB) or optional image URL.
  - Explore & Following feeds, search, category filters, owner-only edit/delete.
  - Idempotent likes and full comments (create/delete) with atomic signal-synced counters.
- **Student Profiles, Skills & Discovery**
  - Search and filter students across campus by name, major, field of interest, or skill.
  - Public profiles with avatar upload (max 2 MB), bio, department, year of study, followers/following lists, achievement posts, portfolio milestones, and peer-endorsed skills.
  - **Privacy:** Student email addresses are never exposed in public API responses.
- **Campus Leaderboard**
  - Single configurable scoring engine:
    `score = (likes × LEADERBOARD_WEIGHT_LIKE) + (comments × LEADERBOARD_WEIGHT_COMMENT) + (followers × LEADERBOARD_WEIGHT_FOLLOW)`
    *(defaults: `2 / 3 / 5`)*.
  - Supports categories, overall (`all`), and `weekly` / `monthly` / `all_time` periods with competition tie ranking and stale row cleanup.
- **University Events & RSVPs**
  - Browse upcoming/past events, filter by category, host new events, register/cancel with capacity checks.
- **In-App Notifications**
  - Automated notifications for likes, comments, follows, skill endorsements, and event RSVPs with unread badge and mark-as-read controls.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, TanStack React Query v5, React Hook Form + Zod, Axios |
| **Backend** | Django 5.2, Django REST Framework, SimpleJWT (with token blacklist), django-filter, drf-spectacular (OpenAPI 3), Pillow, WhiteNoise, Gunicorn |
| **Database** | SQLite (local dev fallback) / PostgreSQL (production via `DATABASE_URL`) |
| **Media Storage** | Local filesystem in dev / optional S3 or Cloudflare R2 in production |
| **Testing & CI** | Django `TestCase` (36 tests), ESLint (`next/core-web-vitals`), TypeScript (`tsc --noEmit`), Playwright E2E API suite, GitHub Actions |

---

## Architecture Overview

```text
elevateu123/
├── Backend/
│   ├── elevateu_backend/   # Env-driven Django settings, URLs, WSGI/ASGI
│   ├── core/               # Shared constants, permissions, validators, leaderboard & endorsements
│   ├── users/              # CustomUser, EmailVerification, auth API, discovery & profiles
│   ├── posts/              # Achievement Posts (image upload) & Milestone Achievements
│   ├── engagement/         # Like, Comment, Follow, Event, EventRegistration, Skill, Notification
│   ├── requirements.txt
│   └── Dockerfile
├── Frontend/
│   ├── app/                # Next.js 14 App Router pages
│   └── src/                # components/, hooks/, lib/, providers/, context/, schemas/, types/
├── e2e/                    # Playwright API smoke tests
├── docs/                   # API reference & deployment guide
├── .github/workflows/      # CI pipeline
├── docker-compose.yml      # Local full-stack Docker setup (Postgres + Django + Next.js)
├── render.yaml             # Render backend + PostgreSQL blueprint
├── .env.example            # Unified environment variable template
├── SETUP.md                # Local development setup guide
└── PROJECT_AUDIT.md        # Initial codebase audit report
```

---

## Quick Start

See [SETUP.md](SETUP.md) for detailed instructions and troubleshooting.

### 1. Configure Environment
```bash
cp .env.example .env
```

### 2. Run Backend (Django)
```bash
cd Backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```
- API root: `http://localhost:8000/api/`
- Interactive OpenAPI docs: `http://localhost:8000/api/docs/`
- Health check: `http://localhost:8000/api/health/`

### 3. Run Frontend (Next.js)
```bash
cd Frontend
npm ci
npm run dev
```
- App: `http://localhost:3000`

### 4. Recalculate Leaderboard
```bash
cd Backend
python manage.py recalculate_leaderboard
```

---

## Verification Commands

```bash
# Backend
cd Backend
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test

# Frontend
cd Frontend
npm run lint
npx tsc --noEmit
npm run build
```

---

## Documentation

- [SETUP.md](SETUP.md) — Local environment setup & Docker guide
- [docs/API.md](docs/API.md) — REST API endpoint reference
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Production deployment guide (Vercel + Render/Railway + PostgreSQL + S3/R2)
- [PROJECT_AUDIT.md](PROJECT_AUDIT.md) — Baseline codebase audit

## Screenshots

*Add screenshots of the Campus Feed, Discover Students, Student Profile, Leaderboard, and Events pages under `docs/screenshots/` once deployed or populated with demo data.*

## Future Improvements

- Password reset via signed email link when SMTP is configured.
- Scheduled cron/Celery job for periodic leaderboard recalculation.
- Real-time notifications via WebSockets or Server-Sent Events.
- Content reporting and moderation panel for campus administrators.
- PDF export for student achievement portfolios.

## License

MIT — see [LICENSE](LICENSE).
