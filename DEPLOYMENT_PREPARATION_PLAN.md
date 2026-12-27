# ElevateU — Deployment Preparation Plan

> **Status:** Planning & Read-Only Verification Complete (no deployment changes, Git changes, or cloud provisioning performed).  
> **Date:** 2026-12-27  
> **Current Milestone:** Phases 1–8 completed; ready to resolve minor config gaps and migrate to a clean independent GitHub repository before deploying.

---

## 1. Phase 6 (Testing & Debugging) Verification

Actual test files inspected and latest recorded test results verified directly from disk/logs:

| Test File | Tests | Latest Verified Result | Scope Covered |
|---|---:|---|---|
| `Backend/users/tests.py` | 15 tests | **PASS** (part of 36/36 in `task-451.log`, `21.076s`) | OTP generation, domain & duplicate email validation, password rules, unverified login block (`403`), email/username login, logout blacklist, expired OTP, DB attempt lockout, resend cooldown (`429`), `/me/` avatar upload + fake PNG rejection, password change, discovery search/filter, follow toggle, public PII redaction. |
| `Backend/posts/tests.py` | 6 tests | **PASS** | Signal-synced counts, Post CRUD & owner-only `403`, Pillow image upload validation, `feed=following`, `is_liked_by_user`, idempotent likes, comments CRUD & `403`, Achievements CRUD & `403`, no author email leaked. |
| `Backend/engagement/tests.py` | 8 tests | **PASS** | Generic `Engagement` CRUD & `403`, `prevent_self_follow` DB constraint, Events CRUD/RSVP/capacity/cancel, Skills CRUD/duplicate check/level 1–10 DB constraint/endorsements, Notifications scoping/unread count/mark read. |
| `Backend/core/tests.py` | 7 tests | **PASS** | `/api/health/` DB check, leaderboard formula (`2/3/5`), tie-ranking, stale row cleanup, invalid query param `400`, no email on leaderboard, admin-only recalculate, management command, Endorsements CRUD & `prevent_self_endorsement` constraint. |
| `e2e/tests/api.spec.ts` | 8 tests | **Rewritten, NOT executed** | Health, public PII checks, leaderboard validation, registration & unverified login block, env-gated authenticated CRUD lifecycle. (`e2e/node_modules/` is not installed yet.) |
| `Frontend` (`npm run lint`) | — | **PASS** (`task-469.log`) | `✔ No ESLint warnings or errors` |
| `Frontend` (`npx tsc --noEmit`) | — | **PASS** | `0 errors` |
| `Frontend` (`npm run build`) | 12 routes | **PASS** (`task-475.log`) | All static/dynamic Next.js 14 routes built cleanly. |

**Conclusion:** Phase 6 is **complete for backend unit/API tests, frontend lint, typecheck, and production build**. The **one test item still pending** is executing `e2e/tests/api.spec.ts` against a running staging/local backend (and installing `e2e/` dependencies first).

---

## 2. Documentation vs. Actual Implementation Comparison

I read [DEPLOYMENT_READINESS_REPORT.md](DEPLOYMENT_READINESS_REPORT.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) completely and compared them line-by-line against `Backend/elevateu_backend/settings.py`, `Backend/elevateu_backend/urls.py`, `render.yaml`, `docker-compose.yml`, `Frontend/Dockerfile`, `Frontend/vercel.json`, `Frontend/src/lib/constants.ts`, and `.env.example`.

