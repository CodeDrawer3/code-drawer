import os

import pytest
from fastapi.testclient import TestClient

from api import health
from main import app

client = TestClient(app)


@pytest.mark.parametrize(("ready", "expected"), [(True, "ok"), (False, "error")])
def test_health_reports_database_state(monkeypatch, ready, expected):
    monkeypatch.setattr(health, "is_database_ready", lambda: ready)

    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": expected}


@pytest.mark.skipif(not os.getenv("TEST_WITH_DATABASE"), reason="데이터베이스가 있을 때만 실행")
def test_health_with_real_database():
    assert client.get("/api/health").json()["database"] == "ok"
