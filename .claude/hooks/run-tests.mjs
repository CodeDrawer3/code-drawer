// 작업 종료 전: 커밋하지 않은 변경이 있는 쪽의 테스트를 실행하고, 실패하면 계속 고치게 한다.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { BACKEND, findNodeTool, findPython, FRONTEND, readInput, ROOT, run } from './lib.mjs';

// 고칠 수 없는 실패로 끝없이 반복하지 않도록, 이만큼 되돌려 보낸 뒤에는 멈추게 둔다.
const MAX_RETRIES = 3;

const input = readInput();
const counterFile = path.join(tmpdir(), `code-drawer-stop-${input.session_id}`);

function hasChanges(folder) {
  return run('git', ['status', '--porcelain', '--', folder], ROOT).output !== '';
}

function readRetries() {
  if (!input.stop_hook_active) return 0;
  try {
    return Number(readFileSync(counterFile, 'utf8'));
  } catch {
    return 0;
  }
}

const failures = [];
const skipped = [];

if (hasChanges('backend')) {
  const python = findPython();
  if (python) {
    const result = run(python, ['-m', 'pytest', '-q'], BACKEND);
    if (!result.ok) failures.push(`[서버 테스트]\n${result.output}`);
  } else {
    skipped.push('서버');
  }
}

if (hasChanges('frontend')) {
  const vitest = findNodeTool('vitest/vitest.mjs');
  if (vitest) {
    const result = run(process.execPath, [vitest, 'run'], FRONTEND);
    if (!result.ok) failures.push(`[화면 테스트]\n${result.output}`);
  } else {
    skipped.push('화면');
  }
}

if (failures.length === 0) {
  rmSync(counterFile, { force: true });
  if (skipped.length > 0) {
    const systemMessage = `검사 도구가 없어 ${skipped.join(', ')} 테스트를 건너뛰었습니다. README.md의 "검사 도구 설치"를 참고하세요.`;
    console.log(JSON.stringify({ systemMessage }));
  }
  process.exit(0);
}

const retries = readRetries();
if (retries >= MAX_RETRIES) {
  rmSync(counterFile, { force: true });
  console.log(JSON.stringify({ systemMessage: '테스트가 아직 실패합니다. 직접 확인해 주세요.' }));
  process.exit(0);
}

writeFileSync(counterFile, String(retries + 1));
console.error(
  `테스트가 실패했습니다. 원인을 고친 뒤 마치세요. 테스트를 지우거나 건너뛰게 만들지 마세요.\n${failures.join('\n\n')}`,
);
process.exit(2);
