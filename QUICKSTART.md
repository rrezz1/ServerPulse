# ServerPulse — Quick Start (Docker)

## One-time: start everything

```powershell
cd C:\Users\User\Dev\ServerPulse
docker compose up -d --build
```

Wait ~30 seconds, then open http://localhost:5173

**Login:** `rrezz-admin@serverpulse.dev` / `Rrezz123`

---

## Required extra command (server metrics)

Docker does **not** include the monitoring agent. Without it you will see:
- No CPU / RAM / disk charts
- Server status "offline" or "unknown"
- Empty resource usage on dashboard

**Run this in a second terminal and keep it open:**

```powershell
cd C:\Users\User\Dev\ServerPulse\agent
pip install -r requirements.txt
.\start-agent.ps1
```

Or use the all-in-one script:

```powershell
cd C:\Users\User\Dev\ServerPulse
.\scripts\start.ps1
```

---

## What each part does

| Feature | Needs |
|---------|--------|
| Login / UI | `docker compose up` |
| API health checks | Docker (celery-worker + celery-beat) |
| Server CPU/RAM/disk | **Agent** (`start-agent.ps1`) |
| Dashboard charts | **Agent** running |
| Logs page | Seed data (auto on first start) |
| Alerts | Agent or failed API checks |

---

## Useful commands

```powershell
# Check all containers are running
docker compose ps

# View logs
docker compose logs -f backend
docker compose logs -f celery-worker

# Re-seed user + server (resets monitoring data)
docker compose run --rm seed

# Stop everything
docker compose down

# Full reset including database
docker compose down -v
docker compose up -d --build
```

---

## Verify it works

```powershell
# API health
curl http://localhost:8000/health

# Agent test (after seed)
python scripts/test_monitoring.py
```
