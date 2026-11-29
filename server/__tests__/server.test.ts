import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAushadhiApp } from '../index.mjs';

let server;
let baseUrl = '';

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

beforeAll(async () => {
  const app = createAushadhiApp({ dbPath: null, distDir: '__nonexistent__' });
  server = http.createServer((req, res) => {
    void app.handleRequest(req, res, 3000);
  });
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('Unified Auth & RBAC server', () => {
  it('starts cleanly without secret keys and reports zero-key health', async () => {
    const res = await api('/api/health');
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
    expect(res.data.mode).toBe('unified-server');

    const badTts = await api('/api/tts?lang=bn');
    expect(badTts.status).toBe(400);
  });

  it('authenticates Doctor, Patient, and Caregiver on a single host and enforces role boundaries', async () => {
    const badLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'doctor@aushadhivani.in', password: 'wrong' }),
    });
    expect(badLogin.status).toBe(401);

    const docLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'doctor@aushadhivani.in', password: 'doctor123' }),
    });
    expect(docLogin.status).toBe(200);
    expect(docLogin.data.user.role).toBe('doctor');

    const patLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'ramesh', password: 'patient123' }),
    });
    expect(patLogin.status).toBe(200);
    expect(patLogin.data.user.role).toBe('patient');

    const cgLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: 'ananya', password: 'caregiver123' }),
    });
    expect(cgLogin.status).toBe(200);
    expect(cgLogin.data.user.role).toBe('caregiver');

    // Patient cannot confirm a doctor prescription
    const forbiddenConfirm = await api('/api/prescriptions/confirm', {
      method: 'POST',
      headers: { Authorization: `Bearer ${patLogin.data.token}` },
      body: JSON.stringify({ items: docLogin.data.clinical.items }),
    });
    expect(forbiddenConfirm.status).toBe(403);

    // Doctor cannot simulate caregiver missed-dose test
    const forbiddenCaregiver = await api('/api/caregiver/simulate-misses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${docLogin.data.token}` },
      body: JSON.stringify({}),
    });
    expect(forbiddenCaregiver.status).toBe(403);

    // Doctor confirms prescription -> Patient sees it and logs dose -> Caregiver sees updated state
    const docConfirm = await api('/api/prescriptions/confirm', {
      method: 'POST',
      headers: { Authorization: `Bearer ${docLogin.data.token}` },
      body: JSON.stringify({ items: docLogin.data.clinical.items }),
    });
    expect(docConfirm.status).toBe(200);

    const dueDose = docConfirm.data.clinical.doseLogs.find(
      (d) => d.dayOffset === 0 && d.status === 'due'
    );
    expect(dueDose).toBeTruthy();

    const patLog = await api(`/api/doses/${dueDose.id}/log`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${patLogin.data.token}` },
      body: JSON.stringify({ action: 'taken', via: 'voice', utterance: 'Kha li' }),
    });
    expect(patLog.status).toBe(200);

    const cgState = await api('/api/state', {
      headers: { Authorization: `Bearer ${cgLogin.data.token}` },
    });
    expect(cgState.status).toBe(200);
    const updatedDose = cgState.data.clinical.doseLogs.find((d) => d.id === dueDose.id);
    expect(updatedDose.status).toBe('taken');
    expect(updatedDose.spokenUtterance).toBe('Kha li');
  });

  it('registers a new user and invalidates token on logout', async () => {
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Dr. Meera Sen',
        email: 'meera@clinic.in',
        password: 'password123',
        role: 'doctor',
      }),
    });
    expect(reg.status).toBe(201);
    expect(reg.data.user.role).toBe('doctor');

    const meBefore = await api('/api/auth/me', {
      headers: { Authorization: `Bearer ${reg.data.token}` },
    });
    expect(meBefore.status).toBe(200);

    await api('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${reg.data.token}` },
    });

    const meAfter = await api('/api/auth/me', {
      headers: { Authorization: `Bearer ${reg.data.token}` },
    });
    expect(meAfter.status).toBe(401);
  });
});
