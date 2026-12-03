import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { serveApi } from './api.js';

export function useLocalApi(server) {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of ['0000_kn1ghts_account.sql', '0001_contact_inbox.sql']) {
    sqlite.exec(readFileSync(new URL('../drizzle/' + file, import.meta.url), 'utf8'));
  }
  function statement(sql, values = []) {
    const query = sqlite.prepare(sql);
    return {
      bind: (...params) => statement(sql, params),
      first: async () => query.get(...values) ?? null,
      run: async () => query.run(...values),
      all: async () => ({ results: query.all(...values) }),
    };
  }
  const DB = {
    prepare: statement,
    async batch(queries) {
      sqlite.exec('BEGIN');
      try {
        const results = await Promise.all(queries.map(query => query.run()));
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  server.middlewares.use(async (incoming, outgoing, next) => {
    if (!incoming.url?.startsWith('/api/')) return next();
    const { method, headers } = incoming;
    const request = new Request(new URL(incoming.url, 'http://' + headers.host), {
      method, headers, ...(method === 'POST' ? { body: incoming, duplex: 'half' } : {}),
    });
    try {
      const response = await serveApi(request, { DB });
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) { next(error); }
  });
}
