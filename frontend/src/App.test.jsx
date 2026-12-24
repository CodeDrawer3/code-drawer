import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import App from './App.jsx';

function stubHealth(database) {
  const response = { ok: true, json: async () => ({ status: 'ok', database }) };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
}

test('서버와 데이터베이스가 연결되면 알려 준다', async () => {
  stubHealth('ok');
  render(<App />);
  expect(await screen.findByText('서버와 데이터베이스가 연결되었습니다.')).toBeInTheDocument();
});

test('데이터베이스만 끊기면 구분해서 알려 준다', async () => {
  stubHealth('error');
  render(<App />);
  expect(await screen.findByText(/데이터베이스에 연결하지 못했습니다/)).toBeInTheDocument();
});

test('서버에 연결하지 못하면 알려 준다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')));
  render(<App />);
  expect(await screen.findByText('서버에 연결하지 못했습니다.')).toBeInTheDocument();
});
