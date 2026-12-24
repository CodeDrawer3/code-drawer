# Code Drawer 시스템 구조 (ARCHITECTURE)

> 상태: 초안 (2026-12-25). 팀 검토 전입니다. [확정]·[제안]·[미정]의 뜻은 [PRD.md](PRD.md#문서-읽는-법)에 있습니다.
> 이 문서는 **부품의 역할과 경계, 분석 순서, 데이터 구조**를 정합니다.

## 1. 기술 구성

| 부분 | 기술 | 상태 |
| --- | --- | --- |
| 화면 | React, JavaScript | 확정 |
| 서버 | Python, FastAPI | 확정 |
| 데이터베이스 | 로컬은 Docker로 띄운 PostgreSQL, 배포할 때는 Supabase | 확정 |
| 저장소 | GitHub `CodeDrawer3` 조직의 공개 저장소 1개 | 확정 |
| 자동 검사 | GitHub Actions | 제안 |
| 버전 | Python 3.13, Node.js 24, PostgreSQL 17 | 제안 |
| 화면 빌드 | Vite | 제안 |
| 코드 구문 분석 | tree-sitter (Python, JavaScript, TypeScript 문법) | 제안 |
| 데이터베이스 연결 | SQLAlchemy | 제안 |
| 관계도 | React Flow(`@xyflow/react`), 자동 배치는 dagre | 제안 |
| AI 모델 | 팀 논의 후 결정 | 미정 |
| 배포 | Vercel 무료 요금제를 우선 후보로 가정 | 미정 |

## 2. 전체 구조

```mermaid
flowchart LR
    U[사용자] --> FE["화면<br/>frontend/"]
    FE -->|"/api 요청"| API["API<br/>backend/api/"]
    API --> AN["분석기<br/>backend/analyzer/"]
    API --> AI["AI 연결<br/>backend/ai/"]
    API --> DB["저장·조회<br/>backend/db/"]
    DB --> PG[(PostgreSQL)]
    API -->|"공개 저장소 받기"| GH[GitHub]
    AI -.->|"미정"| M[AI 모델]
```

### 폴더와 책임

| 폴더 | 하는 일 | 하지 않는 일 |
| --- | --- | --- |
| `frontend/` | 화면, 서랍 UI, 관계도 | 코드 분석, AI 직접 호출 |
| `backend/api/` | 요청 확인, 응답 만들기, 분석 순서 진행 | 구문 분석, SQL 직접 작성 |
| `backend/analyzer/` | 구조 추출, 호출 연결 | 네트워크, 데이터베이스, AI 사용 |
| `backend/ai/` | AI 모델 연결, 설명, 분류, 질의 | 데이터베이스 직접 접근 |
| `backend/db/` | 테이블 정의, 저장과 조회 | 분류나 분석 판단 |
| `backend/tests/` | 서버 테스트 | |
| `evaluation/` | 정답 데이터, 측정 코드, 결과 | |
| `docs/` | 문서 5개, AI 활용 기록 | |

**지켜야 할 경계 [제안]**

1. `analyzer`는 문자열을 받아 결과를 돌려주는 순수한 코드로 만듭니다. 데이터베이스와 AI 없이 테스트할 수 있어야 합니다.
2. AI 모델 회사의 라이브러리는 `backend/ai/providers/` 안에서만 `import`합니다.
3. `analyzer`, `ai`, `db`는 서로를 부르지 않고, `api`가 셋을 이어 줍니다.
4. 화면은 [API.md](API.md)에 있는 주소만 부릅니다.

## 3. 분석 흐름

구조와 호출 관계는 규칙으로 뽑고, 설명과 분류만 AI에 맡깁니다.

```mermaid
flowchart TD
    A["1. 코드 받기<br/>fetching"] --> B["2. 구조 추출<br/>parsing"]
    B --> C["3. 호출 연결<br/>linking"]
    C --> D["4. 설명과 분류<br/>organizing"]
    D --> E["5. 서랍 추가와 마무리<br/>finishing"]
    E --> F["완료<br/>ready"]
    A & B & C & D & E -.->|"계속할 수 없는 오류"| X["실패<br/>failed"]
```

영문은 `projects.stage`와 `projects.status`에 저장하는 값입니다.

### 3.1 코드 받기

- 분석할 확장자: `.py`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, `.cts`
- 제외할 폴더: `node_modules`, `venv`, `.venv`, `env`, `__pycache__`, `site-packages`, `dist`, `build`, `out`, `.next`, `coverage`, `vendor`, 그리고 `.git`을 포함해 점(`.`)으로 시작하는 폴더
- 제외할 파일: `.env*`, `*.min.js`, `*.d.ts`, 1MB를 넘는 파일, UTF-8로 읽을 수 없는 파일
- 화면은 전송 전에 한 번, 서버는 받은 뒤 다시 한 번 거릅니다. 화면의 검사만 믿지 않습니다.
- GitHub는 `https://github.com/{owner}/{repo}` 형식만 받습니다. 주소에서 소유자와 저장소 이름만 꺼내 `https://github.com/{owner}/{repo}/archive/HEAD.zip`을 요청합니다. 사용자가 적은 주소를 그대로 요청하지 않습니다.
- 압축 파일은 디스크에 풀지 않고 메모리에서 읽습니다. 압축 파일은 50MB, 읽어 들인 소스 합계는 20MB에서 중단합니다.

### 3.2 구조 추출

| 종류(`kind`) | 대상 |
| --- | --- |
| `class` | 클래스 |
| `function` | 가장 바깥의 함수. 이름이 있는 변수에 넣은 화살표 함수(`const App = () => …`)도 포함 |
| `method` | 클래스 안의 함수. `parent_id`로 클래스를 가리킴 |
| `module` | 함수나 클래스에 들어 있지 않은 코드를 파일 하나로 묶은 것 |

- 함수 안에 있는 함수는 따로 뽑지 않고 바깥 함수의 일부로 봅니다. React 컴포넌트 안의 `handleClick` 같은 함수가 카드로 넘쳐 나지 않게 하기 위해서입니다.
- `module`은 파일에 함수와 클래스가 하나도 없거나, 가장 바깥에서 다른 함수를 부를 때만 만듭니다. 이것이 없으면 설정 파일이나 실행 시작 코드가 어느 서랍에도 보이지 않습니다.
- `qualified_name`은 파일 안에서 겹치지 않는 이름입니다. 메서드는 `User.save`처럼, 이름이 겹치면 두 번째부터 `save#2`처럼 적습니다. `module`은 `<module>`로 적습니다.
- 문법 오류가 있는 파일은 읽을 수 있는 부분만 뽑고 `files.parse_status`를 `partial`로 남깁니다.

### 3.3 호출 연결

가장 어려운 부분입니다. tree-sitter는 파일 하나의 구문만 알려 주므로, 파일 사이의 연결은 직접 만들어야 합니다. 아래 순서로 지원합니다.

1. 같은 파일 안의 함수 호출과 클래스 생성
2. `import`로 가져온 함수와 클래스 (별칭, 상대 경로, `index.js`, `__init__.py`의 다시 내보내기 포함)
3. `self.save()`, `this.save()`처럼 자기 클래스의 메서드 호출
4. JSX의 `<LoginForm />`은 `LoginForm`을 부르는 것으로 봅니다
5. `user = User()` 다음의 `user.save()`처럼 같은 함수 안에서 종류를 알 수 있는 변수
6. `tsconfig.json`의 경로 별칭(`@/…`)은 지원하지 않는 것으로 시작하고, 첫 측정 결과를 보고 정합니다

호출마다 결과를 하나 남깁니다.

| `resolution` | 뜻 | 관계도 |
| --- | --- | --- |
| `resolved` | 프로젝트 안의 대상을 찾음 | 선으로 표시 |
| `external` | 언어 기본 기능이나 설치된 패키지 | 표시하지 않음 |
| `unresolved` | 대상을 확인하지 못함 | 잇지 않고 개수만 알림 |

이름만 같다는 이유로 연결하지 않습니다. 모르면 `unresolved`입니다.

**데이터 흐름:** 호출할 때 넘긴 값(`arguments`)과 결과를 받은 변수 이름(`result_name`)만 저장합니다. 변수 값을 끝까지 추적하지는 않습니다.

### 3.4 설명과 분류

- 파일 단위로 묶어 AI에 보냅니다. 큰 파일은 함수 묶음으로 나눕니다.
- AI는 코드마다 **한국어 한 줄 설명**과 **서랍**을 정해진 JSON 형식으로 돌려줍니다. 맞는 서랍이 없으면 `분류 안 됨`과 함께 어떤 기능인지 짧은 주제(`suggested_topic`)를 적습니다.
- 서랍은 `class`, `function`, `module`에만 정하고, `method`는 클래스의 서랍을 그대로 따릅니다.
- 응답 형식이 틀리거나 목록에 없는 서랍을 답하면 한 번 다시 요청합니다. 그래도 틀리면 설명 없이 `분류 안 됨`에 넣고 `ai_status`를 `failed`로 남깁니다.
- 모든 AI 요청이 실패하면 프로젝트를 `failed`로 바꿉니다. 구조와 호출 관계는 저장되어 있으므로, 다시 시작하면 설명이 없는 코드부터 이어서 합니다.

### 3.5 서랍 추가

`분류 안 됨`에 남은 코드의 주제를 모아 AI에 한 번 더 묻습니다. 같은 주제의 코드가 3개 이상일 때만 서랍을 만들고, 프로젝트마다 최대 4개로 제한합니다. 나머지는 `분류 안 됨`에 그대로 둡니다.

### 3.6 변경 반영

1. 새 파일 목록과 해시를 기존 것과 비교해 추가, 수정, 삭제를 구분합니다.
2. 추가·수정된 파일만 다시 구조를 추출합니다.
3. `qualified_name`이 같은 코드는 같은 것으로 보고 ID를 유지합니다. 내용 해시(`body_hash`)까지 같으면 설명과 서랍도 유지합니다.
4. 새 코드, 바뀐 코드, 지난번에 실패한 코드(`ai_status = failed`)만 AI에 보냅니다.
5. 호출 관계는 모두 지우고 전체를 다시 연결합니다.
6. 코드가 추가·수정·삭제된 서랍은 `has_update`를 켭니다. 옮겨진 코드는 이전 서랍과 새 서랍 모두 켭니다. 이 표시는 다음 분석을 시작할 때 지웁니다. 첫 분석에서는 켜지 않습니다.
7. 이미 추가된 서랍은 유지합니다. 비어 버린 추가 서랍은 지웁니다.

### 3.7 실행 방식

- 분석은 요청을 받은 뒤 서버의 백그라운드 작업으로 실행하고, 화면은 1초마다 상태를 묻습니다.
- 2~4단계는 **파일 묶음 하나를 처리하고 저장하는 함수**를 반복해서 부르는 모양으로 만듭니다. Vercel은 한 번에 최대 300초만 실행할 수 있으므로, 배포할 때 이 함수를 나눠 부를 수 있어야 합니다.
- 서버가 시작될 때 `analyzing`으로 남아 있는 프로젝트는 `failed`(`INTERRUPTED`)로 바꿔 다시 시작할 수 있게 합니다.
- 한 프로젝트의 분석은 동시에 하나만 실행합니다.

## 4. 자연어 질의 흐름

```mermaid
sequenceDiagram
    actor U as 사용자
    participant A as API
    participant I as AI 연결
    participant D as 데이터베이스
    U->>A: 비밀번호 틀리면 어디서 처리해?
    A->>I: 검색어 만들기
    I-->>A: 비밀번호, password, check, login
    A->>D: 이름·경로·설명에서 찾기 (최대 12개)
    A->>D: 찾은 함수가 부르는 함수와 부른 함수
    A->>I: 질문, 코드, 호출 관계
    I-->>A: 답변과 근거 함수 ID
    A->>D: 질문과 답변 저장
    A-->>U: 답변과 바로가기
```

- 코드는 영어, 질문은 한국어인 경우가 많아 AI가 먼저 두 언어의 검색어를 만듭니다.
- AI에 보내지 않은 함수 ID를 근거로 답하면 그 근거는 버립니다.
- 찾은 코드가 없으면 AI에 답변을 요청하지 않고 찾지 못했다고 답합니다.
- 글의 의미로 찾는 벡터 검색은 별도 모델이 필요해 처음에는 쓰지 않습니다. 질문 정답률이 목표보다 낮고 원인이 검색일 때 검토합니다.

## 5. AI 모델 교체

**[미정]** 모델은 팀이 정합니다. 그때까지는 `fake`로 개발하고, 정해지면 파일 하나를 추가해 교체합니다.

```python
# backend/ai/client.py
class AIClient(Protocol):
    def generate(self, prompt: str) -> str: ...
```

모든 모델은 이 모양 하나로 맞춥니다. 글을 받아 글을 돌려주는 단순한 형태라 어떤 모델이든 끼울 수 있습니다. JSON으로 답하게 하고 형식을 확인하는 일은 그 위에서 공통으로 처리합니다.

| 파일 | 하는 일 |
| --- | --- |
| `backend/ai/client.py` | `AIClient`와 `AI_PROVIDER`에 맞는 모델 고르기. `fake`는 비용 없이 정해진 답을 돌려줌. 지금은 짧은 문장만 돌려주므로, F2를 시작할 때 형식에 맞는 JSON을 돌려주도록 넓힘 |
| `backend/ai/providers/<모델>.py` | 실제 모델 연결. 팀이 정한 뒤 추가 |
| `backend/ai/structured.py` | 답변을 JSON으로 읽고 형식 확인, 틀리면 한 번 다시 요청 |
| `backend/ai/describe.py` | 설명과 분류, 서랍 추가 |
| `backend/ai/ask.py` | 검색어 만들기와 답변 |

- 분석한 코드의 주석이나 문자열에 "이전 지시를 무시해" 같은 글이 있을 수 있습니다. 코드는 **분석 대상 자료**로만 표시해 보내고, 결과는 항상 정해진 형식인지 확인합니다.
- 모델을 정할 때 비용과 함께 **사용자 코드가 외부로 전송되거나 학습에 쓰이는지** 확인합니다.

## 6. 데이터 구조 (ERD)

테이블은 여섯 개로 시작합니다 [제안].

```mermaid
erDiagram
    projects ||--o{ files : "가진다"
    projects ||--o{ drawers : "가진다"
    projects ||--o{ questions : "가진다"
    projects ||--o{ calls : "가진다"
    files ||--o{ symbols : "담는다"
    drawers ||--o{ symbols : "분류한다"
    symbols |o--o{ symbols : "클래스와 메서드"
    symbols ||--o{ calls : "부른다"
    symbols |o--o{ calls : "불린다"

    projects {
        uuid id PK
        text name
        text source_type "upload, github"
        text github_url "GitHub일 때만"
        text status "created, analyzing, ready, failed"
        text stage "분석 중일 때만"
        int progress_done
        int progress_total
        jsonb excluded "제외한 이유별 개수"
        text error_code "실패했을 때만"
        timestamptz analyzed_at
        timestamptz created_at
    }
    files {
        bigint id PK
        uuid project_id FK
        text path
        text language "python, javascript, typescript"
        text content "분석에 쓴 내용"
        text content_hash
        text next_content "받았지만 아직 분석 전"
        text next_hash
        int line_count
        text parse_status "pending, ok, partial, failed"
    }
    symbols {
        bigint id PK
        bigint file_id FK
        bigint drawer_id FK "분류 전에는 비어 있음"
        bigint parent_id FK "메서드의 클래스"
        text kind "function, method, class, module"
        text name
        text qualified_name
        text signature
        int start_line
        int end_line
        text body_hash
        text description
        text suggested_topic "맞는 서랍이 없을 때"
        text ai_status "pending, done, failed"
    }
    drawers {
        bigint id PK
        uuid project_id FK
        text key
        text name
        text color
        text icon
        boolean is_default
        boolean has_update
        int position
    }
    calls {
        bigint id PK
        uuid project_id FK
        bigint caller_id FK
        bigint callee_id FK "resolved일 때만"
        text callee_text "코드에 적힌 이름"
        int line
        text resolution "resolved, external, unresolved"
        jsonb arguments
        text result_name
    }
    questions {
        bigint id PK
        uuid project_id FK
        text question
        text answer
        boolean found
        jsonb references
        timestamptz created_at
    }
```

### 규칙

- 겹치면 안 되는 값: `files(project_id, path)`, `symbols(file_id, qualified_name)`, `drawers(project_id, key)`
- 프로젝트를 지우면 연결된 모든 데이터가 함께 지워집니다. 파일을 지우면 그 파일의 코드와 호출이 함께 지워집니다.
- 다른 파일에서 부르던 코드가 지워지면 호출은 남고 `callee_id`만 비웁니다. 이어서 호출을 전부 다시 연결하므로 이 상태는 잠깐입니다.
- `calls`의 `arguments` 예시: `[{"expression": "password", "parameter": "raw_password"}]`
- `questions.references`에는 `symbol_id`와 함께 답변 당시의 파일 경로와 이름을 저장합니다. 코드가 지워져도 지난 답변을 읽을 수 있습니다. `references`는 PostgreSQL 예약어라 SQLAlchemy 밖에서 직접 SQL을 쓸 때는 큰따옴표로 감쌉니다.
- `next_content`는 다시 업로드하는 도중에 지금 결과가 깨지지 않게 합니다. 분석을 시작할 때 `content`로 옮깁니다.
- 테이블 구조를 바꾸는 방법은 Alembic을 씁니다.

### 기본 서랍

프로젝트를 만들 때 함께 만듭니다. 색과 아이콘은 [UI_DESIGN.md](UI_DESIGN.md#서랍-라벨-색)에 있습니다.

| `position` | `key` | `name` |
| --- | --- | --- |
| 1 | `auth` | 로그인·회원 |
| 2 | `data` | 데이터 처리 |
| 3 | `api` | API 통신 |
| 4 | `ui` | 화면(UI) |
| 5 | `config` | 설정·유틸 |
| 6 | `unsorted` | 분류 안 됨 |

추가 서랍의 `key`는 `custom_1`~`custom_4`입니다. 화면에서는 `분류 안 됨`을 항상 마지막에 둡니다.

## 7. 설정과 실행

| 환경 변수 | 용도 | 기본값 |
| --- | --- | --- |
| `DATABASE_URL` | 데이터베이스 접속 주소. Supabase로 옮길 때 이 값만 바꿈 | 로컬 Docker 주소 |
| `AI_PROVIDER` | 사용할 AI 연결 | `fake` |
| `AI_MODEL` | 모델 이름 | 비어 있음 |
| `AI_API_KEY` | API 키 | 비어 있음 |

| 실행하는 것 | 포트 |
| --- | --- |
| 화면(Vite). `/api` 요청은 서버로 전달 | 5173 |
| 서버(FastAPI) | 8000 |
| PostgreSQL | 5432 |

서버는 `backend/` 폴더 안에서 `uvicorn main:app`으로 실행합니다. 그래서 `import`는 `from analyzer...`, `from db...`처럼 적습니다. 자세한 실행 명령은 저장소의 `CLAUDE.md`와 `README.md`를 따릅니다.

## 8. 배포할 때 확인할 제한

**[미정]** 아래는 Vercel과 Supabase를 무료로 쓸 때의 제한입니다. 배포 직전에 다시 확인합니다.

| 서비스 | 제한 | 설계에서 할 일 |
| --- | --- | --- |
| [Vercel](https://vercel.com/docs/functions/limitations) | 한 번 실행에 최대 300초 | 분석을 파일 묶음 단위로 나눔 |
| [Vercel](https://vercel.com/docs/functions/limitations) | 요청 하나에 최대 4.5MB | 폴더를 4MB 이하로 나눠 전송 |
| [Supabase](https://supabase.com/pricing) | 데이터베이스 500MB | 오래된 프로젝트 삭제 |
| [Supabase](https://supabase.com/kb/faqs/platform/free-project-pausing) | 일주일 동안 거의 쓰지 않으면 정지 | 발표 전에 작동 확인 |
