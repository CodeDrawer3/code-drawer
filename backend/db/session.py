"""데이터베이스 연결. DATABASE_URL만 바꾸면 로컬 Docker에서 Supabase로 옮길 수 있다."""

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

from config import settings

engine = create_engine(
    settings.database_url, pool_pre_ping=True, connect_args={"connect_timeout": 3}
)


def is_database_ready() -> bool:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return False
    return True
