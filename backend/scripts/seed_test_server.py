"""Seed ServerPulse with one test server and admin user.

Usage:
    python scripts/seed_test_server.py

Docker (auto-runs via compose):
    docker compose up seed
"""

import os
import platform
import random
import secrets
import socket
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import create_engine, delete, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.core.database import Base
from app.core.security import get_password_hash
from app.models import (
    APICheck,
    APIEndpoint,
    APIStatus,
    Alert,
    AlertSeverity,
    AlertStatus,
    AlertType,
    HTTPMethod,
    LogEntry,
    LogLevel,
    Notification,
    NotificationType,
    Project,
    Server,
    ServerMetric,
    ServerProcess,
    ServerStatus,
    User,
    UserRole,
    UserSettings,
)

sync_engine = create_engine(settings.DATABASE_URL_SYNC)
SessionLocal = sessionmaker(bind=sync_engine)

TEST_USER_EMAIL = os.environ.get("SEED_USER_EMAIL", "rrezz-admin@serverpulse.dev")
TEST_USER_PASSWORD = os.environ.get("SEED_USER_PASSWORD", "Rrezz123")
PROJECT_NAME = "ServerPulse"
API_NAME = "ServerPulse Health Check"
API_URL = os.environ.get("SEED_API_URL", "http://localhost:8000/health")
AGENT_API_URL = os.environ.get("SEED_AGENT_API_URL", "http://localhost:8000")


def _get_local_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except OSError:
        return "127.0.0.1"


SERVER_NAME = os.environ.get("SEED_SERVER_NAME", socket.gethostname())
SERVER_HOST = os.environ.get("SEED_SERVER_HOST", _get_local_ip())


def _clear_monitoring_data(db: Session) -> None:
    db.execute(delete(ServerMetric))
    db.execute(delete(ServerProcess))
    db.execute(delete(APICheck))
    db.execute(delete(Alert))
    db.execute(delete(LogEntry))
    db.execute(delete(Notification))
    db.execute(delete(Server))
    db.execute(delete(APIEndpoint))
    db.execute(delete(Project))
    db.commit()


def _ensure_user(db: Session) -> User:
    user = db.execute(select(User).where(User.email == TEST_USER_EMAIL)).scalar_one_or_none()
    if user:
        user.hashed_password = get_password_hash(TEST_USER_PASSWORD)
        user.full_name = "Rrezz Admin"
        user.role = UserRole.ADMIN
        user.is_verified = True
        user.is_active = True
        return user

    user = User(
        email=TEST_USER_EMAIL,
        hashed_password=get_password_hash(TEST_USER_PASSWORD),
        full_name="Rrezz Admin",
        role=UserRole.ADMIN,
        is_verified=True,
    )
    db.add(user)
    db.flush()
    db.add(UserSettings(user_id=user.id))
    return user


WEEK_AGO = timedelta(days=7)

LOG_TEMPLATES: list[tuple[str, LogLevel, str]] = [
    ("serverpulse-agent", LogLevel.INFO, "Agent connected — metrics collection started"),
    ("serverpulse-agent", LogLevel.INFO, "Heartbeat sent successfully (CPU {cpu}%, RAM {ram}%)"),
    ("serverpulse-agent", LogLevel.DEBUG, "Collected 10 top processes by CPU usage"),
    ("serverpulse-agent", LogLevel.WARNING, "Disk usage above 75% on primary volume"),
    ("serverpulse-agent", LogLevel.INFO, "Network counters updated: in={net_in}KB out={net_out}KB"),
    ("serverpulse-api", LogLevel.INFO, "Health check passed — response 12ms"),
    ("serverpulse-api", LogLevel.INFO, "GET /api/v1/dashboard/stats 200 OK"),
    ("serverpulse-api", LogLevel.WARNING, "Response time spike detected: 842ms on /api/v1/servers"),
    ("serverpulse-api", LogLevel.ERROR, "Database connection pool exhausted — retrying in 5s"),
    ("serverpulse-api", LogLevel.INFO, "Database connection pool recovered"),
    ("celery-worker", LogLevel.INFO, "Task check_all_apis completed in 1.2s"),
    ("celery-worker", LogLevel.INFO, "Task detect_offline_servers completed — 0 servers offline"),
    ("celery-worker", LogLevel.WARNING, "API health check failed for ServerPulse Health Check — timeout"),
    ("celery-worker", LogLevel.INFO, "Task clean_old_metrics completed — removed 1240 records"),
    ("postgres", LogLevel.WARNING, "Slow query detected (842ms): SELECT * FROM metrics WHERE server_id = $1"),
    ("postgres", LogLevel.INFO, "Checkpoint complete — wrote 2.4MB buffer"),
    ("redis", LogLevel.INFO, "Background saving terminated with success"),
    ("redis", LogLevel.DEBUG, "10000 changes in 60 seconds — saving"),
    ("nginx", LogLevel.INFO, '192.168.10.70 - - "GET /health HTTP/1.1" 200 42'),
    ("nginx", LogLevel.WARNING, "Upstream response timed out (110: Connection timed out)"),
    ("auth-service", LogLevel.INFO, "User rrezz-admin@serverpulse.dev logged in successfully"),
    ("auth-service", LogLevel.WARNING, "Failed login attempt from 203.0.113.44 — invalid credentials"),
    ("monitor", LogLevel.CRITICAL, "CPU usage sustained above 95% for 15 minutes on {server}"),
    ("monitor", LogLevel.ERROR, "Agent missed 3 consecutive heartbeats — marking server degraded"),
    ("monitor", LogLevel.INFO, "Alert resolved: High RAM on {server}"),
    ("monitor", LogLevel.INFO, "SSL certificate valid — expires in 89 days"),
    ("backup", LogLevel.INFO, "Nightly backup completed successfully (2.1 GB)"),
    ("backup", LogLevel.WARNING, "Backup job delayed — waiting for disk I/O"),
]


