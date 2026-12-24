# Code Drawer

소스 코드를 기능별 "서랍"으로 나눠 보여 주는 웹 도구. 서버는 Python(FastAPI), 화면은 React(JavaScript), 데이터베이스는 PostgreSQL이다. 사용자와는 한국어로 대화한다.

## 기준 문서

코드를 고치기 전에 관련 문서를 먼저 읽는다. 코드가 문서와 달라져야 하면 사용자에게 알리고 같은 PR에서 문서도 고친다. [확정]·[제안]·[미정] 표시의 뜻은 PRD의 "문서 읽는 법"에 있다.

- `docs/PRD.md`: 목표, 사용자, 기능 ①~⑥, 성공 기준
- `docs/ARCHITECTURE.md`: 시스템 구조, 폴더, ERD
- `docs/API.md`: 화면과 서버가 주고받는 요청과 응답
- `docs/UI_DESIGN.md`: 화면 구성, 색과 글꼴, 사용자 흐름
- `docs/TEST_PLAN.md`: 테스트 범위, 정확도 측정 방법

## 실행

`docker compose up --build` 후 http://localhost:5173

## 검사

- 서버 (`backend/`에서, 가상환경 `.venv`): `ruff check .`, `ruff format --check .`, `pytest`
- 화면 (`frontend/`에서): `npm run lint`, `npm test`, `npm run build`

## 규칙

- `develop`에서 `feat/이름` 브랜치를 만들고 PR도 `develop`으로 연다. `main`과 `develop`에 직접 커밋하지 않는다.
- PR은 작게 나누고, 커밋은 `feat: 서랍 목록 화면 추가`처럼 쓴다.
- 화면 코드는 TypeScript가 아니라 JavaScript로 쓴다.
- AI 모델은 아직 정하지 않았다. `backend/ai/client.py`를 거쳐서만 부르고, 테스트는 `AI_PROVIDER=fake`로 돌린다.
- 분석할 코드는 읽기만 하고 절대 실행하지 않는다.
- 저장소는 공개다. API 키는 `.env`에만 두고, 키나 학번·연락처 같은 개인정보를 커밋하지 않는다.

## 스킬

- `/implement-feature`: 기능 구현
- `/pre-pr-check`: PR 전 점검
- `/measure-accuracy`: 정확도 측정
- `/log-ai-usage`: AI 활용 기록
