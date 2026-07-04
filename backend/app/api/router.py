from fastapi import APIRouter

from app.api.routes import auth, projects, servers, apis, alerts, notifications, logs, dashboard, ai, teams

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(projects.router)
api_router.include_router(servers.router)
api_router.include_router(apis.router)
api_router.include_router(alerts.router)
api_router.include_router(notifications.router)
api_router.include_router(logs.router)
api_router.include_router(dashboard.router)
api_router.include_router(ai.router)
api_router.include_router(teams.router)
