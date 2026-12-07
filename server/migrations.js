import { readFileSync } from 'node:fs';

// Drizzle SQL files, applied in order. Add new files to the end of this list.
const files = ['0000_kn1ghts_account.sql', '0001_contact_inbox.sql'];

export const migrations = files.map(name => ({
  name,
  statements: readFileSync(new URL('../drizzle/' + name, import.meta.url), 'utf8')
    .split('--> statement-breakpoint')
    .map(statement => statement.trim())
    .filter(Boolean),
}));
