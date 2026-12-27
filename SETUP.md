# ElevateU — Local Setup Guide

## Prerequisites

- **Python** 3.12+ (recommended; verified on 3.14.7 as well)
- **Node.js** 20+ and **npm** 10+
- **Git**
- Optional: **Docker Desktop** for running PostgreSQL + backend + frontend in containers

---

## Option A: Local Development (SQLite, fastest)

### 1. Environment Variables
Copy the example file at the repository root:

```bash
cp .env.example .env
```

For local dev you can leave `DATABASE_URL` empty (uses `Backend/db.sqlite3`) and keep `EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend` so OTP verification codes print directly in the Django terminal.

### 2. Backend Setup

```bash
cd Backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies, apply migrations, and start Django:

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser   # optional, for /admin/ and /api/rankings/calculate/
python manage.py runserver 8000
```

### 3. Frontend Setup

In a new terminal:

```bash
cd Frontend
npm ci
```

Create `Frontend/.env.local` (gitignored) if your backend runs on a non-default URL:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN=bennett.edu.in
```

Start the dev server:

```bash
npm run dev
```

Visit `http://localhost:3000`.

### 4. Registering & Verifying Your First Student Account
1. Open `http://localhost:3000/register`.
2. Use an email matching `ALLOWED_EMAIL_DOMAINS` (default `@bennett.edu.in`).
3. Check the Django terminal output for the 6-digit OTP code.
4. Enter it on `/verify-email` to verify your account and sign in.

### 5. Recalculating Leaderboard Scores
Whenever you want to refresh rankings manually:

```bash
cd Backend
python manage.py recalculate_leaderboard
```

---

## Option B: Docker Compose (PostgreSQL)

```bash
cp .env.example .env
# Edit .env with strong local values for POSTGRES_PASSWORD and SECRET_KEY
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000/api/`
- Swagger UI: `http://localhost:8000/api/docs/`

Stop containers:
```bash
docker compose down
```

---

## Running E2E API Smoke Tests

Start backend on port `8000`, then:

```bash
cd e2e
npm install
SKIP_WEBSERVER=1 API_URL=http://localhost:8000/api npx playwright test
```

To include the authenticated CRUD flow, provide a verified test user via environment variables:
- `E2E_TEST_EMAIL`
- `E2E_TEST_PASSWORD`

---

## Troubleshooting

| Issue | Fix |
|---|---|
| `CORS error` in browser | Ensure `CORS_ALLOWED_ORIGINS` in `.env` includes `http://localhost:3000`. |
| OTP code not arriving locally | Check Django console stdout; local dev defaults to `console.EmailBackend`. |
| `SECRET_KEY ... must be set when DEBUG=False` | Set `DEBUG=True` locally, or generate a strong `SECRET_KEY` for production. |
| Uploaded images return 404 | Confirm `DEBUG=True` locally (Django serves `/media/` in dev). In prod configure S3/R2 storage. |
| `ALLOWED_HOSTS` error | Add `localhost,127.0.0.1` to `ALLOWED_HOSTS` in `.env`. |
