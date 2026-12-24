"""환경 변수 설정. 값은 저장소 최상위의 .env 파일이나 Docker가 넣어 준다."""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV_FILE, extra="ignore")

    database_url: str = "postgresql+psycopg://code_drawer:code_drawer@localhost:5432/code_drawer"
    ai_provider: str = "fake"
    ai_model: str = ""
    ai_api_key: str = ""


settings = Settings()