### What Matches Correctly
- `Backend/elevateu_backend/settings.py` handles `ENVIRONMENT`, `DEBUG`, `SECRET_KEY` (fails closed when `DEBUG=False`), `ALLOWED_HOSTS`, `DATABASE_URL` (via `dj-database-url` with `DB_SSL_REQUIRE`), `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `ALLOWED_EMAIL_DOMAINS`, `REQUIRE_EMAIL_VERIFICATION`, `OTP_*`, `LEADERBOARD_WEIGHT_*`, `EMAIL_*`, and WhiteNoise static files.
- Security headers activate automatically when `DEBUG=False` (`SECURE_SSL_REDIRECT`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, HSTS, `nosniff`, `X_FRAME_OPTIONS=DENY`).
- `/api/health/` performs a real `SELECT 1` DB check and returns `{"status": "ok", "database": "ok"}`.
- `Frontend/vercel.json` is valid minimal Next.js config (`framework`, `installCommand`, `buildCommand`).
- All 36 backend tests, `next lint`, `tsc --noEmit`, and `next build` match what `DEPLOYMENT_READINESS_REPORT.md` states.

### Subtle Gaps / Discrepancies Found (Fix Before Deploying)

| # | Severity | Finding | Where Found | Impact |
|---|---|---|---|---|
| **1** | **High** | **Cloudflare R2 `MEDIA_URL` fallback bug.** When `AWS_STORAGE_BUCKET_NAME` is set without `AWS_S3_CUSTOM_DOMAIN`, `settings.py` constructs `https://<bucket>.s3.<region>.amazonaws.com/media/` — which is valid for AWS S3, **not** Cloudflare R2. | `Backend/elevateu_backend/settings.py` lines 206–209 | Uploaded images on R2 would return broken AWS URLs unless `AWS_S3_CUSTOM_DOMAIN` is set (without `https://`). |
| **2** | **High** | **Media is NOT served in production without S3/R2.** `docs/DEPLOYMENT.md` calls S3/R2 "strongly recommended", but `Backend/elevateu_backend/urls.py` only serves `MEDIA_URL` when `settings.DEBUG` is `True`. | `Backend/elevateu_backend/urls.py` lines 38–39 | On Render/Railway (`DEBUG=False`), uploaded avatars and post images will **404 immediately** unless S3/R2 is configured. |
| **3** | **High** | **Render Free Tier caveats on `render.yaml`.** Both `elevateu-db` and `elevateu-backend` use `plan: free`. Render free PostgreSQL databases **expire after 30 days**, and `preDeployCommand` is typically restricted on free web services (if rejected, migrations must run on start or manually). | `render.yaml` lines 5, 12, 14 | Blueprint deploy may fail or wipe data after 30 days if left on Render Free PG instead of Neon/Supabase. |
| **4** | **Medium** | **`NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN` missing from `.env.example`, `Frontend/Dockerfile`, and `docker-compose.yml`.** `Frontend/src/lib/constants.ts` reads it, and `docs/DEPLOYMENT.md` mentions it for Vercel, but Docker builds and `.env.example` omit it. | `.env.example`, `Frontend/Dockerfile`, `docker-compose.yml` | If you ever change the campus domain in Docker, the frontend UI validation would stay stuck on `bennett.edu.in`. |
| **5** | **Medium** | **No scheduled cron for leaderboard recalculation.** `docs/DEPLOYMENT.md` mentions scheduling `recalculate_leaderboard`, and `render.yaml` does not define a cron service (free Render has no cron). | `render.yaml`, `docs/DEPLOYMENT.md` | Rankings stay empty/stale until an admin hits `POST /api/rankings/calculate/` or runs the command (or an external cron pings a job). |
| **6** | **Low** | **Resend SMTP requires a verified domain.** `docs/DEPLOYMENT.md` shows `smtp.resend.com`, which restricts sending to your own account email unless you own & verify a domain. | `docs/DEPLOYMENT.md` lines 48–53 | Without a custom domain, **Gmail App Password** or **Brevo** free SMTP is easier for sending OTPs to `@bennett.edu.in` students. |
| **7** | **Low** | **No `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY` note for `settings.py`.** `boto3` reads them automatically from OS env vars (works on Render/Docker/local `.env` loaded by `django-environ`), but `docs/DEPLOYMENT.md` doesn't mention that `AWS_S3_CUSTOM_DOMAIN` must be a **bare hostname** (no `https://`, no trailing slash). | `settings.py` line 195, `docs/DEPLOYMENT.md` | Prevents misconfigured URLs like `https://https://...`. |

