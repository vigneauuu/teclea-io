import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { handleVercelWebRequest } from '../cloud/vercel-entry.mjs';

const args = process.argv.slice(2);
const portFlagIndex = args.indexOf('--port');
const port = Number(
  (portFlagIndex !== -1 && args[portFlagIndex + 1]) ||
    process.env.TECLEA_PORT ||
    process.env.PORT ||
    8766
);
const host = process.env.TECLEA_HOST || '127.0.0.1';

if (!process.env.TURSO_DATABASE_URL && !process.env.SQLITE_PATH) {
  const dataDir = join(process.cwd(), 'data');
  mkdirSync(dataDir, { recursive: true });
  process.env.SQLITE_PATH = join(dataDir, 'teclea-local.sqlite');
}

const server = createServer(async (req, res) => {
  try {
    const origin = `http://${req.headers.host || `${host}:${port}`}`;
    const url = new URL(req.url || '/', origin);
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) {
        for (const item of v) headers.append(k, item);
      } else {
        headers.set(k, v);
      }
    }

    let body;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      body = Buffer.concat(chunks);
    }

    const webReq = new Request(url, {
      method: req.method,
      headers,
      body
    });

    const webRes = await handleVercelWebRequest(webReq);
    res.statusCode = webRes.status;
    webRes.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') return;
      res.setHeader(key, value);
    });
    const setCookies = typeof webRes.headers.getSetCookie === 'function' ? webRes.headers.getSetCookie() : [];
    if (setCookies.length) res.setHeader('Set-Cookie', setCookies);

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const buf = Buffer.from(await webRes.arrayBuffer());
    res.end(buf);
  } catch (err) {
    console.error('Local server error:', err?.message || err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Error interno del servidor local.');
  }
});

server.listen(port, host, () => {
  console.log(`Teclea.io listo en http://${host}:${port}`);
});
