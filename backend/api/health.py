"""서버와 데이터베이스 상태 확인."""

from fastapi import APIRouter

from db.session import is_database_ready

router = APIRouter()


@router.get("/health")
def read_health() -> dict[str, str]:
    return {"status": "ok", "database": "ok" if is_database_ready() else "error"}
