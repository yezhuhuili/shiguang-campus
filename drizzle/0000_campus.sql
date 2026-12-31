CREATE TABLE users (
 id TEXT PRIMARY KEY, scope TEXT NOT NULL, student_id TEXT NOT NULL, name TEXT NOT NULL,
 salt TEXT NOT NULL, verifier TEXT NOT NULL, UNIQUE(scope, student_id)
);
--> statement-breakpoint
CREATE TABLE sessions (
 token_hash TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX session_expiry ON sessions(expires);
--> statement-breakpoint
CREATE TABLE checkins (
 uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL,
 PRIMARY KEY(uid, day)
);
--> statement-breakpoint
CREATE TABLE scores (
 uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, pairs INTEGER NOT NULL,
 moves INTEGER NOT NULL, seconds INTEGER NOT NULL, PRIMARY KEY(uid, pairs)
);
--> statement-breakpoint
CREATE TABLE photos (
 id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL, created INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX photos_by_user ON photos(uid, created);
