import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { handleApi } from './api.mjs';
import { getAdapterDb } from './db-adapter.mjs';

const security = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};

function applySecurityHeaders(response, url) {
  for (const [k, v] of Object.entries(security)) response.headers.set(k, v);
  if (url.protocol === 'https:') {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return response;
}

export const staticMap = {
  '/': ['web/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['web/app.js', 'text/javascript; charset=utf-8'],
  '/metrics.js': ['web/metrics.js', 'text/javascript; charset=utf-8'],
  '/dom.js': ['web/dom.js', 'text/javascript; charset=utf-8'],
  '/auth.js': ['web/auth.js', 'text/javascript; charset=utf-8'],
  '/keyboard-ui.js': ['web/keyboard-ui.js', 'text/javascript; charset=utf-8'],
  '/lessons.js': ['web/lessons.js', 'text/javascript; charset=utf-8'],
  '/progress.js': ['web/progress.js', 'text/javascript; charset=utf-8'],
  '/mobile-notice.js': ['web/mobile-notice.js', 'text/javascript; charset=utf-8'],
  '/speed.js': ['web/speed.js', 'text/javascript; charset=utf-8'],
  '/online.js': ['web/online.js', 'text/javascript; charset=utf-8'],
  '/keyboards.js': ['web/keyboards.js', 'text/javascript; charset=utf-8'],
  '/styles/tokens.css': ['web/styles/tokens.css', 'text/css; charset=utf-8'],
  '/styles/base.css': ['web/styles/base.css', 'text/css; charset=utf-8'],
  '/styles/components.css': ['web/styles/components.css', 'text/css; charset=utf-8'],
  '/styles/pages.css': ['web/styles/pages.css', 'text/css; charset=utf-8'],
  '/styles/home.css': ['web/styles/home.css', 'text/css; charset=utf-8'],
  '/styles/lessons.css': ['web/styles/lessons.css', 'text/css; charset=utf-8'],
  '/styles/speed.css': ['web/styles/speed.css', 'text/css; charset=utf-8'],
  '/styles/duel.css': ['web/styles/duel.css', 'text/css; charset=utf-8'],
  '/styles/progress.css': ['web/styles/progress.css', 'text/css; charset=utf-8'],
  '/styles/settings.css': ['web/styles/settings.css', 'text/css; charset=utf-8'],
  '/styles/mobile.css': ['web/styles/mobile.css', 'text/css; charset=utf-8'],
  '/fonts/inter-var.woff2': ['web/fonts/inter-var.woff2', 'font/woff2', true],
  '/fonts/jetbrains-mono-var.woff2': ['web/fonts/jetbrains-mono-var.woff2', 'font/woff2', true],
  '/favicon.svg': ['web/favicon.svg', 'image/svg+xml'],
  '/hands.svg': ['web/hands.svg', 'image/svg+xml']
};

export async function handleVercelWebRequest(request) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path.startsWith('/api/')) {
    const db = await getAdapterDb();
    const response = await handleApi(request, db);
    return applySecurityHeaders(response, url);
  }
  const asset = staticMap[path];
  if (asset && (request.method === 'GET' || request.method === 'HEAD')) {
    const [relPath, contentType, isBinary] = asset;
    const body =
      request.method === 'HEAD'
        ? null
        : isBinary
          ? readFileSync(join(process.cwd(), relPath))
          : readFileSync(join(process.cwd(), relPath), 'utf8');
    const cacheControl = isBinary ? 'public, max-age=31536000, immutable' : 'no-cache';
    const response = new Response(body, {
      status: 200,
      headers: { 'Content-Type': contentType, 'Cache-Control': cacheControl }
    });
    return applySecurityHeaders(response, url);
  }
  return applySecurityHeaders(
    new Response('No encontramos esta página.', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    }),
    url
  );
}
