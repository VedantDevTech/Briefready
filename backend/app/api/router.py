"""Root API router aggregating all route modules."""

from fastapi import APIRouter

from app.api.routes.analysis import router as analysis_router
from app.api.routes.briefs import router as briefs_router
from app.api.routes.client_intake_ai import router as client_intake_ai_router
from app.api.routes.guest_demo import router as guest_demo_router
from app.api.routes.health import router as health_router
from app.api.routes.notifications import router as notifications_router
from app.api.routes.profiles import router as profiles_router
from app.api.routes.projects import router as projects_router
from app.api.routes.public_intake import router as public_intake_router
from app.api.routes.questionnaires import router as questionnaires_router
from app.api.routes.tokens import router as tokens_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(projects_router)
api_router.include_router(profiles_router)
api_router.include_router(public_intake_router)
api_router.include_router(client_intake_ai_router)
api_router.include_router(guest_demo_router)
api_router.include_router(tokens_router)
api_router.include_router(notifications_router)
api_router.include_router(analysis_router)
api_router.include_router(questionnaires_router)
api_router.include_router(briefs_router)
