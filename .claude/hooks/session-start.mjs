// 작업 시작: 기준 문서의 위치와 "먼저 읽고 시작" 규칙을 알려 준다.
import { existsSync } from 'node:fs';
import path from 'node:path';

import { findNodeTool, findPython, ROOT } from './lib.mjs';

const DOCS = {
  'docs/PRD.md': '목표, 사용자, 기능 ①~⑥, 성공 기준',
  'docs/ARCHITECTURE.md': '시스템 구조, 폴더, ERD',
  'docs/API.md': '화면과 서버가 주고받는 요청과 응답',
  'docs/UI_DESIGN.md': '화면 구성, 색과 글꼴, 사용자 흐름',
  'docs/TEST_PLAN.md': '테스트 범위, 정확도 측정 방법',
};

const lines = ['코드를 고치기 전에 작업과 관련된 기준 문서를 먼저 읽고, 문서에 맞춰 작성하세요.'];
for (const [file, summary] of Object.entries(DOCS)) {
  const missing = existsSync(path.join(ROOT, file)) ? '' : ' (아직 없음)';
  lines.push(`- ${file}: ${summary}${missing}`);
}
lines.push('문서와 다르게 만들어야 하면 먼저 사용자에게 알리고, 같은 변경에서 문서도 고치세요.');

if (!findPython() || !findNodeTool('eslint/bin/eslint.js')) {
  lines.push('검사 도구가 설치되지 않아 hook이 검사를 건너뜁니다. README.md의 "검사 도구 설치"를 안내하세요.');
}

console.log(lines.join('\n'));