*(Note: Per your instructions, none of these files were modified yet. Wait for your approval if you want items 1, 3, and 4 patched before pushing.)*

---

## 3. Hosting Requirements, Prerequisites & Complete Environment Variables

### Recommended Free / Low-Cost Stack
| Layer | Best Free-Start Option | Why |
|---|---|---|
| **Frontend (Next.js 14)** | **Vercel** (Hobby/Free) | Native Next.js 14 support, automatic HTTPS, Root Directory = `Frontend`. |
| **Backend (Django + Gunicorn)** | **Render** (Web Service) or **Railway** | Simple GitHub auto-deploy; Python 3.12 runtime. *(Note: Render free web sleeps after ~15 min idle — first request takes ~30–50s to wake.)* |
| **Database (PostgreSQL)** | **Neon** (Free) or **Supabase** (Free) | Does **not** expire after 30 days (unlike Render Free PostgreSQL). |
| **Image Storage** | **Cloudflare R2** (Free 10 GB/mo, zero egress) or **AWS S3** | Required in production because `urls.py` only serves local `/media/` in `DEBUG=True`. |
| **SMTP (OTP Emails)** | **Brevo** (free 300/day) or **Gmail App Password** (dev/small pilot) or **Resend** (with own domain) | Required in production so students actually receive their 6-digit OTP codes. |

### Complete Backend Environment Variables (`Render` / `Railway`)

| Variable | Required? | Example / Production Value | Notes |
|---|---|---|---|
| `ENVIRONMENT` | Yes | `production` | Enables production defaults & SSL parsing. |
| `DEBUG` | Yes | `False` | Must be `False` in prod. |
| `SECRET_KEY` | Yes | *(50+ char random string)* | App refuses to start when `DEBUG=False` if empty. Generate via `python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"`. |
| `DATABASE_URL` | Yes | `postgresql://user:pass@host/db?sslmode=require` | From Neon / Supabase / Render PG. |
| `DB_SSL_REQUIRE` | Yes | `True` | Enforces TLS to PostgreSQL. |
| `ALLOWED_HOSTS` | Yes | `elevateu-api.onrender.com` | **Bare domain(s)** only, comma-separated, NO `https://`. |
| `CORS_ALLOWED_ORIGINS` | Yes | `https://your-app.vercel.app` | **Full origin** with `https://`, NO trailing slash. |
| `CSRF_TRUSTED_ORIGINS` | Yes | `https://your-app.vercel.app` | Same as above (include backend URL too if using `/admin/`). |
| `ALLOWED_EMAIL_DOMAINS` | Yes | `bennett.edu.in` | Comma-separated domains (no `@`). |
| `REQUIRE_EMAIL_VERIFICATION` | Yes | `True` | Blocks login until OTP verified. |
| `EMAIL_BACKEND` | Yes | `django.core.mail.backends.smtp.EmailBackend` | Default when `DEBUG=False`. |
| `EMAIL_HOST` | Yes | `smtp.gmail.com` or `smtp-relay.brevo.com` | From your SMTP provider. |
| `EMAIL_PORT` | Yes | `587` | Standard STARTTLS port. |
| `EMAIL_USE_TLS` | Yes | `True` | Required for port 587. |
| `EMAIL_HOST_USER` | Yes | *(SMTP login / email)* | From provider. |
| `EMAIL_HOST_PASSWORD` | Yes | *(App password / SMTP key)* | **Never** your regular email password. |
| `DEFAULT_FROM_EMAIL` | Yes | `ElevateU <noreply@yourdomain.com>` | Must be authorized by SMTP provider. |
| `AWS_STORAGE_BUCKET_NAME` | Yes (for uploads) | `elevateu-media` | Activates `S3Storage` in `settings.py`. |
| `AWS_ACCESS_KEY_ID` | Yes (for uploads) | *(Access Key ID)* | Read by `boto3` from environment. |
| `AWS_SECRET_ACCESS_KEY` | Yes (for uploads) | *(Secret Access Key)* | Read by `boto3` from environment. |
| `AWS_S3_REGION_NAME` | Yes (for uploads) | `ap-south-1` (AWS) or `auto` (R2) | Required by `boto3`. |
| `AWS_S3_ENDPOINT_URL` | R2 only | `https://<account_id>.r2.cloudflarestorage.com` | Leave blank for standard AWS S3. |
| `AWS_S3_CUSTOM_DOMAIN` | **R2: Yes** / S3: opt | `pub-xxxxxxxx.r2.dev` or `cdn.yourdomain.com` | **Hostname only** — NO `https://`, NO `/media/`. |
| `LEADERBOARD_WEIGHT_LIKE` | Optional | `2` | Defaults: `2 / 3 / 5`. |
| `LEADERBOARD_WEIGHT_COMMENT` | Optional | `3` | |
| `LEADERBOARD_WEIGHT_FOLLOW` | Optional | `5` | |
| `MAX_POST_IMAGE_SIZE_MB` | Optional | `5` | |
| `MAX_AVATAR_SIZE_MB` | Optional | `2` | |
| `REDIS_URL` | Optional | *(empty by default)* | Defaults to `LocMemCache`. |

