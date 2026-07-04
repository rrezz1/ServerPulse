from datetime import UTC, datetime, timedelta

import httpx
from celery import Celery
from celery.schedules import crontab
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.models import (
    Alert,
    AlertSeverity,
    AlertStatus,
    AlertType,
    APICheck,
    APIEndpoint,
    APIStatus,
    Notification,
    NotificationType,
    Server,
    ServerMetric,
    ServerStatus,
    User,
    UserSettings,
)
from app.services.email import send_alert_email

celery_app = Celery("serverpulse", broker=settings.REDIS_URL, backend=settings.REDIS_URL)
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    beat_schedule={
        "collect-server-metrics": {"task": "app.workers.tasks.collect_all_server_metrics", "schedule": 60.0},
        "check-api-health": {"task": "app.workers.tasks.check_all_apis", "schedule": 30.0},
        "detect-offline-servers": {"task": "app.workers.tasks.detect_offline_servers", "schedule": 120.0},
        "clean-old-metrics": {"task": "app.workers.tasks.clean_old_metrics", "schedule": crontab(hour=3, minute=0)},
    },
)

sync_engine = create_engine(settings.DATABASE_URL_SYNC)
SyncSession = sessionmaker(bind=sync_engine)


def _get_session() -> Session:
    return SyncSession()


@celery_app.task(name="app.workers.tasks.collect_all_server_metrics")
def collect_all_server_metrics():
    """Metrics are collected by the monitoring agent only — no simulated data."""
    pass


@celery_app.task(name="app.workers.tasks.check_all_apis")
def check_all_apis():
    with _get_session() as db:
        apis = db.execute(select(APIEndpoint)).scalars().all()
        for api in apis:
            _check_api(db, api)
        db.commit()


def _check_api(db: Session, api: APIEndpoint):
    start = datetime.now(UTC)
    is_success = False
    status_code = None
    response_time = 0.0
    error_msg = None
    ssl_valid = None

    try:
        with httpx.Client(timeout=10.0, verify=True) as client:
            response = client.request(
                method=api.method.value,
                url=api.url,
                headers=api.headers or {},
                content=api.body,
            )
            status_code = response.status_code
            response_time = (datetime.now(UTC) - start).total_seconds() * 1000
            is_success = 200 <= status_code < 400
            ssl_valid = api.url.startswith("https")
    except Exception as e:
        error_msg = str(e)
        response_time = (datetime.now(UTC) - start).total_seconds() * 1000

    check = APICheck(
        api_id=api.id,
        response_time_ms=round(response_time, 1),
        status_code=status_code,
        is_success=is_success,
        error_message=error_msg,
        ssl_valid=ssl_valid,
    )
    db.add(check)

    api.last_check_at = datetime.now(UTC)
    if is_success:
        api.last_success_at = datetime.now(UTC)
        api.status = APIStatus.UP
    else:
        api.last_failure_at = datetime.now(UTC)
        api.status = APIStatus.DOWN
        _create_api_alert(db, api, error_msg)

    recent_checks = db.execute(
        select(APICheck).where(APICheck.api_id == api.id).order_by(APICheck.checked_at.desc()).limit(100)
    ).scalars().all()
    if recent_checks:
        api.uptime_percentage = sum(1 for c in recent_checks if c.is_success) / len(recent_checks) * 100
        api.avg_response_time = sum(c.response_time_ms for c in recent_checks) / len(recent_checks)


@celery_app.task(name="app.workers.tasks.detect_offline_servers")
def detect_offline_servers():
    threshold = datetime.now(UTC) - timedelta(minutes=5)
    with _get_session() as db:
        servers = db.execute(
            select(Server).where(
                Server.last_seen_at < threshold,
                Server.status != ServerStatus.OFFLINE,
            )
        ).scalars().all()
        for server in servers:
            server.status = ServerStatus.OFFLINE
            server.health_score = 0
            _create_alert(db, server, AlertType.SERVER_OFFLINE, AlertSeverity.CRITICAL, 0)
        db.commit()


@celery_app.task(name="app.workers.tasks.clean_old_metrics")
def clean_old_metrics():
    cutoff = datetime.now(UTC) - timedelta(days=settings.METRICS_RETENTION_DAYS)
    with _get_session() as db:
        db.execute(
            ServerMetric.__table__.delete().where(ServerMetric.recorded_at < cutoff)
        )
        db.execute(
            APICheck.__table__.delete().where(APICheck.checked_at < cutoff)
        )
        db.commit()


def _create_alert(db: Session, server: Server, alert_type: AlertType, severity: AlertSeverity, value: float):
    existing = db.execute(
        select(Alert).where(
            Alert.server_id == server.id,
            Alert.alert_type == alert_type,
            Alert.status == AlertStatus.ACTIVE,
        )
    ).scalar_one_or_none()
    if existing:
        return

    titles = {
        AlertType.HIGH_CPU: f"High CPU on {server.name}",
        AlertType.HIGH_RAM: f"High RAM on {server.name}",
        AlertType.HIGH_DISK: f"Low disk space on {server.name}",
        AlertType.SERVER_OFFLINE: f"Server {server.name} is offline",
    }
    alert = Alert(
        project_id=server.project_id,
        server_id=server.id,
        alert_type=alert_type,
        severity=severity,
        title=titles.get(alert_type, f"Alert on {server.name}"),
        description=f"Threshold exceeded. Current value: {value:.1f}",
        current_value=value,
    )
    db.add(alert)
    _notify_project_owner(db, server.project_id, NotificationType.HIGH_CPU if alert_type == AlertType.HIGH_CPU else NotificationType.SERVER_OFFLINE, alert.title, alert.description)


def _create_api_alert(db: Session, api: APIEndpoint, error: str | None):
    existing = db.execute(
        select(Alert).where(
            Alert.api_id == api.id,
            Alert.alert_type == AlertType.API_DOWN,
            Alert.status == AlertStatus.ACTIVE,
        )
    ).scalar_one_or_none()
    if existing:
        return

    alert = Alert(
        project_id=api.project_id,
        api_id=api.id,
        alert_type=AlertType.API_DOWN,
        severity=AlertSeverity.CRITICAL,
        title=f"API {api.name} is down",
        description=error or "Health check failed",
    )
    db.add(alert)
    _notify_project_owner(db, api.project_id, NotificationType.API_DOWN, alert.title, alert.description)


def _notify_project_owner(db: Session, project_id, notif_type: NotificationType, title: str, message: str):
    from app.models import Project, UserSettings
    project = db.get(Project, project_id)
    if not project:
        return
    user = db.get(User, project.owner_id)
    if not user:
        return

    notification = Notification(
        user_id=user.id,
        notification_type=notif_type,
        title=title,
        message=message,
    )
    db.add(notification)

    settings = db.execute(
        select(UserSettings).where(UserSettings.user_id == user.id)
    ).scalar_one_or_none()
    if settings and settings.email_notifications:
        import asyncio
        try:
            asyncio.get_event_loop().run_until_complete(send_alert_email(user.email, title, message))
        except Exception:
            pass
