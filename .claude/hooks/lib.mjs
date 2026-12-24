// hook들이 함께 쓰는 함수. Windows와 macOS에서 모두 돌도록 Node로 작성했다.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const BACKEND = path.join(ROOT, 'backend');
export const FRONTEND = path.join(ROOT, 'frontend');

export function readInput() {
  return JSON.parse(readFileSync(0, 'utf8'));
}

export function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}${result.error?.message ?? ''}`;
  return { ok: result.status === 0, output: output.trim() };
}

// backend/.venv 안의 Python. 준비되지 않았으면 null.
export function findPython() {
  const candidates = ['.venv/bin/python', '.venv/Scripts/python.exe'];
  return candidates.map((file) => path.join(BACKEND, file)).find(existsSync) ?? null;
}

// frontend/node_modules 안의 도구 실행 파일. 준비되지 않았으면 null.
export function findNodeTool(relativePath) {
  const file = path.join(FRONTEND, 'node_modules', relativePath);
  return existsSync(file) ? file : null;
}
