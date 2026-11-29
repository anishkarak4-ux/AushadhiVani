import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createNewUserRecord,
  createSessionToken,
  sanitizeUser,
  verifyUserCredentials,
} from './auth.mjs';
import { ServerStore } from './store.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_DIST_DIR = path.join(ROOT_DIR, 'dist');
const DEFAULT_DB_PATH = path.join(__dirname, 'data', 'db.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBearerToken(req, urlObj) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const tokenParam = urlObj.searchParams.get('token');
  return tokenParam ? tokenParam.trim() : null;
}

export function createAushadhiApp({
  dbPath = DEFAULT_DB_PATH,
  distDir = DEFAULT_DIST_DIR,
} = {}) {
  const store = new ServerStore(dbPath);
  const sseClients = new Set();

  const broadcastState = () => {
    const payload = `data: ${JSON.stringify(store.getPublicClinicalState())}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(payload);
      } catch {
        sseClients.delete(res);
      }
    }
  };

  const authenticate = (req, urlObj) => {
    const token = getBearerToken(req, urlObj);
    if (!token) return null;
    const userId = store.state.sessions[token];
    if (!userId) return null;
    const user = store.state.users.find((u) => u.id === userId);
    if (!user) return null;
    return { token, user };
  };

  const handleRequest = async (req, res, listeningPort = 3000) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      });
      res.end();
      return;
    }

    const urlObj = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const pathname = urlObj.pathname;

    try {
      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          mode: 'unified-server',
          optionalAiKeySet: Boolean(process.env.VITE_OPTIONAL_GEMINI_KEY),
          activePort: listeningPort,
        });
        return;
      }

      if (pathname === '/api/host-info' && req.method === 'GET') {
        sendJson(res, 200, {
          activePort: listeningPort,
          mode: 'unified-server',
        });
        return;
      }

      if (pathname === '/api/tts' && req.method === 'GET') {
        const text = (urlObj.searchParams.get('text') ?? '').trim().slice(0, 200);
        const langParam = (urlObj.searchParams.get('lang') ?? 'bn').toLowerCase();
        const tl = ['bn', 'hi', 'en'].includes(langParam) ? langParam : 'bn';
        if (!text) {
          sendJson(res, 400, { error: 'Missing text parameter.' });
          return;
        }
        try {
          const ttsUrl = `https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=${encodeURIComponent(
            tl
          )}&q=${encodeURIComponent(text)}`;
          const upstream = await fetch(ttsUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
          });
          if (!upstream.ok) {
            sendJson(res, 502, { error: `Upstream TTS returned ${upstream.status}` });
            return;
          }
          const audioBuf = Buffer.from(await upstream.arrayBuffer());
          res.writeHead(200, {
            'Content-Type': 'audio/mpeg',
            'Content-Length': audioBuf.length,
            'Cache-Control': 'public, max-age=3600',
            'Access-Control-Allow-Origin': '*',
          });
          res.end(audioBuf);
        } catch {
          sendJson(res, 503, { error: 'TTS service unreachable offline.' });
        }
        return;
      }

      if (pathname === '/api/auth/login' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const user = verifyUserCredentials(store.state.users, body.identifier, body.password);
        if (!user) {
          sendJson(res, 401, {
            error: 'Invalid username/email or password.',
          });
          return;
        }

        const token = createSessionToken();
        store.state.sessions[token] = user.id;
        store.save();
        sendJson(res, 200, {
          token,
          user: sanitizeUser(user),
          clinical: store.getPublicClinicalState(),
        });
        return;
      }

      if (pathname === '/api/auth/register' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const role = ['doctor', 'patient', 'caregiver'].includes(body.role)
          ? body.role
          : null;
        if (!role || !body.name || !body.email || !body.password) {
          sendJson(res, 400, {
            error: 'Name, email/username, password, and valid role are required.',
          });
          return;
        }
        const emailLower = String(body.email).trim().toLowerCase();
        const usernameLower = String(body.username || body.email).trim().toLowerCase();
        if (
          store.state.users.some(
            (u) => u.email === emailLower || u.username === usernameLower
          )
        ) {
          sendJson(res, 409, { error: 'An account with that email/username already exists.' });
          return;
        }
        const newUser = createNewUserRecord({
          username: usernameLower,
          email: emailLower,
          password: String(body.password),
          role,
          name: String(body.name),
          subtitle: body.subtitle,
        });
        store.state.users.push(newUser);
        const token = createSessionToken();
        store.state.sessions[token] = newUser.id;
        store.save();
        sendJson(res, 201, {
          token,
          user: sanitizeUser(newUser),
          clinical: store.getPublicClinicalState(),
        });
        return;
      }

      if (pathname === '/api/auth/me' && req.method === 'GET') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        sendJson(res, 200, {
          user: sanitizeUser(session.user),
          clinical: store.getPublicClinicalState(),
        });
        return;
      }

      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        const session = authenticate(req, urlObj);
        if (session) {
          delete store.state.sessions[session.token];
          store.save();
        }
        sendJson(res, 200, { ok: true });
        return;
      }

      if (pathname === '/api/events' && req.method === 'GET') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });
        res.write(`data: ${JSON.stringify(store.getPublicClinicalState())}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      if (pathname === '/api/state' && req.method === 'GET') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        sendJson(res, 200, { clinical: store.getPublicClinicalState() });
        return;
      }

      if (pathname === '/api/patient/language' && req.method === 'POST') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        if (session.user.role !== 'patient' && session.user.role !== 'doctor') {
          sendJson(res, 403, { error: 'Only patient or doctor can change patient language.' });
          return;
        }
        const body = await readJsonBody(req);
        const clinical = store.setLanguage(body.language);
        broadcastState();
        sendJson(res, 200, { clinical });
        return;
      }

      if (pathname === '/api/prescriptions/confirm' && req.method === 'POST') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        if (session.user.role !== 'doctor') {
          sendJson(res, 403, { error: 'Only Doctor accounts can confirm prescriptions.' });
          return;
        }
        const body = await readJsonBody(req);
        if (!Array.isArray(body.items) || body.items.length === 0) {
          sendJson(res, 400, { error: 'At least one prescription item is required.' });
          return;
        }
        const clinical = store.confirmPrescription(session.user.name, body.items);
        broadcastState();
        sendJson(res, 200, { clinical });
        return;
      }

      if (pathname === '/api/patient/medicines' && req.method === 'POST') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        if (session.user.role !== 'patient') {
          sendJson(res, 403, { error: 'Only Patient accounts can self-add medicines here.' });
          return;
        }
        const body = await readJsonBody(req);
        if (!body.item || !body.item.drugName) {
          sendJson(res, 400, { error: 'Valid medicine item required.' });
          return;
        }
        const clinical = store.addPatientMedicine(session.user.name, body.item);
        broadcastState();
        sendJson(res, 200, { clinical });
        return;
      }

      if (pathname === '/api/doses/trigger' && req.method === 'POST') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        if (session.user.role !== 'patient') {
          sendJson(res, 403, { error: 'Only Patient accounts can trigger dose reminders.' });
          return;
        }
        const result = store.triggerNextDueReminder();
        broadcastState();
        sendJson(res, 200, result);
        return;
      }

      if (pathname.startsWith('/api/doses/') && pathname.endsWith('/log') && req.method === 'POST') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        if (session.user.role !== 'patient') {
          sendJson(res, 403, { error: 'Only Patient accounts can log home doses.' });
          return;
        }
        const doseId = decodeURIComponent(pathname.split('/')[3] ?? '');
        const body = await readJsonBody(req);
        const clinical = store.logDose({
          doseId,
          action: body.action,
          via: body.via ?? 'voice',
          utterance: body.utterance,
        });
        broadcastState();
        sendJson(res, 200, { clinical });
        return;
      }

      if (pathname === '/api/caregiver/simulate-misses' && req.method === 'POST') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        if (session.user.role !== 'caregiver') {
          sendJson(res, 403, { error: 'Only Caregiver accounts can trigger caregiver alert simulation.' });
          return;
        }
        const clinical = store.simulateConsecutiveMisses();
        broadcastState();
        sendJson(res, 200, { clinical });
        return;
      }

      if (pathname === '/api/reset' && req.method === 'POST') {
        const session = authenticate(req, urlObj);
        if (!session) {
          sendJson(res, 401, { error: 'Not authenticated.' });
          return;
        }
        const clinical = store.resetClinicalData();
        broadcastState();
        sendJson(res, 200, { clinical });
        return;
      }

      // Static SPA file serving from dist/
      if (fs.existsSync(distDir)) {
        const cleanPath = pathname === '/' ? '/index.html' : pathname;
        const candidatePath = path.normalize(path.join(distDir, cleanPath));
        const safeWithinDist = candidatePath.startsWith(distDir);
        const fileToServe =
          safeWithinDist &&
          fs.existsSync(candidatePath) &&
          fs.statSync(candidatePath).isFile()
            ? candidatePath
            : path.join(distDir, 'index.html');

        const ext = path.extname(fileToServe).toLowerCase();
        const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
        const data = fs.readFileSync(fileToServe);
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
        return;
      }

      sendJson(res, 404, { error: 'Not found (frontend dist/ not built yet).' });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  };

  return { store, handleRequest, broadcastState };
}

function startUnifiedServer() {
  const app = createAushadhiApp();
  const port = Number(process.env.PORT ?? 3000);

  const server = http.createServer((req, res) => {
    void app.handleRequest(req, res, port);
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`AushadhiVani server listening at http://localhost:${port}`);
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startUnifiedServer();
}
