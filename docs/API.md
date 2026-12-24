# Code Drawer API

> 상태: 초안 (2026-12-25). 팀 검토 전이며 세부 내용은 모두 [제안]입니다. 표시의 뜻은 [PRD.md](PRD.md#문서-읽는-법)에 있습니다.
> 이 문서는 **화면과 서버가 주고받는 요청과 응답의 약속**입니다. 화면과 서버를 동시에 개발하려면 이 문서를 가장 먼저 합의해야 합니다.

## 1. 공통 규칙

- 모든 주소는 `/api`로 시작하고, 요청과 응답은 JSON입니다.
- 이름은 `snake_case`, 시각은 UTC 기준 ISO 8601(`2027-01-02T09:30:00Z`)입니다.
- 값이 없으면 항목을 빼지 않고 `null`로 보냅니다.
- 로그인이 없습니다 [확정]. 프로젝트 ID는 추측하기 어려운 UUID이고, ID를 아는 사람은 결과를 볼 수 있습니다.
- 프로젝트 전체 목록을 주는 API는 만들지 않습니다. 다른 사람의 프로젝트가 보이기 때문입니다. 최근 연 프로젝트는 브라우저에 저장합니다.
- 다른 프로젝트에 속한 파일, 서랍, 코드의 ID로 요청하면 `404`입니다.

### 오류 형식

```json
{
  "error": {
    "code": "PROJECT_TOO_LARGE",
    "message": "소스 파일이 412개예요. 300개까지 분석할 수 있어요."
  }
}
```

`code`는 코드에서 구분할 때, `message`는 화면에 그대로 보여 줄 때 씁니다. FastAPI가 기본으로 만드는 입력 오류(`detail`)도 이 형식으로 바꿉니다.

| 상태 코드 | `code` | 언제 |
| --- | --- | --- |
| 400 | `INVALID_GITHUB_URL` | GitHub 저장소 주소 형식이 아님 |
| 400 | `NO_SOURCE_FILES` | 분석할 소스 파일이 없음 |
| 400 | `FILES_MISSING` | `paths`에 있지만 받지 못한 파일이 있음 |
| 404 | `NOT_FOUND` | 프로젝트, 서랍, 코드가 없음 |
| 409 | `ANALYSIS_RUNNING` | 이미 분석 중임 |
| 409 | `NOT_READY` | 분석이 끝나지 않아 아직 볼 수 없음 |
| 413 | `REQUEST_TOO_LARGE` | 요청 하나가 4MB를 넘음 |
| 413 | `PROJECT_TOO_LARGE` | 소스 파일 300개 또는 3만 줄을 넘음 |
| 422 | `INVALID_INPUT` | 필요한 값이 없거나 형식이 틀림 |
| 502 | `AI_UNAVAILABLE` | 질문에 답하는 중 AI 모델을 쓸 수 없음 |
| 500 | `INTERNAL_ERROR` | 그 밖의 서버 오류 |

분석은 요청이 끝난 뒤에 진행되므로, 분석 중에 생긴 오류는 위 형식이 아니라 프로젝트의 `error`에 담깁니다. 이때 쓰는 `code`는 `NO_SOURCE_FILES`, `PROJECT_TOO_LARGE`, `REPOSITORY_NOT_FOUND`(저장소가 없거나 비공개), `DOWNLOAD_FAILED`, `AI_UNAVAILABLE`, `INTERRUPTED`(서버가 다시 시작됨), `INTERNAL_ERROR`입니다.

## 2. 전체 목록

| 방법 | 주소 | 하는 일 | 기능 |
| --- | --- | --- | --- |
| `GET` | `/api/health` | 서버 상태 확인 | |
| `POST` | `/api/projects` | 프로젝트 만들기 | F1 |
| `GET` | `/api/projects/{project_id}` | 프로젝트와 분석 진행 상황 보기 | F1 |
| `DELETE` | `/api/projects/{project_id}` | 프로젝트와 분석 결과 지우기 | |
| `POST` | `/api/projects/{project_id}/files` | 소스 파일 묶음 올리기 | F1, F6 |
| `POST` | `/api/projects/{project_id}/analyses` | 분석 또는 다시 분석 시작 | F1, F2, F6 |
| `GET` | `/api/projects/{project_id}/drawers` | 서랍 목록 | F2, F3, F6 |
| `GET` | `/api/projects/{project_id}/drawers/{drawer_id}` | 서랍 안의 파일과 코드 | F3 |
| `GET` | `/api/projects/{project_id}/symbols/{symbol_id}` | 코드 하나의 상세와 원본 | F3 |
| `GET` | `/api/projects/{project_id}/graph` | 관계도 | F4 |
| `POST` | `/api/projects/{project_id}/questions` | 질문하기 | F5 |
| `GET` | `/api/projects/{project_id}/questions` | 지난 질문과 답변 | F5 |

"코드(`symbol`)"는 함수, 메서드, 클래스, 그리고 파일의 바깥 코드(`module`)를 함께 부르는 말입니다.

### 화면에서 부르는 순서

```mermaid
sequenceDiagram
    participant F as 화면
    participant S as 서버
    F->>S: POST /projects
    S-->>F: 프로젝트 ID
    opt 폴더 업로드일 때
        loop 4MB 이하로 나눠서
            F->>S: POST /projects/{id}/files
        end
    end
    F->>S: POST /projects/{id}/analyses
    S-->>F: 202 시작함
    loop 1초마다, status가 analyzing인 동안
        F->>S: GET /projects/{id}
        S-->>F: 단계와 진행률
    end
    F->>S: GET /projects/{id}/drawers
```

## 3. 상태 확인

### `GET /api/health`

서버가 켜져 있으면 항상 `200`입니다. `database`는 `ok` 또는 `error`입니다.

```json
{ "status": "ok", "database": "ok" }
```

## 4. 프로젝트

### `POST /api/projects`

폴더 업로드:

```json
{ "source_type": "upload", "name": "my-shop" }
```

GitHub:

```json
{ "source_type": "github", "github_url": "https://github.com/owner/my-shop" }
```

- `source_type`은 `upload` 또는 `github`입니다.
- `name`은 업로드할 때 필요하며 1~100자입니다. GitHub는 저장소 이름을 씁니다.
- 기본 서랍 6개도 함께 만들어집니다.

응답 `201`: 아래의 프로젝트와 같은 모양이며 `status`는 `created`입니다.

### `GET /api/projects/{project_id}`

응답 `200`:

```json
{
  "id": "3f0c5f0e-6a55-4c1b-9d0e-0c3e2f6f8a11",
  "name": "my-shop",
  "source_type": "upload",
  "github_url": null,
  "status": "analyzing",
  "stage": "organizing",
  "progress": { "done": 87, "total": 128 },
  "summary": null,
  "error": null,
  "analyzed_at": null,
  "created_at": "2027-01-02T09:30:00Z"
}
```

| 항목 | 값 |
| --- | --- |
| `status` | `created`(시작 전), `analyzing`(분석 중), `ready`(완료), `failed`(실패) |
| `stage` | `fetching`, `parsing`, `linking`, `organizing`, `finishing`. 분석 중이 아니면 `null` |
| `progress` | 현재 단계에서 처리한 파일 수와 전체 파일 수. 분석 중이 아니거나 아직 모르면 `null` |
| `error` | `failed`일 때 `{ "code", "message" }`, 아니면 `null` |
| `analyzed_at` | 마지막으로 분석을 **완료한** 시각. 한 번도 없으면 `null` |

`status`가 `ready`이면 `summary`가 채워집니다.

```json
{
  "file_count": 128,
  "line_count": 14210,
  "symbol_count": 642,
  "partial_file_count": 1,
  "failed_file_count": 0,
  "undescribed_symbol_count": 3,
  "unresolved_call_count": 41,
  "excluded": { "too_large": 1, "not_utf8": 0, "ignored": 12 }
}
```

`undescribed_symbol_count`는 AI가 설명을 만들지 못한 코드 수입니다. `excluded`는 **서버에 도착한 뒤** 제외한 파일 수입니다. 화면이 미리 거른 파일은 포함되지 않습니다.

### `DELETE /api/projects/{project_id}`

응답 `204`. 되돌릴 수 없으므로 화면에서 한 번 확인합니다. 분석 중이면 `409 ANALYSIS_RUNNING`입니다.

## 5. 파일 올리기와 분석

### `POST /api/projects/{project_id}/files`

`source_type`이 `upload`인 프로젝트에만 씁니다. GitHub 프로젝트면 `422 INVALID_INPUT`입니다. 요청 하나를 4MB 이하로 나눠 여러 번 보냅니다.

```json
{
  "files": [
    { "path": "src/auth/login.js", "content": "export function loginUser() { … }" }
  ]
}
```

- `path`는 고른 폴더를 기준으로 한 경로이고 `/`로 구분합니다. `..`이 있거나 `/`로 시작하면 `422`입니다.
- 같은 `path`를 다시 보내면 나중 것으로 바뀝니다. 중간에 끊기면 같은 묶음을 다시 보내도 됩니다.
- 분석을 시작하기 전까지 기존 분석 결과는 바뀌지 않습니다.

응답 `200`:

```json
{
  "accepted": ["src/auth/login.js"],
  "excluded": [{ "path": "src/lib/vendor.min.js", "reason": "ignored" }]
}
```

`reason`은 `too_large`, `not_utf8`, `ignored` 중 하나입니다.

### `POST /api/projects/{project_id}/analyses`

첫 분석, 다시 분석, 실패한 뒤 다시 시작에 모두 씁니다.

폴더 업로드는 **지금 폴더에 있는 소스 파일 전체 경로**를 보냅니다. 서버는 이 목록에 없는 기존 파일을 삭제된 것으로 봅니다.

```json
{ "paths": ["src/auth/login.js", "src/auth/session.js"] }
```

- 목록에는 `accepted`로 받은 경로만 넣습니다.
- 받은 적이 없는 경로가 있으면 `400 FILES_MISSING`입니다.
- `paths`를 생략하면 이미 받은 파일 그대로 다시 분석합니다. 실패한 뒤 다시 시작할 때 씁니다.
- GitHub 프로젝트는 빈 객체 `{}`를 보내며, 서버가 저장소를 새로 받습니다.
- 업로드한 프로젝트의 크기와 파일 유무는 시작하기 전에 확인해 바로 오류로 답합니다. GitHub 프로젝트는 코드를 받은 뒤에야 알 수 있어 프로젝트의 `error`에 담습니다.

응답 `202`: `status`가 `analyzing`인 프로젝트.

내용이 바뀐 파일만 다시 분석하므로, 바뀌지 않은 파일을 함께 보내도 AI 비용은 늘지 않습니다.

## 6. 서랍과 코드

이 절과 7절, 8절의 API는 분석을 한 번도 완료하지 않은 프로젝트에 `409 NOT_READY`로 답합니다. 다시 분석하는 동안에도 `409 NOT_READY`이며, 화면은 "정리 중"을 보여 줍니다. 다시 분석하다 실패하면(`failed`이지만 `analyzed_at`이 있음) 마지막으로 저장된 결과를 돌려줍니다.

### `GET /api/projects/{project_id}/drawers`

응답 `200`. `position` 순서이며 `분류 안 됨`은 항상 마지막입니다.

```json
{
  "drawers": [
    {
      "id": 11,
      "key": "auth",
      "name": "로그인·회원",
      "color": "#A8C5E2",
      "icon": "key",
      "is_default": true,
      "has_update": false,
      "file_count": 12,
      "symbol_count": 34
    }
  ]
}
```

- `file_count`는 이 서랍에 속한 코드가 하나라도 있는 파일 수입니다. 한 파일이 여러 서랍에 나뉠 수 있어, 모두 더하면 전체 파일 수보다 클 수 있습니다.
- `symbol_count`에는 메서드가 포함됩니다.
- `icon`은 Lucide 아이콘 이름입니다.

### `GET /api/projects/{project_id}/drawers/{drawer_id}`

응답 `200`. 파일은 경로 순서, 코드는 줄 번호 순서입니다.

```json
{
  "drawer": { "id": 11, "key": "auth", "name": "로그인·회원", "color": "#A8C5E2", "icon": "key", "is_default": true, "has_update": false, "file_count": 12, "symbol_count": 34 },
  "files": [
    {
      "id": 301,
      "path": "src/auth/login.js",
      "language": "javascript",
      "symbols": [
        {
          "id": 9001,
          "kind": "function",
          "name": "loginUser",
          "qualified_name": "loginUser",
          "parent_id": null,
          "description": "아이디와 비밀번호를 확인해요",
          "start_line": 12,
          "end_line": 40
        }
      ]
    }
  ]
}
```

`kind`는 `function`, `method`, `class`, `module` 중 하나입니다. AI가 설명을 만들지 못했으면 `description`은 `null`입니다.

### `GET /api/projects/{project_id}/symbols/{symbol_id}`

응답 `200`:

```json
{
  "id": 9001,
  "kind": "function",
  "name": "loginUser",
  "qualified_name": "loginUser",
  "parent_id": null,
  "description": "아이디와 비밀번호를 확인해요",
  "signature": "loginUser(id, password)",
  "start_line": 12,
  "end_line": 40,
  "file": { "id": 301, "path": "src/auth/login.js", "language": "javascript" },
  "drawer": { "id": 11, "name": "로그인·회원", "color": "#A8C5E2" },
  "code": "export function loginUser(id, password) {\n  …\n}",
  "calls": [
    { "symbol_id": 9002, "qualified_name": "checkPassword", "path": "src/auth/password.js", "line": 18 }
  ],
  "called_by": [
    { "symbol_id": 9100, "qualified_name": "LoginForm", "path": "src/pages/LoginForm.jsx", "line": 27 }
  ],
  "unresolved_calls": [
    { "callee_text": "handler.run", "line": 31 }
  ]
}
```

- `calls`는 이 코드가 부르는 코드, `called_by`는 이 코드를 부르는 코드입니다. `line`은 두 경우 모두 호출이 적힌 줄입니다.
- 외부 패키지 호출은 넣지 않습니다.
- `module`의 `code`는 파일 전체입니다.

## 7. 관계도

### `GET /api/projects/{project_id}/graph`

주소 뒤에 아래 둘 중 **하나만** 붙입니다. 둘 다 있거나 없으면 `422 INVALID_INPUT`입니다.

| 값 | 보여 주는 범위 |
| --- | --- |
| `?drawer_id=11` | 서랍 안의 코드와, 그 코드에 바로 연결된 다른 서랍의 코드 |
| `?symbol_id=9001` | 코드 하나와 바로 연결된 코드 |

응답 `200`:

```json
{
  "nodes": [
    { "id": 9001, "qualified_name": "loginUser", "kind": "function", "description": "아이디와 비밀번호를 확인해요", "drawer_id": 11, "in_scope": true },
    { "id": 9002, "qualified_name": "checkPassword", "kind": "function", "description": "비밀번호가 맞는지 비교해요", "drawer_id": 11, "in_scope": true }
  ],
  "edges": [
    { "id": "call-9001-9002", "kind": "call", "source": 9001, "target": 9002, "labels": [] },
    { "id": "data-9001-9002", "kind": "data", "source": 9001, "target": 9002, "labels": ["password"] },
    { "id": "data-9002-9001", "kind": "data", "source": 9002, "target": 9001, "labels": ["isValid"] }
  ],
  "unresolved_call_count": 3,
  "truncated": false
}
```

- `call`은 실선, `data`는 점선입니다. 돌려받는 값은 방향이 반대인 `data`로 나타냅니다.
- 같은 두 코드 사이의 호출이 여러 번이면 하나로 합치고 `labels`에 값을 모읍니다.
- 코드가 자기 자신을 부르면 `source`와 `target`이 같습니다.
- `in_scope`가 `false`이면 다른 서랍의 코드입니다. `symbol_id`로 요청하면 고른 코드만 `true`입니다.
- `nodes`는 최대 60개입니다. 넘으면 연결이 많은 코드부터 남기고 `truncated`를 `true`로 보냅니다. `symbol_id`로 요청할 때 고른 코드는 항상 남깁니다.

## 8. 질문

### `POST /api/projects/{project_id}/questions`

```json
{ "question": "비밀번호 틀리면 어디서 처리해?" }
```

`question`은 1~500자입니다. 응답은 답변이 완성된 뒤에 옵니다.

응답 `201`:

```json
{
  "id": 71,
  "question": "비밀번호 틀리면 어디서 처리해?",
  "answer": "checkPassword()가 비밀번호를 비교하고, 틀리면 loginUser()가 오류 메시지를 돌려줘요.",
  "found": true,
  "references": [
    {
      "symbol_id": 9002,
      "qualified_name": "checkPassword",
      "path": "src/auth/password.js",
      "start_line": 5,
      "drawer": { "id": 11, "name": "로그인·회원", "color": "#A8C5E2" }
    }
  ],
  "created_at": "2027-01-04T05:10:00Z"
}
```

- 관련 코드를 찾지 못하면 `found`는 `false`, `references`는 `[]`이고 `answer`에 찾지 못했다는 안내가 들어갑니다. 오류가 아닙니다.
- `references`는 관련이 큰 순서로 최대 5개입니다.
- 질문은 하나씩 따로 답합니다. 앞선 대화를 이어받지 않습니다.

### `GET /api/projects/{project_id}/questions`

응답 `200`: `{ "questions": [ … ] }`. 최근 50개를 오래된 것부터 보냅니다. 다시 분석하면서 지워진 코드는 `symbol_id`와 `drawer`가 `null`입니다.

## 9. 바꿀 때 지킬 것

1. 요청이나 응답을 바꾸면 이 문서를 **같은 PR에서** 고칩니다.
2. 2절의 목록은 서버의 실제 주소와 자동 테스트로 비교합니다. 방법은 [TEST_PLAN.md](TEST_PLAN.md)에 있습니다.
3. 개발이 진행 중인 API는 서버를 켠 뒤 `http://localhost:8000/docs`에서도 볼 수 있습니다. 둘이 다르면 이 문서가 기준입니다.
