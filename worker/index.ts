import handler from 'vinext/server/fetch-handler';
import { runWithConnectorBinding } from '../lib/connector-context';
import { handleApi } from '../cloud/api.mjs';
import html from '../web/index.html?raw';
import js from '../web/app.js?raw';
import speed from '../web/speed.js?raw';
import keyboard from '../web/keyboards.js?raw';
import css from '../web/style.css?raw';
import favicon from '../web/favicon.svg?raw';
import handsSvg from '../web/hands.svg?raw';
import online from '../web/online.js?raw';

const assets: Record<string, [string, string]> = {
  '/': [html, 'text/html; charset=utf-8'],
  '/app.js': [js, 'text/javascript; charset=utf-8'],
  '/speed.js': [speed, 'text/javascript; charset=utf-8'],
  '/online.js': [online, 'text/javascript; charset=utf-8'],
  '/keyboards.js': [keyboard, 'text/javascript; charset=utf-8'],
  '/style.css': [css, 'text/css; charset=utf-8'],
  '/favicon.svg': [favicon, 'image/svg+xml'],
  '/hands.svg': [handsSvg, 'image/svg+xml']
};

const security = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};

export default {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/')) {
      const response = await handleApi(request, env.DB);
      for (const [k, v] of Object.entries(security)) response.headers.set(k, v);
      if (new URL(request.url).protocol === 'https:') {
        response.headers.set('Strict-Transport-Security', 'max-age=31536000');
      }
      return response;
    }
    const asset = assets[path];
    if (asset && (request.method === 'GET' || request.method === 'HEAD')) {
      return new Response(request.method === 'HEAD' ? null : asset[0], {
        headers: { ...security, 'Content-Type': asset[1], 'Cache-Control': 'no-cache' }
      });
    }
    if (path.startsWith('/signin-with-chatgpt') || path.startsWith('/signout-with-chatgpt')) {
      return runWithConnectorBinding(undefined, () => handler.fetch(request, env, ctx));
    }
    return new Response('No encontramos esta página.', { status: 404, headers: security });
  }
};
