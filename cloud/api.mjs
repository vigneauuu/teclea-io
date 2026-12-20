import lessons from './lessons.json' with { type: 'json' };
import { randomBytes } from 'node:crypto';
import {
  digest,
  hashPassword,
  verifyPassword,
  randomToken,
  same,
  isValidPassword,
  generateRecoveryCode,
  normalizeRecoveryCode,
  USERNAME_PATTERN,
  USERNAME_POLICY_ERROR,
  PASSWORD_POLICY_ERROR
} from './security.mjs';
import { applyEvents, raceResult, RACE_MS, RACE_TEXTS } from './race.mjs';

const DUMMY_HASH = 'scrypt-v1$00000000000000000000000000000000$' + '00'.repeat(64);
const MAX_ACTIVE_DUELS = 200;
const ROOM_LIFETIME_MS = 900000; // 15 min
const ROOM_RETENTION_MS = 3600000; // 1 hora tras expirar
const FINISHED_ROOM_RETENTION_MS = 900000; // 15 min tras terminar
const ROOM_POLL_LIMIT_PER_MIN = 90;
const ROOM_INPUT_LIMIT_PER_MIN = 360;

class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (status, message) => {
  throw new Problem(status, message);
};
const statement = (db, sql, ...values) => db.prepare(sql).bind(...values);
const first = (db, sql, ...values) => statement(db, sql, ...values).first();
const all = async (db, sql, ...values) => (await statement(db, sql, ...values).all()).results;
const run = (db, sql, ...values) => statement(db, sql, ...values).run();

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers
    }
  });

const cookie = (token, url, clear = false) =>
  `teclea_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${clear ? 0 : 604800}${
    url.protocol === 'https:' ? '; Secure' : ''
  }`;

function getClientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

async function getSession(request, db, now) {
  const token = request.headers
    .get('Cookie')
    ?.split(';')
    .map(x => x.trim())
    .find(x => x.startsWith('teclea_session='))
    ?.slice(15);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return first(
    db,
    'SELECT s.*,u.username FROM tc_sessions s JOIN tc_users u ON u.id=s.uid WHERE s.token=? AND s.expires>?',
    digest(token),
    now
  );
}

async function limited(db, key, now, limit, message = 'Demasiados intentos. Espera un minuto.') {
  const rows = await db.batch([
    statement(db, 'DELETE FROM tc_limits WHERE expires<=?', now),
    statement(
      db,
      'INSERT INTO tc_limits(key,hits,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits',
      key + ':' + Math.floor(now / 60000),
      now + 60000
    )
  ]);
  if (rows[1].results[0].hits > limit) fail(429, message);
}

async function cleanupStaleData(db, now) {
  await db.batch([
    statement(db, 'DELETE FROM tc_duels WHERE expires<=?', now - ROOM_RETENTION_MS),
    statement(db, 'DELETE FROM tc_duels WHERE winner IS NOT NULL AND created<=?', now - FINISHED_ROOM_RETENTION_MS),
    statement(db, 'DELETE FROM tc_sessions WHERE expires<=?', now),
    statement(db, 'DELETE FROM tc_limits WHERE expires<=?', now)
  ]);
}

async function snapshot(db, s) {
  const [p, progress, rec] = await Promise.all([
    first(db, 'SELECT payload FROM tc_preferences WHERE uid=?', s.uid),
    all(
      db,
      'SELECT lesson,MAX(passed) AS passed,MAX(accuracy) AS accuracy,MAX(wpm) AS wpm,COUNT(*) AS attempts FROM tc_attempts WHERE uid=? GROUP BY lesson',
      s.uid
    ),
    first(db, 'SELECT 1 AS ok FROM tc_recovery_codes WHERE uid=?', s.uid)
  ]);
  return {
    user: { username: s.username },
    csrf: s.csrf,
    hasRecoveryCode: !!rec,
    preferences: p ? JSON.parse(p.payload) : {},
    progress
  };
}

