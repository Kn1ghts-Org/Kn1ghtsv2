import { serveApi, servePublicApi } from '../server/api.js';
import { libsqlDatabase } from '../server/libsql.js';

let database;

// vercel.json rewrites /api/<endpoint>/ to /api/index/?endpoint=<endpoint>.
function original(request) {
  const url = new URL(request.url);
  const endpoint = url.pathname.replace(/\/+$/, '') === '/api/index'
    ? (url.searchParams.get('endpoint') ?? '').replace(/\/+$/, '')
    : url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  const target = new URL('/api/' + endpoint, url.origin);
  const hasBody = !['GET', 'HEAD'].includes(request.method);
  return new Request(target, {
    method: request.method,
    headers: request.headers,
    ...(hasBody ? { body: request.body, duplex: 'half' } : {}),
  });
}

export default {
  async fetch(request) {
    const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken, KN1GHTS_EDITOR_HANDLES } = process.env;
    if (!url) return servePublicApi(request);
    database ??= libsqlDatabase({ url, authToken });
    try {
      return await serveApi(original(request), {
        DB: database,
        KN1GHTS_EDITOR_HANDLES,
        // Vercel sets x-real-ip itself, so visitors cannot spoof it.
        clientAddress: incoming => incoming.headers.get('x-real-ip'),
      });
    } catch (error) {
      console.error('KN1GHTS API', error);
      return Response.json({ error: 'The site could not complete the request. Try again.' }, {
        status: 500, headers: { 'Cache-Control': 'no-store' },
      });
    }
  },
};
