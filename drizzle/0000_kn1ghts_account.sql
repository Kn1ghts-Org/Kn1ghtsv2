CREATE TABLE accounts (
  id TEXT PRIMARY KEY, handle TEXT NOT NULL UNIQUE, credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL, counter INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE pending_webauthn (
  token TEXT PRIMARY KEY, challenge TEXT NOT NULL, account_id TEXT NOT NULL,
  handle TEXT NOT NULL, purpose TEXT NOT NULL, expiry INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX pending_expiry ON pending_webauthn (expiry);
--> statement-breakpoint
CREATE TABLE sessions (
  token TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expiry INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX sessions_expiry ON sessions (expiry);
--> statement-breakpoint
CREATE TABLE events (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, starts INTEGER NOT NULL, venue TEXT NOT NULL,
  description TEXT NOT NULL, link TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE challenges (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, evidence TEXT NOT NULL,
  flag TEXT NOT NULL, published INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE solves (
  account_id TEXT NOT NULL REFERENCES accounts(id), challenge_id TEXT NOT NULL, solved INTEGER NOT NULL,
  PRIMARY KEY (account_id, challenge_id)
);
