# Code Drawer

소스 코드를 기능별 "서랍"으로 나눠 보여 주는 웹 도구입니다. 지금은 화면, 서버, 데이터베이스가 연결되는 기본 뼈대만 있습니다.

## 실행

[Docker Desktop](https://www.docker.com/products/docker-desktop/)을 켠 뒤 실행합니다.

```
docker compose up --build
```

- 화면: http://localhost:5173
- 서버 API 문서: http://localhost:8000/docs

끝낼 때는 `Ctrl+C`를 누릅니다. 데이터베이스 내용까지 지우려면 `docker compose down -v`를 실행합니다.

`requirements.txt`나 `package.json`이 바뀌면 `docker compose up --build -V`로 다시 켭니다.

AI 설정을 바꾸려면 `.env.example`을 `.env`로 복사해 고칩니다. `.env`는 저장소에 올리지 않습니다.

## 검사 도구 설치

Claude Code의 hook과 로컬 검사에 필요합니다. Python 3.13과 Node.js 24를 설치한 뒤 한 번만 실행합니다.

macOS:

```
cd backend
python3.13 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cd ../frontend
npm ci
```

Windows:

```
cd backend
py -3.13 -m venv .venv
.venv\Scripts\pip install -r requirements-dev.txt
cd ..\frontend
npm ci
```

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `frontend/` | React 화면 |
| `backend/api/` | 화면과 주고받는 API |
| `backend/analyzer/` | 코드 구조 추출, 호출 연결 |
| `backend/ai/` | AI 모델 연결, 분류, 질의 |
| `backend/db/` | 테이블 정의, 저장과 조회 |
| `evaluation/` | 정답 데이터와 측정 결과 |
| `docs/` | 기준 문서와 AI 활용 기록 |
| `.claude/` | Claude Code 스킬과 hook |

## 작업 순서

1. `develop`에서 `feat/이름` 브랜치를 만듭니다.
2. `develop`으로 PR을 열고 자동 검사(`backend`, `frontend`)를 통과하면 합칩니다.
3. 큰 기능이 끝나면 `develop`을 `main`에 합칩니다.
# code-drawer
# code-drawer
