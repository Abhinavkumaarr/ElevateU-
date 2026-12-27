# ElevateU — Deployment Guide

This guide outlines free/low-cost production deployment options using the unified configuration in this repository. **No cloud resources have been created automatically.**

---

## Recommended Architecture

| Component | Recommended Host | Alternative |
|---|---|---|
| **Frontend (Next.js 14)** | [Vercel](https://vercel.com) (Root Directory: `Frontend`) | Cloudflare Pages / Netlify |
| **Backend (Django + Gunicorn)** | [Render](https://render.com) (uses `render.yaml`, Root Dir: `Backend`) | Railway / Fly.io |
| **Database (PostgreSQL)** | [Neon](https://neon.tech) (free, no 30-day expiry) | [Supabase](https://supabase.com) / Railway PG |
| **Media Storage (Images)** | [Cloudflare R2](https://www.cloudflare.com/developer-platform/r2/) | AWS S3 |
| **Transactional Email (OTP)** | [Brevo](https://www.brevo.com) or Gmail App Password | [Resend](https://resend.com) (with own domain) |

---

## 1. Deploy Database (PostgreSQL via Neon)

Render's free PostgreSQL tier **expires after 30 days**, so **Neon** (free tier) is recommended for longer-running projects:

1. Create a free project on [neon.tech](https://neon.tech) (pick a region close to your users, e.g., Singapore `ap-southeast-1`).
2. Copy the PostgreSQL connection string (`postgresql://user:pass@ep-...neon.tech/neondb?sslmode=require`).
3. Set on the backend:
   - `DATABASE_URL=<your-neon-connection-string>`
   - `DB_SSL_REQUIRE=True`

---

## 2. Configure SMTP for OTP Email Delivery

`Backend/elevateu_backend/settings.py` automatically uses `django.core.mail.backends.smtp.EmailBackend` when `DEBUG=False`. Choose **one** provider:

### Option A: Brevo (Recommended — Free 300 emails/day, no custom domain required)
1. Create a free account at [brevo.com](https://www.brevo.com) and verify a sender email address.
2. Open **SMTP & API → SMTP** and create an SMTP key.
3. Set backend env vars:
   ```env
   EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
   EMAIL_HOST=smtp-relay.brevo.com
   EMAIL_PORT=587
   EMAIL_USE_TLS=True
   EMAIL_HOST_USER=<your-brevo-smtp-login>
   EMAIL_HOST_PASSWORD=<your-brevo-smtp-key>
   DEFAULT_FROM_EMAIL=<your-verified-sender-email>
   ```

### Option B: Gmail App Password (Simple for small pilot / campus testing)
1. Enable **2-Step Verification** on a dedicated Gmail account.
2. Generate a 16-character **App Password** under **Google Account → Security → App passwords**.
3. Set backend env vars:
   ```env
   EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USE_TLS=True
   EMAIL_HOST_USER=<your-gmail-address>
   EMAIL_HOST_PASSWORD=<16-char-app-password>
   DEFAULT_FROM_EMAIL=<your-gmail-address>
   ```

### Option C: Resend (Best if you own & verify a custom domain)
1. Add and verify your domain's DNS records in [resend.com](https://resend.com).
   *(Without a verified domain, Resend only delivers to your own account email.)*
2. Set `EMAIL_HOST=smtp.resend.com`, `EMAIL_PORT=587`, `EMAIL_USE_TLS=True`, `EMAIL_HOST_USER=resend`, `EMAIL_HOST_PASSWORD=<resend-api-key>`, `DEFAULT_FROM_EMAIL=noreply@your-verified-domain.com`.

---

## 3. Configure Persistent Image Storage (Required in Production)

> **Important:** `Backend/elevateu_backend/urls.py` only serves local `/media/` files when `DEBUG=True`. When `DEBUG=False` in production (and on PaaS hosts with ephemeral filesystems like Render/Railway), **uploaded avatars and post images will return `404` or disappear on restart unless S3 or Cloudflare R2 is configured.**

### Option A: Cloudflare R2 (Recommended — Free 10 GB/month, zero egress fees)
1. In Cloudflare Dashboard, go to **R2 Object Storage → Create bucket** (e.g., `elevateu-media`).
2. Under bucket **Settings → Public access**, enable the **R2.dev subdomain** (or attach a custom domain).
3. Copy the public hostname as a **bare hostname only** — **no `https://`, no trailing `/`, no `/media/`** (e.g., `pub-xxxxxxxx.r2.dev` or `cdn.yourdomain.com`).
4. Go to **R2 → Manage R2 API Tokens → Create API Token** with **Object Read & Write** scoped strictly to your bucket.
5. Set all 6 env vars on the backend:
   ```env
   AWS_STORAGE_BUCKET_NAME=elevateu-media
   AWS_S3_REGION_NAME=auto
   AWS_S3_ENDPOINT_URL=https://<account_id>.r2.cloudflarestorage.com
   AWS_S3_CUSTOM_DOMAIN=pub-xxxxxxxx.r2.dev
   AWS_ACCESS_KEY_ID=<r2-access-key-id>
   AWS_SECRET_ACCESS_KEY=<r2-secret-access-key>
   ```
   *Note: `settings.py` automatically strips any accidental `https://` or path from `AWS_S3_CUSTOM_DOMAIN`, and falls back to `{AWS_S3_ENDPOINT_URL}/{AWS_STORAGE_BUCKET_NAME}/media/` when a custom domain is not set. However, R2's private S3 API endpoint is not publicly readable, so `AWS_S3_CUSTOM_DOMAIN` is required for public image URLs on R2 (or set `AWS_S3_QUERYSTRING_AUTH=True` for signed URLs).*

### Option B: AWS S3
1. Create an S3 bucket (e.g., `ap-south-1` Mumbai) with a bucket policy granting public `s3:GetObject` strictly on `media/*` (never allow public write).
2. Create an IAM user scoped to `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on `arn:aws:s3:::<bucket>/media/*`.
3. Set `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_REGION_NAME=ap-south-1`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY` (leave `AWS_S3_ENDPOINT_URL` and `AWS_S3_CUSTOM_DOMAIN` empty unless using CloudFront).

*(Access keys `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are read directly from the process environment by `boto3`.)*

---

## 4. Deploy Backend (Render)

`render.yaml` is pre-configured for **Render Free Tier + external Neon PostgreSQL**:
- **Root directory:** `Backend`
- **Build command:** `pip install -r requirements.txt && python manage.py collectstatic --noinput`
- **Start command:** `python manage.py migrate --noinput && gunicorn elevateu_backend.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 90`
  *(Render Free Web Services do not support `preDeployCommand`, so idempotent migrations run before Gunicorn starts. On paid plans, move `migrate --noinput` into `preDeployCommand`.)*
- **Health check path:** `/api/health/`

### Render Free Tier Limitations
- Free web services sleep after ~15 minutes of inactivity (the first request takes ~30–50 seconds to wake up).
- Free tier does not include scheduled cron jobs. Refresh rankings manually via `python manage.py recalculate_leaderboard`, by calling `POST /api/rankings/calculate/` as a staff user, or by adding a cron job on a paid plan.

### Required Format Reminders
- `ALLOWED_HOSTS`: **bare hostname only**, e.g. `elevateu-backend.onrender.com` (no `https://`).
- `CORS_ALLOWED_ORIGINS` & `CSRF_TRUSTED_ORIGINS`: **full origin**, e.g. `https://your-app.vercel.app` (no trailing slash).

### Post-Deploy Backend Checks
1. Confirm `https://<your-backend>/api/health/` returns `{"status": "ok", "database": "ok"}`.
2. Create an admin user via Render Shell: `python manage.py createsuperuser`.
3. Run initial ranking calculation: `python manage.py recalculate_leaderboard`.

---

## 5. Deploy Frontend (Vercel)

1. Import your clean GitHub repository into [Vercel](https://vercel.com).
2. Set **Root Directory** to `Frontend`.
3. Set environment variables:
   - `NEXT_PUBLIC_API_URL=https://<your-backend>.onrender.com/api`
   - `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN=bennett.edu.in`
4. Deploy (`Frontend/vercel.json` handles `npm ci` and `npm run build`).
5. Copy your final Vercel URL back into `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` on Render.

*(For Docker builds, `NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN` is also passed as a build arg and env var in `Frontend/Dockerfile` and `docker-compose.yml`.)*

---

## 6. Production Security Checklist

- [ ] `DEBUG=False` and strong random `SECRET_KEY` set.
- [ ] `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` locked to real domains.
- [ ] Real SMTP provider tested with an actual campus email OTP delivery.
- [ ] Cloudflare R2 / AWS S3 bucket tested with an uploaded avatar and post image (verify URLs load after restart).
- [ ] No `.env`, `db.sqlite3`, `node_modules/`, `.venv/`, or `.next/` committed to Git.
- [ ] Default admin/test passwords rotated and never hardcoded in code.
