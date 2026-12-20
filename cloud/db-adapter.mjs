// SQLite/Turso/libSQL adapter for Vercel and local Node runtimes.
// Supports Turso HTTP pipeline API (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN)
// as well as local node:sqlite fallback when running without Turso.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

let cachedDb = null;
let schemaInitialized = false;

function toTursoArg(v) {
  if (v === null || v === undefined) return { type: 'null' };
  if (typeof v === 'number') {
    return Number.isInteger(v) ? { type: 'integer', value: String(v) } : { type: 'float', value: v };
  }
  return { type: 'text', value: String(v) };
}

function fromTursoRow(cols, row) {
  const obj = {};
  for (let i = 0; i < cols.length; i++) {
    const col = cols[i].name;
    const cell = row[i];
    if (!cell || cell.type === 'null') obj[col] = null;
    else if (cell.type === 'integer') obj[col] = Number(cell.value);
    else if (cell.type === 'float') obj[col] = Number(cell.value);
    else obj[col] = cell.value;
  }
  return obj;
}

function readMigrationStatements(filePath) {
  const raw = readFileSync(filePath, 'utf8');
  return raw
    .split('--> statement-breakpoint')
    .map(s => s.trim())
    .filter(Boolean);
}

function createTursoAdapter(rawUrl, authToken) {
  const baseUrl = rawUrl.replace(/^libsql:\/\//, 'https://').replace(/\/$/, '');
  const endpoint = `${baseUrl}/v2/pipeline`;

  async function pipeline(stmts) {
    const requests = [
      { type: 'execute', stmt: { sql: 'PRAGMA foreign_keys=ON' } },
      ...stmts.map(s => ({
        type: 'execute',
        stmt: { sql: s.sql, args: (s.values || []).map(toTursoArg) }
      })),
      { type: 'close' }
    ];
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
      },
      body: JSON.stringify({ requests })
    });
    if (!res.ok) {
      throw new Error(`Turso HTTP error ${res.status}`);
    }
    const data = await res.json();
    const results = [];
    for (let i = 1; i <= stmts.length; i++) {
      const item = data.results?.[i];
      if (!item || item.type === 'error') {
        throw new Error(item?.error?.message || 'Database query error');
      }
      const resObj = item.response?.result;
      const cols = resObj?.cols || [];
      const rows = (resObj?.rows || []).map(r => fromTursoRow(cols, r));
      results.push({
        success: true,
        results: rows,
        meta: { changes: Number(resObj?.affected_row_count || 0) }
      });
    }
    return results;
  }

  async function ensureSchema() {
    if (schemaInitialized) return;
    const check = await pipeline([
      {
        sql: "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('tc_users','tc_recovery_codes')",
        values: []
      }
    ]);
    const existing = new Set(check[0].results.map(r => r.name));
    const dir = join(process.cwd(), 'drizzle');
    const files = readdirSync(dir)
      .filter(x => x.endsWith('.sql'))
      .sort();
    for (const name of files) {
      if (name.startsWith('0000_') && existing.has('tc_users')) continue;
      if (name.startsWith('0001_') && existing.has('tc_recovery_codes')) continue;
      const statements = readMigrationStatements(join(dir, name)).map(sql => ({ sql, values: [] }));
      if (statements.length) await pipeline(statements);
    }
    schemaInitialized = true;
  }

  function prepare(sql) {
    return {
      bind(...values) {
        return {
          _stmt: { sql, values },
          async first() {
            await ensureSchema();
            const [r] = await pipeline([{ sql, values }]);
            return r.results[0] || null;
          },
          async all() {
            await ensureSchema();
            const [r] = await pipeline([{ sql, values }]);
            return r;
          },
          async run() {
            await ensureSchema();
            const [r] = await pipeline([{ sql, values }]);
            return r;
          }
        };
      }
    };
  }

  return {
    prepare,
    async batch(items) {
      await ensureSchema();
      return pipeline(items.map(x => x._stmt));
    }
  };
}

async function createLocalSqliteAdapter() {
  const { DatabaseSync } = await import('node:sqlite');
  const dbPath = process.env.SQLITE_PATH || '/tmp/teclea-vercel.sqlite';
  const sql = new DatabaseSync(dbPath);
  sql.exec('PRAGMA foreign_keys=ON');
  const rows = sql
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('tc_users','tc_recovery_codes')")
    .all();
  const existing = new Set(rows.map(r => r.name));
  const dir = join(process.cwd(), 'drizzle');
  for (const name of readdirSync(dir)
    .filter(x => x.endsWith('.sql'))
    .sort()) {
    if (name.startsWith('0000_') && existing.has('tc_users')) continue;
    if (name.startsWith('0001_') && existing.has('tc_recovery_codes')) continue;
    sql.exec(readFileSync(join(dir, name), 'utf8'));
  }
  function prepare(text) {
    return {
      bind(...values) {
        const execute = () => {
          const s = sql.prepare(text);
          if (s.columns().length) {
            const rowsOut = s.all(...values);
            return {
              success: true,
              results: rowsOut,
              meta: { changes: Number(sql.prepare('SELECT changes() AS n').get().n) }
            };
          }
          const result = s.run(...values);
          return {
            success: true,
            results: [],
            meta: { changes: Number(result.changes) }
          };
        };
        return {
          _stmt: { text, values },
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
    }
  };
}

export async function getAdapterDb() {
  if (cachedDb) return cachedDb;
  const tursoUrl = process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL;
  const tursoToken = process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN;
  if (tursoUrl) {
    cachedDb = createTursoAdapter(tursoUrl, tursoToken);
  } else {
    cachedDb = await createLocalSqliteAdapter();
  }
  return cachedDb;
}
