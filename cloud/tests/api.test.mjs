import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { handleApi } from '../api.mjs';
import { PASSWORD_POLICY_ERROR } from '../security.mjs';
import lessons from '../lessons.json' with { type: 'json' };

// Runs authored SQL migrations against real in-memory SQLite with the same adapter contract.
function database() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON');
  for (const name of readdirSync('drizzle').filter(x => x.endsWith('.sql')).sort()) {
    sql.exec(readFileSync('drizzle/' + name, 'utf8'));
  }
  function prepare(text) {
    return {
      bind(...values) {
        const execute = () => {
          const s = sql.prepare(text);
          if (s.columns().length) {
            const rows = s.all(...values);
            return { success: true, results: rows, meta: { changes: Number(sql.prepare('SELECT changes() AS n').get().n) } };
          }
          const result = s.run(...values);
          return { success: true, results: [], meta: { changes: Number(result.changes) } };
        };
        return {
          first: async () => sql.prepare(text).get(...values) || null,
          all: async () => execute(),
          run: async () => execute(),
          execute
        };
      }
    };
  }
  return {
    prepare,
    async batch(items) {
      sql.exec('BEGIN');
      try {
        const results = items.map(x => x.execute());
        sql.exec('COMMIT');
        return results;
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      }
    },
    close: () => sql.close()
  };
}

function setup(t) {
  const db = database();
  t.after(() => db.close());
  let time = 1800000000000;
  function client() {
    let cookie = '';
    let csrf = '';
    return {
      async req(path, body, headers = {}) {
        const r = await handleApi(
          new Request('https://teclea.test/api/' + path, {
            method: body === undefined ? 'GET' : 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrf, ...headers },
            body: body === undefined ? undefined : JSON.stringify(body)
          }),
          db,
          () => time
        );
        const c = r.headers.get('Set-Cookie');
        if (c) cookie = c.split(';')[0];
        const data = await r.json();
        if (data.csrf) csrf = data.csrf;
        return { status: r.status, data, headers: r.headers };
      },
      async register(name, password = 'clave_segura1') {
        const r = await this.req('register', { username: name, password });
        assert.equal(r.status, 200, JSON.stringify(r.data));
        await this.req('session');
        return r;
      }
    };
  }
  return { client, advance: ms => { time += ms; }, now: () => time, db };
}

async function roomPair(f) {
  const a = f.client();
  const b = f.client();
  await a.register('alice');
  await b.register('bob');
  const r = await a.req('duels/create', {});
  assert.equal(r.status, 200, JSON.stringify(r));
  const code = r.data.duel.code;
  assert.equal((await b.req('duels/join', { code })).status, 200);
  return { a, b, code };
}