async function getRoom(db, code, uid, now) {
  if (typeof code !== 'string' || !/^[A-Z2-9]{6}$/.test(code)) {
    fail(400, 'El código debe tener seis letras o números.');
  }
  const room = await first(db, 'SELECT * FROM tc_duels WHERE code=?', code);
  if (!room) fail(404, 'No encontramos esa sala. Revisa el código.');
  const players = await all(
    db,
    'SELECT p.*,u.username FROM tc_players p JOIN tc_users u ON u.id=p.uid WHERE code=? ORDER BY p.uid',
    code
  );
  if (!players.some(p => p.uid === uid)) fail(403, 'Únete a esta sala para ver la carrera.');
  const { ended, winner } = raceResult(room, players, now);
  const raceEnd =
    players.find(p => p.uid === room.winner)?.finished ||
    (room.expires <= now ? room.expires : Math.min(now, (room.starts || now) + RACE_MS));
  return {
    room,
    players,
    state: {
      code,
      text: room.text,
      starts: room.starts,
      now,
      expires: room.expires,
      duration: RACE_MS,
      ended,
      winner: winner ? players.find(p => p.uid === winner)?.username || null : null,
      players: players.map(p => ({
        username: p.username,
        you: p.uid === uid,
        ready: !!p.ready,
        position: p.position,
        errors: p.errors,
        seq: p.seq,
        finished: p.finished,
        accuracy: p.position + p.errors ? Math.round((1000 * p.position) / (p.position + p.errors)) / 10 : 100,
        wpm:
          room.starts && now > room.starts
            ? Math.round(p.position / 5 / (Math.max(1000, (p.finished || raceEnd) - room.starts) / 60000))
            : 0
      }))
    }
  };
}

async function readBody(request) {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') fail(415, 'Se requiere JSON.');
  if (Number(request.headers.get('Content-Length') || 0) > 20000) fail(413, 'Solicitud demasiado grande.');
  const reader = request.body?.getReader();
  if (!reader) fail(400, 'Faltan datos.');
  const chunks = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 20000) {
      await reader.cancel();
      fail(413, 'Solicitud demasiado grande.');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    fail(400, 'JSON inválido.');
  }
  if (!body || Array.isArray(body) || typeof body !== 'object') fail(400, 'Formato inválido.');
  return body;
}

function validateFreeStats(raw) {
  if (!raw || Array.isArray(raw) || typeof raw !== 'object') fail(400, 'Estadísticas inválidas.');
  const clean = {};
  if (raw.bestWpm !== undefined) {
    if (typeof raw.bestWpm !== 'number' || !Number.isFinite(raw.bestWpm) || raw.bestWpm < 0 || raw.bestWpm > 400) {
      fail(400, 'Marca personal inválida.');
    }
    clean.bestWpm = Math.round(raw.bestWpm * 10) / 10;
  }
  if (raw.testsCompleted !== undefined) {
    if (!Number.isInteger(raw.testsCompleted) || raw.testsCompleted < 0 || raw.testsCompleted > 1000000) {
      fail(400, 'Contador inválido.');
    }
    clean.testsCompleted = raw.testsCompleted;
  }
  if (raw.history !== undefined) {
    if (!Array.isArray(raw.history) || raw.history.length > 20) fail(400, 'Historial inválido.');
    clean.history = raw.history.map(item => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) fail(400, 'Entrada inválida.');
      const { wpm, accuracy, mode, corpus, at } = item;
      if (
        typeof wpm !== 'number' || !Number.isFinite(wpm) || wpm < 0 || wpm > 400 ||
        typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100 ||
        typeof mode !== 'string' || mode.length > 24 ||
        typeof corpus !== 'string' || corpus.length > 24 ||
        typeof at !== 'number' || !Number.isFinite(at)
      ) {
        fail(400, 'Entrada de historial inválida.');
      }
      return {
        wpm: Math.round(wpm * 10) / 10,
        accuracy: Math.round(accuracy * 10) / 10,
        mode,
        corpus,
        at: Math.trunc(at)
      };
    });
  }
  return clean;
}