def _seed_week_history(
    db: Session,
    project: Project,
    server: Server,
    api: APIEndpoint,
    user: User,
    now: datetime,
) -> None:
    start = now - WEEK_AGO
    random.seed(42)

    # Project & server created ~1 week ago
    project.created_at = start + timedelta(hours=2)
    project.updated_at = now
    server.created_at = start + timedelta(hours=2, minutes=15)
    server.updated_at = now
    server.last_seen_at = now - timedelta(minutes=2)
    server.status = ServerStatus.HEALTHY
    server.health_score = 87.5

    # Hourly metrics for 7 days
    for hour in range(7 * 24):
        ts = start + timedelta(hours=hour)
        base_cpu = 25 + 20 * (1 + (hour % 24 - 12) ** 2 / 144)
        spike = 35 if hour in (89, 90, 134, 135) else 0
        cpu = min(98, base_cpu + spike + random.uniform(-5, 8))
        ram = min(92, 45 + random.uniform(-8, 12) + (10 if hour > 120 else 0))
        disk = min(88, 58 + hour * 0.02 + random.uniform(-1, 2))

        db.add(ServerMetric(
            server_id=server.id,
            cpu_usage=round(cpu, 1),
            ram_usage=round(ram, 1),
            disk_usage=round(disk, 1),
            network_in=round(random.uniform(800, 4500), 1),
            network_out=round(random.uniform(400, 2800), 1),
            uptime_seconds=86400 * 14 + hour * 3600,
            recorded_at=ts,
        ))

    # API checks every 30 min for 7 days
    success_rate = 0.97
    for i in range(7 * 24 * 2):
        ts = start + timedelta(minutes=30 * i)
        failed = random.random() > success_rate or i in (312, 313, 314)
        response_ms = random.uniform(800, 2200) if failed else random.uniform(8, 120)
        db.add(APICheck(
            api_id=api.id,
            response_time_ms=round(response_ms, 1),
            status_code=503 if failed else 200,
            response_size=42 if not failed else None,
            is_success=not failed,
            error_message="Connection timeout" if failed else None,
            ssl_valid=False,
            checked_at=ts,
        ))

    api.last_check_at = now - timedelta(minutes=1)
    api.last_success_at = now - timedelta(minutes=1)
    api.status = APIStatus.UP
    api.uptime_percentage = 97.2
    api.avg_response_time = 34.6

    # Alerts across the week
    alerts_data = [
        (start + timedelta(days=2, hours=14), AlertType.HIGH_CPU, AlertSeverity.WARNING, AlertStatus.RESOLVED,
         f"High CPU on {SERVER_NAME}", "CPU reached 78% for 10 minutes", 78.0, start + timedelta(days=2, hours=16)),
        (start + timedelta(days=4, hours=9), AlertType.SLOW_RESPONSE, AlertSeverity.WARNING, AlertStatus.RESOLVED,
         "API response time elevated", "Average response time exceeded 500ms", 842.0, start + timedelta(days=4, hours=11)),
        (start + timedelta(days=5, hours=22), AlertType.HIGH_RAM, AlertSeverity.CRITICAL, AlertStatus.RESOLVED,
         f"High RAM on {SERVER_NAME}", "Memory usage peaked at 89%", 89.0, start + timedelta(days=6, hours=1)),
        (start + timedelta(days=6, hours=18), AlertType.API_DOWN, AlertSeverity.CRITICAL, AlertStatus.RESOLVED,
         "API ServerPulse Health Check is down", "Connection timeout after 10s", None, start + timedelta(days=6, hours=18, minutes=45)),
    ]
    for created, atype, sev, status, title, desc, val, resolved in alerts_data:
        db.add(Alert(
            project_id=project.id,
            server_id=server.id if "CPU" in title or "RAM" in title else None,
            api_id=api.id if "API" in title else None,
            alert_type=atype,
            severity=sev,
            status=status,
            title=title,
            description=desc,
            current_value=val,
            created_at=created,
            resolved_at=resolved,
        ))

    # Notifications
    notifs = [
        (start + timedelta(days=2, hours=14), NotificationType.HIGH_CPU, "High CPU alert", f"CPU usage high on {SERVER_NAME}"),
        (start + timedelta(days=5, hours=22), NotificationType.HIGH_RAM, "High RAM alert", f"Memory usage critical on {SERVER_NAME}"),
        (start + timedelta(days=6, hours=18), NotificationType.API_DOWN, "API down", "ServerPulse Health Check failed"),
        (now - timedelta(hours=3), NotificationType.SYSTEM, "Weekly report ready", "7-day uptime summary: 97.2%"),
    ]
    for ts, ntype, title, msg in notifs:
        db.add(Notification(
            user_id=user.id,
            notification_type=ntype,
            title=title,
            message=msg,
            is_read=ts < now - timedelta(days=1),
            created_at=ts,
        ))

    # ~150 logs spread over 7 days (more during daytime, clustered around incidents)
    log_count = 0
    for day in range(7):
        day_start = start + timedelta(days=day)
        entries_today = random.randint(18, 28)
        for _ in range(entries_today):
            template = random.choice(LOG_TEMPLATES)
            service, level, msg = template
            ts = day_start + timedelta(
                hours=random.randint(6, 23),
                minutes=random.randint(0, 59),
                seconds=random.randint(0, 59),
            )
            cpu = round(random.uniform(20, 95), 1)
            ram = round(random.uniform(40, 88), 1)
            msg = msg.format(
                cpu=cpu, ram=ram, server=SERVER_NAME,
                net_in=random.randint(500, 4000),
                net_out=random.randint(200, 2500),
            )
            db.add(LogEntry(
                project_id=project.id,
                server_id=server.id if service != "auth-service" else None,
                service=service,
                level=level,
                message=msg,
                timestamp=ts,
            ))
            log_count += 1

    # Milestone logs at project start/end
    db.add(LogEntry(
        project_id=project.id, server_id=server.id, service="serverpulse-api",
        level=LogLevel.INFO, message=f"Project '{PROJECT_NAME}' created — monitoring {SERVER_NAME} ({SERVER_HOST})",
        timestamp=start + timedelta(hours=2),
    ))
    db.add(LogEntry(
        project_id=project.id, server_id=server.id, service="monitor",
        level=LogLevel.INFO, message=f"7-day uptime report: 97.2% availability, avg CPU 41%, avg RAM 52%",
        timestamp=now - timedelta(hours=1),
    ))


