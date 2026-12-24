import { useEffect, useState } from 'react';

const MESSAGES = {
  loading: '서버에 연결하는 중입니다.',
  ready: '서버와 데이터베이스가 연결되었습니다.',
  databaseError: '서버는 켜져 있지만 데이터베이스에 연결하지 못했습니다.',
  serverError: '서버에 연결하지 못했습니다.',
};

export default function App() {
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch('/api/health', { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const health = await response.json();
        setStatus(health.database === 'ok' ? 'ready' : 'databaseError');
      } catch {
        if (!controller.signal.aborted) setStatus('serverError');
      }
    }

    checkHealth();
    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>Code Drawer</h1>
      <p role="status">{MESSAGES[status]}</p>
    </main>
  );
}
