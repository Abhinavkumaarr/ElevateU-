# ElevateU Frontend (Next.js 14 App Router)

Single-architecture Next.js 14 frontend using TypeScript, Tailwind CSS, TanStack React Query v5, React Hook Form + Zod, and Axios.

## Commands

```bash
npm ci            # Install exact dependencies
npm run dev       # Start dev server on http://localhost:3000
npm run lint      # Run ESLint (next/core-web-vitals)
npm run typecheck # Run TypeScript (tsc --noEmit)
npm run build     # Build production bundle
npm run start     # Serve production build
```

## Environment Variables

Configure in `Frontend/.env.local` (or Vercel project settings):

```env
NEXT_PUBLIC_API_URL=http://localhost:8000/api
NEXT_PUBLIC_ALLOWED_EMAIL_DOMAIN=bennett.edu.in
```

See the root [README.md](../README.md) and [SETUP.md](../SETUP.md) for full-stack instructions.