### Complete Frontend Environment Variables (`Vercel` — Root Directory: `Frontend`)

| Variable | Required? | Example / Production Value | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Yes | `https://elevateu-api.onrender.com/api` | Must end with `/api`, no trailing slash. |
| `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN` | Recommended | `bennett.edu.in` | Matches backend `ALLOWED_EMAIL_DOMAINS`. |

### Current Blockers Before Going Live
1. No independent GitHub repo exists yet (current folder still has legacy remote + 88 tracked `frontend/.next/*` files).
2. No cloud PostgreSQL, SMTP credentials, or S3/R2 bucket provisioned yet.
3. `e2e/tests/api.spec.ts` has not been executed yet against a live backend.

---

## 4. How to Configure PostgreSQL, SMTP & S3/R2

### A. PostgreSQL (Recommended: Neon Free Tier)
1. Sign up at [neon.tech](https://neon.tech) and create a project (e.g., `elevateu-prod`, region closest to India such as `ap-southeast-1` Singapore).
2. Copy the **pooled/direct connection string** (`postgresql://user:password@ep-...neon.tech/neondb?sslmode=require`).
3. On your backend host, set:
   - `DATABASE_URL=<your-neon-connection-string>`
   - `DB_SSL_REQUIRE=True`
4. Run `python manage.py migrate --noinput` (either automatically via deploy command or once from your backend shell).
5. Create an admin account: `python manage.py createsuperuser`.
   - *(Alternative: Supabase free Postgres works identically — copy its Session/Transaction URI. Avoid Render Free PG for long-term use because it expires after 30 days.)*

### B. SMTP for OTP Email Delivery
Choose **one** option:
- **Option 1 — Brevo (recommended free, no domain needed for small launch):**
  1. Sign up at [brevo.com](https://www.brevo.com) → verify your sender email address.
  2. Go to **SMTP & API → SMTP** and generate an SMTP key.
  3. Set:
     - `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`
     - `EMAIL_HOST=smtp-relay.brevo.com`
     - `EMAIL_PORT=587`
     - `EMAIL_USE_TLS=True`
     - `EMAIL_HOST_USER=<your-brevo-smtp-login>`
     - `EMAIL_HOST_PASSWORD=<your-brevo-smtp-key>`
     - `DEFAULT_FROM_EMAIL=<your-verified-sender-email>`
- **Option 2 — Gmail App Password (simplest for campus pilot/testing):**
  1. Enable **2-Step Verification** on a dedicated Gmail account.
  2. Create an **App Password** (16 characters) in Google Account → Security → App passwords.
  3. Set `EMAIL_HOST=smtp.gmail.com`, `EMAIL_PORT=587`, `EMAIL_USE_TLS=True`, `EMAIL_HOST_USER=<gmail>`, `EMAIL_HOST_PASSWORD=<16-char-app-password>`, `DEFAULT_FROM_EMAIL=<gmail>`.
- **Option 3 — Resend (best if you own a custom domain):**
  1. Verify your domain's DNS records in [resend.com](https://resend.com).
  2. Set `EMAIL_HOST=smtp.resend.com`, `EMAIL_PORT=587`, `EMAIL_USE_TLS=True`, `EMAIL_HOST_USER=resend`, `EMAIL_HOST_PASSWORD=<resend-api-key>`, `DEFAULT_FROM_EMAIL=noreply@your-verified-domain.com`.

### C. Persistent Image Uploads (Cloudflare R2 or AWS S3)
- **Option 1 — Cloudflare R2 (recommended: free 10 GB/month, no egress fees):**
  1. Create a Cloudflare account → **R2 Object Storage → Create bucket** (e.g., `elevateu-media`).
  2. Under bucket **Settings → Public access**, enable the **R2.dev subdomain** (or attach a custom domain) and copy the hostname **without `https://`** (e.g., `pub-abc123.r2.dev`).
  3. Go to **R2 → Manage R2 API Tokens → Create API Token** with **Object Read & Write** scoped to `elevateu-media`.
  4. Copy the **Access Key ID**, **Secret Access Key**, and **S3 Endpoint URL** (`https://<account_id>.r2.cloudflarestorage.com`).
  5. Set all 6 env vars on your backend:
     - `AWS_STORAGE_BUCKET_NAME=elevateu-media`
     - `AWS_S3_REGION_NAME=auto`
     - `AWS_S3_ENDPOINT_URL=https://<account_id>.r2.cloudflarestorage.com`
     - `AWS_S3_CUSTOM_DOMAIN=pub-abc123.r2.dev` *(**required** for R2, hostname only!)*
     - `AWS_ACCESS_KEY_ID=<key-id>`
     - `AWS_SECRET_ACCESS_KEY=<secret-key>`
- **Option 2 — AWS S3:**
  1. Create an S3 bucket in `ap-south-1` (Mumbai) allowing public `s3:GetObject` strictly on `media/*` (via bucket policy) — never allow public write.
  2. Create an IAM user with programmatic access restricted to `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on `arn:aws:s3:::your-bucket/media/*`.
  3. Set `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_REGION_NAME=ap-south-1`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (leave `AWS_S3_ENDPOINT_URL` and `AWS_S3_CUSTOM_DOMAIN` blank unless using CloudFront).

---

## 5. Clean Independent GitHub Repository Migration Plan

### Why Copy Instead of Pushing the Old `.git/` History?
Our read-only `git ls-files` audit confirmed:
- `Backend/db.sqlite3` tracked: **0** (exists locally on disk — must stay excluded!)
- `Backend/.venv/` tracked: **0** (exists locally on disk — must stay excluded!)
- `Frontend/node_modules/` tracked: **0** (exists locally on disk — must stay excluded!)
- `.env` / `Backend/.env` / `Frontend/.env` / `Frontend/.env.local`: **none exist, 0 tracked**
- **Legacy `frontend/.next/` tracked count: `88` files** in the existing repo history (lowercase `frontend` vs. `Frontend` on Windows).

Starting a **fresh copy** outside this folder guarantees **zero** `.next/`, `db.sqlite3`, `.venv/`, `node_modules/`, or `.env` files — and **zero** legacy bloated/obsolete history — ever enter your new independent repository, while leaving the original `elevateu123` folder and its `.git` history completely intact.

### Files/Folders to Exclude Explicitly
- `.git/` (from the old repo)
- `Backend/db.sqlite3` and any `*.sqlite3`
- `Backend/.venv/` (and any `venv/`, `.venv/`)
- `Backend/media/`, `Backend/staticfiles/`, `__pycache__/`, `*.pyc`
- `Frontend/node_modules/`
- `Frontend/.next/` (and any lowercase `frontend/.next/` or `out/`)
- `Frontend/tsconfig.tsbuildinfo` (and any `*.tsbuildinfo`)
- `e2e/node_modules/`, `e2e/test-results/`, `e2e/playwright-report/`
- `.env`, `.env.*` (KEEP `.env.example`!)

### Safe Copy Strategy (Manual Commands — NOT Run Yet)
When you are ready and approve:
1. Create a brand-new empty folder (e.g., `C:\Users\Dell\OneDrive\Desktop\elevateu-clean`).
2. Copy everything from `elevateu123` **excluding** the folders/files listed above (e.g., using Windows `robocopy` with `/XD` and `/XF`).
3. Verify the clean folder has **no** `.venv`, `node_modules`, `.next`, `db.sqlite3`, or `.env` files.
4. Initialize a fresh Git repo inside the **new** folder (`git init -b main`), inspect `git status` and `git add -n .` (dry-run!) before staging/committing, then connect it to your brand-new empty GitHub repository and push.

---

## 6. Beginner-Friendly Next Steps (One Step at a Time)

Do **not** skip ahead — complete one step, verify it works, then move to the next:

1. **Step 1 — Approve small config polish (optional, quick):** Tell me if you want me to fix the 3 small config mismatches I caught above (`NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN` in `.env.example`/`Frontend/Dockerfile`/`docker-compose.yml`, updating `docs/DEPLOYMENT.md` for R2 bare hostname + Brevo/Gmail SMTP, and documenting Neon PG + Render start-command migration option).
2. **Step 2 — Create your new empty GitHub repo:** On GitHub, click **New repository** (e.g., `elevateu`), keep it **empty** (do NOT check "Add a README" or ".gitignore").
3. **Step 3 — Make a clean copy of the project:** Copy the clean source files to a new folder excluding `Backend/db.sqlite3`, `Backend/.venv/`, `Frontend/node_modules/`, `Frontend/.next/`, `Frontend/tsconfig.tsbuildinfo`, `.git/`, and any `.env` files.
4. **Step 4 — Inspect & push the new repo:** Run `git init -b main`, double-check `git status` (make sure none of the excluded folders/files appear), then commit and push to your new empty GitHub repo.
5. **Step 5 — Create your PostgreSQL database:** Sign up on Neon (free, no 30-day expiry), create a database, and save the `DATABASE_URL`.
6. **Step 6 — Set up SMTP email:** Create a free Brevo account (or Gmail App Password) and save the SMTP host, user, and password/key.
7. **Step 7 — Set up image storage:** Create a free Cloudflare R2 bucket, enable public `r2.dev` access, create an API token, and save the 6 `AWS_*` values.
8. **Step 8 — Deploy the Backend on Render:** Connect your new GitHub repo, set Root Directory to `Backend`, paste the backend environment variables, deploy, and open `https://<your-backend>/api/health/` to confirm `{"status": "ok", "database": "ok"}`.
9. **Step 9 — Deploy the Frontend on Vercel:** Import the same GitHub repo, set Root Directory to `Frontend`, add `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN`, deploy, then copy your Vercel URL back into `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` on Render.
10. **Step 10 — Test live:** Register a real campus email, verify the OTP arrives, upload an avatar + post image, confirm images survive a backend restart, and run `python manage.py recalculate_leaderboard`.

---

## 7. Confirmation of No Side Effects

- No Git remotes modified.
- No repositories created.
- No commits or pushes made.
- No cloud resources provisioned or deployed.
- No application source code modified during this preparation review.