export async function handleApi(request, db, clock = Date.now) {
  const now = clock();
  const url = new URL(request.url);
  const path = url.pathname;
  try {
    if (!db) fail(503, 'La base de datos todavía no está disponible.');
    if (request.method === 'GET' && path === '/api/health') return json({ ok: true, service: 'teclea', version: 4 });
    if (request.method === 'GET' && path === '/api/lessons') return json({ lessons });
    const s = await getSession(request, db, now);
    if (request.method === 'GET') {
      if (path === '/api/session') return json(s ? await snapshot(db, s) : { user: null });
      if (path === '/api/duels/state') {
        if (!s) fail(401, 'Inicia sesión.');
        const code = url.searchParams.get('code');
        await limited(
          db,
          `poll:${s.uid}:${typeof code === 'string' ? code.slice(0, 8) : ''}`,
          now,
          ROOM_POLL_LIMIT_PER_MIN,
          'Demasiadas consultas en esta sala. Espera unos segundos.'
        );
        return json({ duel: (await getRoom(db, code, s.uid, now)).state });
      }
      fail(404, 'Ruta inexistente.');
    }
    if (request.method !== 'POST') fail(405, 'Método no permitido.');
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) fail(403, 'Origen no autorizado.');
    const body = await readBody(request);

    if (path === '/api/register' || path === '/api/login') {
      await limited(db, 'auth:' + digest(getClientIp(request)), now, 12);
      const rawName = typeof body.username === 'string' ? body.username.trim() : '';
      const name = rawName.toLowerCase();
      if (!USERNAME_PATTERN.test(name)) fail(400, USERNAME_POLICY_ERROR);
      if (!isValidPassword(body.password)) fail(400, PASSWORD_POLICY_ERROR);

      const user = await first(db, 'SELECT * FROM tc_users WHERE username=?', name);
      let uid;
      let recoveryCode = null;
      if (path === '/api/register') {
        if (user) fail(409, `El usuario "${rawName}" ya existe. Inicia sesión o elige otro nombre.`);
        const password = await hashPassword(body.password);
        recoveryCode = generateRecoveryCode();
        const recoveryHash = await hashPassword(normalizeRecoveryCode(recoveryCode));
        uid = crypto.randomUUID();
        try {
          await db.batch([
            statement(db, 'INSERT INTO tc_users(id,username,password,created) VALUES(?,?,?,?)', uid, name, password, now),
            statement(
              db,
              'INSERT INTO tc_recovery_codes(uid,code_hash,created) VALUES(?,?,?)',
              uid,
              recoveryHash,
              now
            )
          ]);
        } catch (e) {
          if (String(e).includes('UNIQUE')) {
            fail(409, `El usuario "${rawName}" ya existe. Inicia sesión o elige otro nombre.`);
          }
          throw e;
        }
      } else {
        // Same KDF workload for nonexistent accounts.
        const encoded = user?.password || DUMMY_HASH;
        if (!(await verifyPassword(body.password, encoded))) fail(401, 'Usuario o contraseña incorrectos.');
        uid = user.id;
      }
      const token = randomToken();
      const csrf = randomToken();
      await db.batch([
        statement(db, 'DELETE FROM tc_sessions WHERE expires<=?', now),
        statement(db, 'INSERT INTO tc_sessions VALUES(?,?,?,?)', digest(token), uid, csrf, now + 604800000)
      ]);
      const payload = recoveryCode ? { ok: true, recoveryCode } : { ok: true };
      return json(payload, 200, { 'Set-Cookie': cookie(token, url) });
    }

    if (path === '/api/account/recover') {
      await limited(db, 'recover:' + digest(getClientIp(request)), now, 6);
      const rawName = typeof body.username === 'string' ? body.username.trim() : '';
      const name = rawName.toLowerCase();
      if (!USERNAME_PATTERN.test(name)) fail(400, USERNAME_POLICY_ERROR);
      const normalizedCode = normalizeRecoveryCode(body.recoveryCode);
      if (normalizedCode.length !== 16) {
        fail(400, 'El código de recuperación debe tener 16 caracteres (ej: XXXX-XXXX-XXXX-XXXX).');
      }
      if (!isValidPassword(body.newPassword)) fail(400, PASSWORD_POLICY_ERROR);

      const user = await first(
        db,
        'SELECT u.id, r.code_hash FROM tc_users u LEFT JOIN tc_recovery_codes r ON r.uid=u.id WHERE u.username=?',
        name
      );
      const encodedCode = user?.code_hash || DUMMY_HASH;
      const valid = await verifyPassword(normalizedCode, encodedCode);
      if (!user || !user.code_hash || !valid) {
        fail(401, 'Usuario o código de recuperación incorrectos.');
      }

      const nextPasswordHash = await hashPassword(body.newPassword);
      const nextRecoveryCode = generateRecoveryCode();
      const nextRecoveryHash = await hashPassword(normalizeRecoveryCode(nextRecoveryCode));
      await db.batch([
        statement(db, 'UPDATE tc_users SET password=? WHERE id=?', nextPasswordHash, user.id),
        statement(
          db,
          'INSERT INTO tc_recovery_codes(uid,code_hash,created) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET code_hash=excluded.code_hash,created=excluded.created',
          user.id,
          nextRecoveryHash,
          now
        ),
        statement(db, 'DELETE FROM tc_sessions WHERE uid=?', user.id)
      ]);
      return json({ ok: true, recoveryCode: nextRecoveryCode });
    }

    if (!s) fail(401, 'Inicia sesión para continuar.');
    if (!same(request.headers.get('X-CSRF-Token'), s.csrf)) fail(403, 'Sesión desactualizada. Recarga la página.');

    if (path === '/api/logout') {
      await run(db, 'DELETE FROM tc_sessions WHERE token=?', s.token);
      return json({ ok: true }, 200, { 'Set-Cookie': cookie('', url, true) });
    }

    if (path === '/api/account/password') {
      await limited(db, 'pwd:' + s.uid, now, 6);
      if (!isValidPassword(body.currentPassword)) fail(400, 'Ingresa tu contraseña actual.');
      if (!isValidPassword(body.newPassword)) fail(400, PASSWORD_POLICY_ERROR);
      const user = await first(db, 'SELECT password FROM tc_users WHERE id=?', s.uid);
      if (!user || !(await verifyPassword(body.currentPassword, user.password))) {
        fail(401, 'La contraseña actual no coincide.');
      }
      const nextHash = await hashPassword(body.newPassword);
      await db.batch([
        statement(db, 'UPDATE tc_users SET password=? WHERE id=?', nextHash, s.uid),
        statement(db, 'DELETE FROM tc_sessions WHERE uid=? AND token<>?', s.uid, s.token)
      ]);
      return json({ ok: true });
    }

    if (path === '/api/account/recovery-code') {
      await limited(db, 'reccode:' + s.uid, now, 6);
      if (!isValidPassword(body.password)) fail(400, 'Ingresa tu contraseña actual para generar un nuevo código.');
      const user = await first(db, 'SELECT password FROM tc_users WHERE id=?', s.uid);
      if (!user || !(await verifyPassword(body.password, user.password))) {
        fail(401, 'Contraseña incorrecta.');
      }
      const nextRecoveryCode = generateRecoveryCode();
      const nextRecoveryHash = await hashPassword(normalizeRecoveryCode(nextRecoveryCode));
      await run(
        db,
        'INSERT INTO tc_recovery_codes(uid,code_hash,created) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET code_hash=excluded.code_hash,created=excluded.created',
        s.uid,
        nextRecoveryHash,
        now
      );
      return json({ ok: true, recoveryCode: nextRecoveryCode });
    }

    if (path === '/api/account/export') {
      const [p, attempts] = await Promise.all([
        first(db, 'SELECT payload FROM tc_preferences WHERE uid=?', s.uid),
        all(db, 'SELECT lesson,accuracy,wpm,passed,created FROM tc_attempts WHERE uid=? ORDER BY created', s.uid)
      ]);
      return json({
        account: { username: s.username },
        preferences: p ? JSON.parse(p.payload) : {},
        attempts,
        exportedAt: now
      });
    }

    if (path === '/api/account/delete') {
      await limited(db, 'del:' + s.uid, now, 6);
      if (body.confirm !== s.username) fail(400, 'Escribe tu nombre de usuario exacto para confirmar el borrado.');
      if (!isValidPassword(body.password)) fail(400, 'Ingresa tu contraseña actual para confirmar el borrado.');
      const user = await first(db, 'SELECT password FROM tc_users WHERE id=?', s.uid);
      if (!user || !(await verifyPassword(body.password, user.password))) {
        fail(401, 'La contraseña actual no coincide.');
      }
      await run(db, 'DELETE FROM tc_users WHERE id=?', s.uid);
      return json({ ok: true }, 200, { 'Set-Cookie': cookie('', url, true) });
    }

    if (path === '/api/preferences') {
      const value = {};
      if (body.layout !== undefined) {
        if (typeof body.layout !== 'string' || body.layout.length > 40) fail(400, 'Mapa inválido.');
        value.layout = body.layout;
      }
      if (body.geometry !== undefined) {
        if (!['ansi', 'iso'].includes(body.geometry)) fail(400, 'Geometría inválida.');
        value.geometry = body.geometry;
      }
      for (const key of ['sound', 'tutorialDone', 'keyboardChosen', 'showHands', 'reducedMotion']) {
        if (body[key] !== undefined) {
          if (typeof body[key] !== 'boolean') fail(400, 'Preferencia inválida.');
          value[key] = body[key];
        }
      }
      if (body.soundStyle !== undefined) {
        if (!['soft', 'mech', 'off'].includes(body.soundStyle)) fail(400, 'Estilo de sonido inválido.');
        value.soundStyle = body.soundStyle;
      }
      if (body.theme !== undefined) {
        if (!['light', 'dark'].includes(body.theme)) fail(400, 'Tema inválido.');
        value.theme = body.theme;
      }
      if (body.tutorialStep !== undefined) {
        if (!Number.isInteger(body.tutorialStep) || body.tutorialStep < 0 || body.tutorialStep > 3) {
          fail(400, 'Paso inválido.');
        }
        value.tutorialStep = body.tutorialStep;
      }
      if (body.custom !== undefined) {
        if (!body.custom || Array.isArray(body.custom) || typeof body.custom !== 'object') {
          fail(400, 'Personalización inválida.');
        }
        const filtered = Object.entries(body.custom).filter(([k]) => !k.startsWith('p_'));
        if (filtered.length > 150) fail(400, 'Personalización inválida.');
        if (filtered.some(([k, v]) => k.length > 40 || typeof v !== 'string' || v.length > 8)) {
          fail(400, 'Símbolo inválido.');
        }
        value.custom = Object.fromEntries(filtered);
      }
      if (body.freeStats !== undefined) {
        value.freeStats = validateFreeStats(body.freeStats);
      }
      await run(
        db,
        'INSERT INTO tc_preferences(uid,payload) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET payload=excluded.payload',
        s.uid,
        JSON.stringify(value)
      );
      return json({ ok: true });
    }

    if (path === '/api/attempt') {
      const { lesson, total, errors, duration } = body;
      if (
        !Number.isInteger(lesson) ||
        !lessons[lesson] ||
        total !== lessons[lesson].text.length ||
        !Number.isInteger(errors) ||
        errors < 0 ||
        errors > 10000 ||
        typeof duration !== 'number' ||
        !Number.isFinite(duration) ||
        duration < 1 ||
        duration > 86400
      ) {
        fail(400, 'Resultado inválido.');
      }
      if (lesson && !(await first(db, 'SELECT 1 FROM tc_attempts WHERE uid=? AND lesson=? AND passed=1', s.uid, lesson - 1))) {
        fail(403, 'Completa primero la lección anterior.');
      }
      const accuracy = Math.round((1000 * total) / (total + errors)) / 10;
      const wpm = Math.round(((total / 5) / (duration / 60)) * 10) / 10;
      const passed = accuracy >= lessons[lesson].target;
      await run(
        db,
        'INSERT INTO tc_attempts(uid,lesson,accuracy,wpm,passed,created) VALUES(?,?,?,?,?,?)',
        s.uid,
        lesson,
        accuracy,
        wpm,
        Number(passed),
        now
      );
      return json({ accuracy, wpm, passed });
    }

    if (path === '/api/duels/create') {
      await limited(db, 'room:' + s.uid, now, 6);
      await cleanupStaleData(db, now);
      if (
        await first(
          db,
          'SELECT 1 FROM tc_duels d JOIN tc_players p ON p.code=d.code WHERE p.uid=? AND d.expires>? AND d.winner IS NULL AND (d.starts IS NULL OR d.starts+?>?)',
          s.uid,
          now,
          RACE_MS,
          now
        )
      ) {
        fail(409, 'Ya tienes una sala activa. Sal de ella antes de crear otra.');
      }
      const activeCount = await first(
        db,
        'SELECT COUNT(*) AS n FROM tc_duels WHERE expires>? AND winner IS NULL',
        now
      );
      if ((activeCount?.n || 0) >= MAX_ACTIVE_DUELS) {
        fail(503, 'Hay muchas salas activas en este momento. Inténtalo de nuevo en un minuto.');
      }
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (const n of randomBytes(6)) code += alphabet[n % alphabet.length];
      const text = RACE_TEXTS[randomBytes(1)[0] % RACE_TEXTS.length];
      await db.batch([
        statement(
          db,
          'INSERT INTO tc_duels(code,owner,text,created,expires) VALUES(?,?,?,?,?)',
          code,
          s.uid,
          text,
          now,
          now + ROOM_LIFETIME_MS
        ),
        statement(db, 'INSERT INTO tc_players(code,uid) VALUES(?,?)', code, s.uid)
      ]);
      return json({ duel: (await getRoom(db, code, s.uid, now)).state });
    }

    if (path === '/api/duels/join') {
      await limited(db, 'join:' + s.uid, now, 12);
      await cleanupStaleData(db, now);
      const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
      if (!/^[A-Z2-9]{6}$/.test(code)) fail(400, 'Código inválido.');
      const existing = await first(db, 'SELECT * FROM tc_duels WHERE code=? AND expires>?', code, now);
      if (!existing) fail(404, 'Sala inexistente o caducada.');
      const active = await first(
        db,
        'SELECT d.code FROM tc_duels d JOIN tc_players p ON p.code=d.code WHERE p.uid=? AND d.code<>? AND d.expires>? AND d.winner IS NULL AND (d.starts IS NULL OR d.starts+?>?)',
        s.uid,
        code,
        now,
        RACE_MS,
        now
      );
      if (active) fail(409, 'Sal de tu sala anterior antes de unirte a otra.');
      // Slot allocation is a single conditional INSERT: three concurrent joins cannot overfill.
      await run(
        db,
        'INSERT OR IGNORE INTO tc_players(code,uid) SELECT ?,? WHERE (SELECT COUNT(*) FROM tc_players WHERE code=?)<2 AND (SELECT starts FROM tc_duels WHERE code=?) IS NULL',
        code,
        s.uid,
        code,
        code
      );
      if (!(await first(db, 'SELECT 1 FROM tc_players WHERE code=? AND uid=?', code, s.uid))) {
        fail(409, 'La sala está llena o ya empezó.');
      }
      return json({ duel: (await getRoom(db, code, s.uid, now)).state });
    }

    if (path.startsWith('/api/duels/')) {
      const { room, players, state } = await getRoom(db, body.code, s.uid, now);
      if (path === '/api/duels/leave') {
        const opponent = players.find(p => p.uid !== s.uid);
        await run(db, 'UPDATE tc_duels SET expires=?,winner=COALESCE(winner,?) WHERE code=?', now, opponent?.uid || null, room.code);
        await cleanupStaleData(db, now);
        return json({ ok: true });
      }
      if (state.ended) fail(409, 'Esta carrera ya terminó.');
      if (path === '/api/duels/ready') {
        await db.batch([
          statement(db, 'UPDATE tc_players SET ready=1 WHERE code=? AND uid=?', room.code, s.uid),
          statement(
            db,
            'UPDATE tc_duels SET starts=? WHERE code=? AND starts IS NULL AND (SELECT COUNT(*) FROM tc_players WHERE code=? AND ready=1)=2',
            now + 3000,
            room.code,
            room.code
          )
        ]);
        return json({ duel: (await getRoom(db, room.code, s.uid, now)).state });
      }
      if (path === '/api/duels/input') {
        await limited(
          db,
          `input:${s.uid}:${room.code}`,
          now,
          ROOM_INPUT_LIMIT_PER_MIN,
          'Demasiadas pulsaciones enviadas a esta sala. Espera un momento.'
        );
        if (room.starts === null || now < room.starts) fail(409, 'Espera a que termine la cuenta atrás.');
        const player = players.find(p => p.uid === s.uid);
        let next;
        try {
          next = applyEvents(player, room.text, body.events, now - room.starts);
        } catch (e) {
          fail(400, e.message);
        }
        const updates = await db.batch([
          statement(
            db,
            'UPDATE tc_players SET position=?,errors=?,seq=?,finished=? WHERE code=? AND uid=? AND seq=?',
            next.position,
            next.errors,
            next.seq,
            next.position === room.text.length ? now : null,
            room.code,
            s.uid,
            player.seq
          ),
          statement(
            db,
            'UPDATE tc_duels SET winner=? WHERE code=? AND winner IS NULL AND EXISTS(SELECT 1 FROM tc_players WHERE code=? AND uid=? AND position=?)',
            s.uid,
            room.code,
            room.code,
            s.uid,
            room.text.length
          )
        ]);
        if (!updates[0].meta.changes) fail(409, 'Llegaron pulsaciones simultáneas. Resincronizando.');
        return json({ duel: (await getRoom(db, room.code, s.uid, now)).state });
      }
    }
    fail(404, 'Ruta inexistente.');
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.status);
    console.error('Teclea API failed', path, e?.name || 'Error'); // Never log body, cookies or credentials.
    return json({ error: 'No se pudo completar la operación. Inténtalo de nuevo.' }, 503);
  }
}
