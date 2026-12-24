"""서버 시작점."""

from fastapi import FastAPI

from api.health import router as health_router

app = FastAPI(title="Code Drawer API")
app.include_router(health_router, prefix="/api")
