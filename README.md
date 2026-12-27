# ElevateU 🚀

**A Campus Achievement-Sharing & Student Networking Platform**

ElevateU is a full-stack university platform where students can showcase their achievements, build digital portfolios, connect with peers, discover campus events, endorse skills, and track their progress through campus leaderboards.

Built using **Next.js 14, Django REST Framework, and PostgreSQL**, ElevateU aims to create a centralized space for recognizing and celebrating student accomplishments.

## 🌐 Live Deployment

- **Frontend:** [https://elevate-u-ochre.vercel.app](https://elevate-u-ochre.vercel.app)
- **Backend:** [https://elevateu-backend-production.onrender.com](https://elevateu-backend-production.onrender.com)
- **Source Code:** [GitHub Repository](https://github.com/Abhinavkumaarr/ElevateU-)

> **Deployment note:** The frontend and backend are deployed and connected. Email verification delivery is still pending SMTP configuration.

---

## ✨ Key Features

### 1. Campus-Verified Authentication
- University email registration restricted to configurable domains (default: `bennett.edu.in`).
- Six-digit email OTP verification with expiry, attempt limits, and resend cooldown.
- Login using email or username.
- JWT access and refresh token authentication.
- Token rotation, logout blacklisting, and password change support.

### 2. Achievement Feed & Posts
- Share achievements with titles, descriptions, categories, and images.
- Upload JPEG, PNG, and WebP images with file validation.
- Explore and Following feeds.
- Search and filter achievements by category.
- Edit and delete your own posts.
- Like and comment on achievements.

### 3. Student Profiles & Discovery
- Search students by name, major, interests, and skills.
- Personalized student profiles and digital portfolios.
- Profile pictures, biographies, departments, and academic years.
- Follow and connect with other students.
- Skill endorsements from peers.
- Public API responses protect student email addresses.

### 4. Campus Leaderboard
- Centralized achievement scoring system:

  `Score = (Likes × 2) + (Comments × 3) + (Followers × 5)`

- Configurable scoring weights.
- Overall and category-based rankings.
- Weekly, monthly, and all-time leaderboards.
- Competition ranking with tie handling.

### 5. University Events & RSVPs
- Browse upcoming and past university events.
- Filter events by category.
- Host and publish events.
- Register for or cancel event participation.
- Event capacity management.

### 6. In-App Notifications
- Notifications for likes, comments, follows, skill endorsements, and event RSVPs.
- Unread notification indicators.
- Mark notifications as read.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS |
| State Management | TanStack React Query v5 |
| Forms & Validation | React Hook Form, Zod |
| API Communication | Axios |
| Backend | Python, Django 5.2, Django REST Framework |
| Authentication | SimpleJWT |
| Database | SQLite (local development), PostgreSQL (production) |
| Media Storage | Local filesystem (development), S3-compatible object storage (production) |
| API Documentation | drf-spectacular, OpenAPI 3 |
| Deployment | Vercel, Render, Neon |
| Testing | Django TestCase, Playwright, ESLint, TypeScript |
| CI/CD | GitHub Actions |

---

## 🏗️ Architecture

```text
ElevateU/
│
├── Backend/
│   ├── elevateu_backend/    # Django configuration and API routing
│   ├── core/                # Shared utilities and leaderboard logic
│   ├── users/               # Authentication and student profiles
│   ├── posts/               # Achievement posts and portfolios
│   ├── engagement/          # Likes, comments, follows and events
│   ├── requirements.txt
│   └── Dockerfile
│
├── Frontend/
│   ├── app/                 # Next.js App Router pages
│   └── src/
│       ├── components/
│       ├── hooks/
│       ├── lib/
│       ├── providers/
│       ├── context/
│       ├── schemas/
│       └── types/
│
├── e2e/                     # Playwright API tests
├── docs/                    # Project documentation
├── .github/workflows/       # GitHub Actions CI
├── docker-compose.yml
├── render.yaml
├── .env.example
├── SETUP.md
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

- Python 3.12+
- Node.js 18+
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Abhinavkumaarr/ElevateU-.git
cd ElevateU-
```

### 2. Configure Environment Variables

Copy the example environment file:

```bash
# Windows PowerShell
Copy-Item .env.example .env
```

Configure the required environment variables in `.env` according to the setup guide.

### 3. Set Up the Backend

```bash
cd Backend

python -m venv .venv

# Windows
.venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Apply database migrations
python manage.py migrate

# Create an administrator account
python manage.py createsuperuser

# Start the development server
python manage.py runserver 8000
```

Backend API:

- API: `http://localhost:8000/api/`
- API documentation: `http://localhost:8000/api/docs/`
- Health check: `http://localhost:8000/api/health/`

### 4. Set Up the Frontend

Open another terminal:

```bash
cd Frontend

# Install dependencies
npm ci

# Start development server
npm run dev
```

Frontend:

`http://localhost:3000`

### 5. Recalculate the Leaderboard

From the backend directory:

```bash
python manage.py recalculate_leaderboard
```

For Docker-based setup, refer to [SETUP.md](SETUP.md).

---

## 🧪 Verification & Testing

### Backend

```bash
cd Backend

python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
```

### Frontend

```bash
cd Frontend

npm run lint
npx tsc --noEmit
npm run build
```

---

## 📚 Documentation

- [Local Setup Guide](SETUP.md)
- [API Documentation](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Project Audit](PROJECT_AUDIT.md)

---

## 📸 Screenshots

Screenshots of the following pages will be added as the deployed application is populated and tested:

- Campus Achievement Feed
- Student Discovery
- Student Profile
- Campus Leaderboard
- University Events

---

## 🔮 Future Improvements

- Complete production email verification and password reset.
- Scheduled leaderboard recalculation.
- Real-time notifications using WebSockets or Server-Sent Events.
- Content reporting and moderation tools for university administrators.
- PDF export for student achievement portfolios.
- Expanded analytics and student engagement insights.

---

## 📄 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

---

**Built to help students showcase their achievements, connect with peers, and grow together.**