def seed() -> dict:
    Base.metadata.create_all(sync_engine)
    agent_token = secrets.token_urlsafe(32)

    with SessionLocal() as db:
        _clear_monitoring_data(db)
        user = _ensure_user(db)

        project = Project(
            name=PROJECT_NAME,
            description="Test monitoring project for Rrezz server",
            owner_id=user.id,
        )
        db.add(project)
        db.flush()

        server = Server(
            project_id=project.id,
            name=SERVER_NAME,
            description=f"Test server at {SERVER_HOST}",
            host=SERVER_HOST,
            environment="development",
            operating_system=platform.system(),
            tags=["test", "rrezz"],
            status=ServerStatus.UNKNOWN,
            agent_token=agent_token,
        )
        db.add(server)

        api = APIEndpoint(
            project_id=project.id,
            name=API_NAME,
            url=API_URL,
            method=HTTPMethod.GET,
            interval_seconds=60,
        )
        db.add(api)
        db.flush()

        now = datetime.now(UTC)
        _seed_week_history(db, project, server, api, user, now)
        db.commit()

        result = {
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD,
            "project": PROJECT_NAME,
            "server_name": SERVER_NAME,
            "server_host": SERVER_HOST,
            "agent_token": agent_token,
            "api_url": API_URL,
            "logs": "~170",
            "metrics": "168 hours",
        }

    agent_dir = Path(os.environ.get("AGENT_DIR", Path(__file__).resolve().parents[2] / "agent"))
    agent_dir.mkdir(parents=True, exist_ok=True)
    (agent_dir / ".env").write_text(
        f"AGENT_TOKEN={agent_token}\n"
        f"API_URL={AGENT_API_URL}\n"
        f"INTERVAL=30\n",
        encoding="utf-8",
    )

    return result


if __name__ == "__main__":
    info = seed()
    print("\nServerPulse test data seeded successfully.\n")
    print(f"  Login:      {info['email']} / {info['password']}")
    print(f"  Project:    {info['project']}")
    print(f"  Server:     {info['server_name']} ({info['server_host']})")
    print(f"  API check:  {info['api_url']}")
    print(f"  History:    {info.get('logs', '?')} logs, {info.get('metrics', '?')} of metrics")
    print(f"  Agent token saved to agent/.env\n")
    print("Next steps (Docker):")
    print("  1. docker compose up -d")
    print("  2. cd agent && .\\start-agent.ps1")
    print("  3. Open http://localhost:5173")
