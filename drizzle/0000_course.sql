CREATE TABLE progress (
 device TEXT PRIMARY KEY,
 seq INTEGER NOT NULL,
 summary TEXT NOT NULL,
 updated INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE lessons (
 id TEXT PRIMARY KEY,
 revision INTEGER NOT NULL UNIQUE,
 payload TEXT NOT NULL,
 created INTEGER NOT NULL
);
