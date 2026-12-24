"""AI 모델 연결. 다른 코드는 get_ai_client()만 사용하고 특정 회사의 SDK를 직접 부르지 않는다."""

from typing import Protocol

from config import settings


class AIClient(Protocol):
    def generate(self, prompt: str) -> str: ...


class FakeAIClient:
    """정해진 답을 돌려주는 가짜 모델. 비용과 네트워크 없이 개발하고 테스트할 때 쓴다."""

    def generate(self, prompt: str) -> str:
        return "가짜 AI 응답"


def get_ai_client(provider: str | None = None) -> AIClient:
    """AI_PROVIDER에 맞는 모델을 고른다. 모델이 정해지면 여기에 분기를 추가한다."""
    name = provider or settings.ai_provider
    if name == "fake":
        return FakeAIClient()
    raise ValueError(f"지원하지 않는 AI_PROVIDER입니다: {name}")
