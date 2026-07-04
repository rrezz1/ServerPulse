# ServerPulse

A production-ready **DevOps Monitoring Dashboard** — a portfolio-grade full-stack application for monitoring servers, APIs, and applications in real time. Built with React, FastAPI, PostgreSQL, Redis, Celery, and WebSockets.

![Tech Stack](https://img.shields.io/badge/React-19-blue) ![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue) ![Docker](https://img.shields.io/badge/Docker-Compose-blue)

## Features

- **Real-time Dashboard** — Server health, CPU/RAM/disk metrics, API uptime, active alerts
- **Server Monitoring** — Add servers, collect metrics, view historical charts, process lists
- **API Monitoring** — HTTP health checks (GET/POST/PUT/DELETE), response time tracking, SSL status
- **Alert System** — Configurable thresholds, severity levels (info/warning/critical), email notifications
- **Notification Center** — In-app notifications with read/unread tracking
- **Log Viewer** — Filterable logs by level, server, project, date range
- **AI Diagnostics** — OpenAI-powered root cause analysis and optimization suggestions
- **Analytics** — Alert trends, server health scores, API availability charts
- **Authentication** — JWT with refresh tokens, email verification, password reset
- **Role-Based Access** — Admin and team member roles with project-level permissions
- **Monitoring Agent** — Lightweight Python agent for remote server metric collection
- **Dark/Light Mode** — Responsive design for desktop, tablet, and mobile

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| Frontend | React 19, TypeScript, Tailwind CSS, React Router, TanStack Query, Recharts, React Hook Form |
| Backend | FastAPI, SQLAlchemy, PostgreSQL, Alembic, JWT, Redis, Celery |
| Real-time | WebSockets |
| AI | OpenAI GPT-4o-mini (with rule-based fallback) |
| Infrastructure | Docker, Docker Compose, GitHub Actions |

## Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 20+ (for local frontend dev)
- Python 3.12+ (for local backend dev)

### Run with Docker

```bash
# Clone and start all services
git clone <repo-url> ServerPulse
cd ServerPulse
docker compose up --build
```

Services:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/api/docs

### Local Development

**Backend:**
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Start PostgreSQL and Redis (or use docker compose up postgres redis)
uvicorn app.main:app --reload --port 8000
```

**Celery Worker:**
```bash
celery -A app.workers.celery_app worker --loglevel=info
celery -A app.workers.celery_app beat --loglevel=info
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

### Monitoring Agent

Install on any server you want to monitor:

```bash
cd agent
pip install -r requirements.txt
python agent.py --token YOUR_AGENT_TOKEN --api-url http://your-serverpulse:8000 --interval 60
```

Get the agent token from the server detail page after adding a server.

## Project Structure

```
ServerPulse/
├── backend/           # FastAPI application
│   ├── app/
│   │   ├── api/routes/    # REST API endpoints
│   │   ├── core/          # Config, database, security
│   │   ├── models/        # SQLAlchemy models
│   │   ├── schemas/       # Pydantic schemas
│   │   ├── services/      # Email, AI services
│   │   ├── workers/       # Celery background tasks
│   │   └── websocket/     # WebSocket manager
│   └── alembic/       # Database migrations
├── frontend/          # React application
│   └── src/
│       ├── components/    # Reusable UI components
│       ├── contexts/      # Auth & theme providers
│       ├── pages/         # Route pages
│       ├── services/      # API client
│       └── types/         # TypeScript interfaces
├── agent/             # Python monitoring agent
├── .github/workflows/ # CI/CD pipeline
└── docker-compose.yml
```

## API Documentation

Interactive Swagger docs available at `/api/docs` when the backend is running.

Key endpoints:
- `POST /api/v1/auth/register` — Create account
- `POST /api/v1/auth/login` — Get JWT tokens
- `GET /api/v1/dashboard/stats` — Dashboard metrics
- `GET /api/v1/servers` — List servers
- `POST /api/v1/ai/analyze` — AI diagnostics
- `WS /ws/{token}` — Real-time WebSocket updates

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql+asyncpg://...` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379/0` |
| `SECRET_KEY` | JWT signing key | (change in production) |
| `OPENAI_API_KEY` | OpenAI API key for AI diagnostics | (optional) |
| `SMTP_HOST` | Email server for notifications | (optional) |
| `CORS_ORIGINS` | Allowed frontend origins | `http://localhost:5173` |

## License

MIT
