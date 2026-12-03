CREATE TABLE contact_messages (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, topic TEXT NOT NULL,
  message TEXT NOT NULL, sent INTEGER NOT NULL, author TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX contact_messages_sent ON contact_messages (sent);
--> statement-breakpoint
CREATE INDEX contact_messages_author_sent ON contact_messages (author, sent);
