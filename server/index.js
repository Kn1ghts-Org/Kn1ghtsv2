import files from 'virtual:kn1ghts-static';
import { serveApi } from './api.js';

const types = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', txt: 'text/plain; charset=utf-8',
  webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', woff: 'font/woff',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await serveApi(request, { ...env, clientAddress: incoming => incoming.headers.get('CF-Connecting-IP') }); }
      catch (error) {
        console.error('KN1GHTS API', url.pathname, error.message);
        return Response.json({ error: 'The site could not complete the request. Try again.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
      }
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
    const path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    if (!Object.hasOwn(files, path)) {
      if (!path.endsWith('/') && Object.hasOwn(files, path + '/index.html')) {
        url.pathname += '/';
        return Response.redirect(url, 308);
      }
      return new Response('Page not found', { status: 404 });
    }
    const type = path.split('.').at(-1);
    return new Response(request.method === 'HEAD' ? null : Uint8Array.from(atob(files[path]), char => char.charCodeAt(0)), {
      headers: {
        'Content-Type': types[type] ?? 'application/octet-stream',
        'Cache-Control': type === 'html' ? 'no-cache' : 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  },
};
