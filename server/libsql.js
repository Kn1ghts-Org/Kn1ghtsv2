import { createClient } from '@libsql/client/web';
import { migrations } from './migrations.js';

const toObjects = result => result.rows.map(row =>
  Object.fromEntries(result.columns.map((column, index) => [column, row[index]])));

async function migrate(client) {
  await client.execute('CREATE TABLE IF NOT EXISTS kn1ghts_migrations (name TEXT PRIMARY KEY, applied INTEGER NOT NULL)');
  const applied = new Set(toObjects(await client.execute('SELECT name FROM kn1ghts_migrations')).map(row => row.name));
  for (const { name, statements } of migrations) {
    if (applied.has(name)) continue;
    try {
      await client.batch([
        ...statements,
        { sql: 'INSERT INTO kn1ghts_migrations VALUES (?, ?)', args: [name, Date.now()] },
      ], 'write');
    } catch (error) {
      // Another instance may have applied the same migration at the same time.
      const done = await client.execute({ sql: 'SELECT 1 FROM kn1ghts_migrations WHERE name = ?', args: [name] });
      if (!done.rows.length) throw error;
    }
  }
}

// Wraps a libSQL (Turso) database in the small D1-style interface server/api.js uses.
export function libsqlDatabase({ url, authToken }) {
  return wrapClient(createClient({ url, authToken }));
}

export function wrapClient(client) {
  let ready;
  const prepared = () => (ready ??= migrate(client).catch(error => { ready = undefined; throw error; }));

  function statement(sql, args = []) {
    const execute = async () => { await prepared(); return client.execute({ sql, args }); };
    return {
      sql, args,
      bind: (...values) => statement(sql, values.map(value => value ?? null)),
      first: async () => toObjects(await execute())[0] ?? null,
      run: execute,
      all: async () => ({ results: toObjects(await execute()) }),
    };
  }
  return {
    prepare: statement,
    async batch(queries) {
      await prepared();
      return client.batch(queries.map(({ sql, args }) => ({ sql, args })), 'write');
    },
  };
}
