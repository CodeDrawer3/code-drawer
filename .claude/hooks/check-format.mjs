// 파일 수정 후: 고친 파일 하나만 형식을 검사하고, 문제가 있으면 Claude에게 알린다.
import path from 'node:path';

import { BACKEND, findNodeTool, findPython, FRONTEND, readInput, run } from './lib.mjs';

const filePath = readInput().tool_input?.file_path;
if (!filePath) process.exit(0);

const file = path.resolve(filePath);
const isInside = (folder) => file.startsWith(folder + path.sep);
const results = [];

if (isInside(BACKEND) && file.endsWith('.py')) {
  const python = findPython();
  if (python) {
    results.push(run(python, ['-m', 'ruff', 'check', file], BACKEND));
    results.push(run(python, ['-m', 'ruff', 'format', '--diff', file], BACKEND));
  }
} else if (isInside(FRONTEND) && /\.jsx?$/.test(file)) {
  const eslint = findNodeTool('eslint/bin/eslint.js');
  if (eslint) results.push(run(process.execPath, [eslint, file], FRONTEND));
}

const problems = results.filter((result) => !result.ok).map((result) => result.output);
if (problems.length > 0) {
  console.error(`형식 검사에서 문제가 나왔습니다. 고쳐 주세요.\n${problems.join('\n')}`);
  process.exit(2);
}
