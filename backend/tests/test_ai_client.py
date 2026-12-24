import pytest

from ai.client import get_ai_client


def test_fake_client_returns_fixed_answer():
    client = get_ai_client("fake")

    assert client.generate("질문 1") == client.generate("질문 2")


def test_unknown_provider_is_rejected():
    with pytest.raises(ValueError, match="unknown-model"):
        get_ai_client("unknown-model")