test('unique accounts, 8+ char password policy, secure cookies and session invalidation', async t => {
  const f = setup(t);
  const a = f.client();
  const b = f.client();

  const shortPass = await a.req('register', { username: 'alice', password: '1234567' });
  assert.equal(shortPass.status, 400);
  assert.equal(shortPass.data.error, PASSWORD_POLICY_ERROR);

  const r = await a.register('alice', 'clave1234');
  assert.match(r.headers.get('Set-Cookie'), /Secure/);
  assert.match(r.headers.get('Set-Cookie'), /HttpOnly/);
  assert.match(r.data.recoveryCode, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal((await a.req('session')).data.hasRecoveryCode, true);

  assert.equal((await b.req('register', { username: 'ALICE', password: 'otra_clave_1' })).status, 409);
  assert.equal((await b.req('login', { username: 'alice', password: 'incorrecta' })).status, 401);
  assert.equal((await a.req('logout', {})).status, 200);
  assert.equal((await a.req('session')).data.user, null);
  assert.equal((await a.req('login', { username: 'alice', password: 'clave1234' })).status, 200);
});

test('password recovery rotates code, invalidates old sessions and allows password change', async t => {
  const f = setup(t);
  const a = f.client();
  const device2 = f.client();
  const anon = f.client();

  const reg = await a.register('sofia', 'clave_inicial1');
  const firstCode = reg.data.recoveryCode;
  assert.equal((await device2.req('login', { username: 'sofia', password: 'clave_inicial1' })).status, 200);
  await device2.req('session');

  // Wrong recovery code fails
  const badRecover = await anon.req('account/recover', {
    username: 'sofia',
    recoveryCode: 'AAAA-AAAA-AAAA-AAAA',
    newPassword: 'nueva_clave99'
  });
  assert.equal(badRecover.status, 401);

  // Too-short new password fails with unified message
  const shortRecover = await anon.req('account/recover', {
    username: 'sofia',
    recoveryCode: firstCode,
    newPassword: 'short'
  });
  assert.equal(shortRecover.status, 400);
  assert.equal(shortRecover.data.error, PASSWORD_POLICY_ERROR);

  // Valid recovery succeeds, rotates code, invalidates existing sessions
  const okRecover = await anon.req('account/recover', {
    username: 'sofia',
    recoveryCode: firstCode,
    newPassword: 'nueva_clave99'
  });
  assert.equal(okRecover.status, 200, JSON.stringify(okRecover.data));
  assert.ok(okRecover.data.recoveryCode && okRecover.data.recoveryCode !== firstCode);

  // Old sessions are invalidated
  assert.equal((await a.req('session')).data.user, null);
  assert.equal((await device2.req('session')).data.user, null);

  // Old recovery code cannot be reused
  assert.equal(
    (await anon.req('account/recover', { username: 'sofia', recoveryCode: firstCode, newPassword: 'otra_clave123' })).status,
    401
  );

  // Login with new password works, then change password and regenerate recovery code
  assert.equal((await a.req('login', { username: 'sofia', password: 'nueva_clave99' })).status, 200);
  await a.req('session');
  assert.equal(
    (await a.req('account/password', { currentPassword: 'wrong_pass1', newPassword: 'tercera_clave1' })).status,
    401
  );
  assert.equal(
    (await a.req('account/password', { currentPassword: 'nueva_clave99', newPassword: 'tercera_clave1' })).status,
    200
  );
  const rotated = await a.req('account/recovery-code', { password: 'tercera_clave1' });
  assert.equal(rotated.status, 200);
  assert.ok(rotated.data.recoveryCode && rotated.data.recoveryCode !== okRecover.data.recoveryCode);
});

test('CSRF, Origin, body and anonymous access validation', async t => {
  const f = setup(t);
  const a = f.client();
  assert.equal((await a.req('duels/create', {})).status, 401);
  await a.register('alice');
  assert.equal((await a.req('preferences', {}, { 'X-CSRF-Token': '' })).status, 403);
  assert.equal((await a.req('preferences', {}, { Origin: 'https://other.test' })).status, 403);
  assert.equal((await a.req('preferences', { sound: 'yes' })).status, 400);
  assert.equal((await a.req('preferences', { theme: 'neon' })).status, 400);
  assert.equal((await a.req('preferences', { reducedMotion: 'yes' })).status, 400);
});

test('all solo levels unlock in order, extended preferences persist and remain isolated across accounts', async t => {
  const f = setup(t);
  const a = f.client();
  const b = f.client();
  await a.register('alice');
  await b.register('bob');
  const attempt = i => ({ lesson: i, total: lessons[i].text.length, errors: 0, duration: 30 });
  assert.equal((await a.req('attempt', attempt(1))).status, 403);
  for (let i = 0; i < lessons.length; i++) assert.equal((await a.req('attempt', attempt(i))).status, 200);
  const prefRes = await a.req('preferences', {
    layout: 'es',
    geometry: 'ansi',
    tutorialDone: true,
    keyboardChosen: true,
    showHands: false,
    reducedMotion: true,
    soundStyle: 'mech',
    theme: 'dark',
    custom: { Semicolon: 'ñ', p_0: '1,100,45.2' },
    freeStats: { bestWpm: 72.5, testsCompleted: 3, history: [{ wpm: 72.5, accuracy: 98.2, mode: '30s', corpus: 'es', at: 1800000000000 }] }
  });
  assert.equal(prefRes.status, 200, JSON.stringify(prefRes.data));
  assert.equal((await a.req('session')).data.progress.length, lessons.length);
  assert.equal((await b.req('session')).data.progress.length, 0);
  assert.deepEqual((await b.req('session')).data.preferences, {});
  await a.req('logout', {});
  await a.req('login', { username: 'alice', password: 'clave_segura1' });
  const recovered = (await a.req('session')).data.preferences;
  assert.equal(recovered.tutorialDone, true);
  assert.equal(recovered.keyboardChosen, true);
  assert.equal(recovered.theme, 'dark');
  assert.equal(recovered.soundStyle, 'mech');
  assert.equal(recovered.showHands, false);
  assert.equal(recovered.reducedMotion, true);
  assert.equal(recovered.freeStats.bestWpm, 72.5);
  assert.equal(recovered.custom.p_0, undefined);
  assert.equal(recovered.custom.Semicolon, 'ñ');
  const exported = await a.req('account/export', {});
  assert.equal(exported.status, 200);
  assert.equal(exported.data.account.username, 'alice');
  assert.equal(exported.data.attempts.length, lessons.length);
  assert.equal((await a.req('account/delete', { confirm: 'wrong', password: 'clave_segura1' })).status, 400);
  assert.equal((await a.req('account/delete', { confirm: 'alice', password: 'wrong_password' })).status, 401);
  assert.equal((await a.req('account/delete', { confirm: 'alice', password: 'clave_segura1' })).status, 200);
  assert.equal((await a.req('session')).data.user, null);
});

test('room capacity is two, outsiders cannot read and countdown needs both players', async t => {
  const f = setup(t);
  const { a, b, code } = await roomPair(f);
  const c = f.client();
  await c.register('carol');
  assert.equal((await c.req('duels/state?code=' + code)).status, 403);
  assert.equal((await c.req('duels/join', { code })).status, 409);
  const first = await a.req('duels/ready', { code });
  assert.equal(first.data.duel.starts, null);
  const second = await b.req('duels/ready', { code });
  assert.equal(second.data.duel.starts, f.now() + 3000);
  assert.equal((await a.req('duels/input', { code, events: [{ seq: 1, key: 'x' }] })).status, 409);
});

test('accepted keystrokes determine progress, retries are idempotent and winner is shared', async t => {
  const f = setup(t);
  const { a, b, code } = await roomPair(f);
  await a.req('duels/ready', { code });
  const r = await b.req('duels/ready', { code });
  const text = r.data.duel.text;
  f.advance(13000);
  const wrong = await a.req('duels/input', { code, events: [{ seq: 1, key: '§' }] });
  assert.equal(wrong.data.duel.players.find(p => p.you).errors, 1);
  const first = text.slice(0, 60).split('').map((key, i) => ({ seq: i + 2, key }));
  let reply = await a.req('duels/input', { code, events: first });
  assert.equal(reply.data.duel.players.find(p => p.you).position, 60);
  reply = await a.req('duels/input', { code, events: first });
  assert.equal(reply.data.duel.players.find(p => p.you).position, 60);
  for (let offset = 60; offset < text.length; offset += 60) {
    const events = text.slice(offset, offset + 60).split('').map((key, i) => ({ seq: offset + i + 2, key }));
    reply = await a.req('duels/input', { code, events });
    assert.equal(reply.status, 200, JSON.stringify(reply.data));
  }
  assert.equal(reply.data.duel.winner, 'alice');
  assert.equal(reply.data.duel.ended, true);
  const other = await b.req('duels/state?code=' + code);
  assert.equal(other.data.duel.winner, 'alice');
  assert.equal(other.data.duel.players.find(p => p.username === 'alice').errors, 1);
});

test('out-of-order, impossible and oversized input cannot claim a win', async t => {
  const f = setup(t);
  const { a, b, code } = await roomPair(f);
  await a.req('duels/ready', { code });
  const r = await b.req('duels/ready', { code });
  f.advance(3001);
  assert.equal((await a.req('duels/input', { code, events: [{ seq: 2, key: 'x' }] })).status, 400);
  const events = r.data.duel.text.slice(0, 64).split('').map((key, i) => ({ seq: i + 1, key }));
  assert.equal((await a.req('duels/input', { code, events })).status, 400);
  assert.equal((await a.req('duels/input', { code, events: Array(65).fill({ seq: 1, key: 'x' }) })).status, 400);
  const state = (await b.req('duels/state?code=' + code)).data.duel;
  assert.equal(state.winner, null);
  assert.equal(state.players.find(p => !p.you).position, 0);
});

test('buffered typos count as errors even when a later key matches the next character', async t => {
  const f = setup(t);
  const { a, b, code } = await roomPair(f);
  await a.req('duels/ready', { code });
  const ready = await b.req('duels/ready', { code });
  const key = ready.data.duel.text[0];
  f.advance(5000);
  const reply = await a.req('duels/input', {
    code,
    events: [
      { seq: 1, key: '§', mistake: true },
      { seq: 2, key, mistake: true },
      { seq: 3, key }
    ]
  });
  assert.equal(reply.status, 200);
  const player = reply.data.duel.players.find(p => p.you);
  assert.equal(player.position, 1);
  assert.equal(player.errors, 2);
  assert.equal(player.seq, 3);
});

test('leaving forfeits, ended rooms permit new duels and timeouts are shared', async t => {
  const f = setup(t);
  const { a, b, code } = await roomPair(f);
  assert.equal((await a.req('duels/create', {})).status, 409);
  await a.req('duels/leave', { code });
  assert.equal((await b.req('duels/state?code=' + code)).data.duel.winner, 'bob');
  const room = await a.req('duels/create', {});
  const next = room.data.duel.code;
  await b.req('duels/join', { code: next });
  await a.req('duels/ready', { code: next });
  await b.req('duels/ready', { code: next });
  f.advance(124000);
  const x = (await a.req('duels/state?code=' + next)).data.duel;
  const y = (await b.req('duels/state?code=' + next)).data.duel;
  assert.equal(x.ended, true);
  assert.equal(y.ended, true);
  assert.equal(x.winner, null);
  assert.equal(y.winner, null);
});

test('duel polling is rate-limited per room and stale rooms are purged from DB', async t => {
  const f = setup(t);
  const { a, code } = await roomPair(f);
  for (let i = 0; i < 90; i++) {
    assert.equal((await a.req('duels/state?code=' + code)).status, 200);
  }
  assert.equal((await a.req('duels/state?code=' + code)).status, 429);

  // Advance past room expiry + retention (15 min + 1h + 1s)
  f.advance(900000 + 3600000 + 1000);
  const nextRoom = await a.req('duels/create', {});
  assert.equal(nextRoom.status, 200);
  const oldRoom = await f.db.prepare('SELECT code FROM tc_duels WHERE code=?').bind(code).first();
  assert.equal(oldRoom, null, 'Expired room must be cleaned up');
});

test('login rate limiting persists in the database', async t => {
  const f = setup(t);
  const a = f.client();
  for (let i = 0; i < 12; i++) assert.equal((await a.req('login', { username: '', password: '' })).status, 400);
  assert.equal((await a.req('login', { username: '', password: '' })).status, 429);
  f.advance(61000);
  assert.equal((await a.req('login', { username: '', password: '' })).status, 400);
});

test('Vercel entry serves static UI, speed module and API routes over db-adapter', async _t => {
  const { handleVercelWebRequest } = await import('../vercel-entry.mjs');
  const home = await handleVercelWebRequest(new Request('https://teclea.vercel.app/'));
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /Teclea\.io/);
  assert.match(html, /toast-root/);

  for (const asset of [
    '/app.js',
    '/metrics.js',
    '/dom.js',
    '/auth.js',
    '/keyboard-ui.js',
    '/lessons.js',
    '/progress.js',
    '/mobile-notice.js',
    '/speed.js',
    '/online.js',
    '/keyboards.js',
    '/styles/tokens.css',
    '/styles/base.css',
    '/styles/components.css',
    '/styles/pages.css',
    '/styles/home.css',
    '/styles/lessons.css',
    '/styles/speed.css',
    '/styles/duel.css',
    '/styles/progress.css',
    '/styles/settings.css',
    '/styles/mobile.css',
    '/hands.svg'
  ]) {
    const res = await handleVercelWebRequest(new Request('https://teclea.vercel.app' + asset));
    assert.equal(res.status, 200, `Expected 200 for ${asset}`);
    const txt = await res.text();
    assert.ok(txt.length > 100, `Expected non-empty content for ${asset}`);
    if (asset.endsWith('.js')) {
      assert.doesNotMatch(txt, /MatiMollo/i, `Personal username must not appear in ${asset}`);
    }
  }

  for (const font of ['/fonts/inter-var.woff2', '/fonts/jetbrains-mono-var.woff2']) {
    const res = await handleVercelWebRequest(new Request('https://teclea.vercel.app' + font));
    assert.equal(res.status, 200, `Expected 200 for ${font}`);
    assert.equal(res.headers.get('Content-Type'), 'font/woff2');
    const buf = Buffer.from(await res.arrayBuffer());
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'wOF2', `Expected valid WOFF2 header for ${font}`);
  }

  const health = await handleVercelWebRequest(new Request('https://teclea.vercel.app/api/health'));
  assert.equal(health.status, 200);
  for (const res of [home, health]) {
    assert.match(res.headers.get('Content-Security-Policy') || '', /default-src 'self'/);
    assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(res.headers.get('Referrer-Policy'), 'same-origin');
    assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
    assert.match(res.headers.get('Strict-Transport-Security') || '', /max-age=31536000/);
  }
  const missing = await handleVercelWebRequest(new Request('https://teclea.vercel.app/no-existe'));
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(missing.headers.get('Referrer-Policy'), 'same-origin');
  assert.match(missing.headers.get('Content-Security-Policy') || '', /default-src 'self'/);
  assert.match(missing.headers.get('Strict-Transport-Security') || '', /max-age=31536000/);
});
