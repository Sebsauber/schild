CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  created INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  lang TEXT,
  text TEXT NOT NULL,
  host TEXT,
  url TEXT,
  stats TEXT,
  tech TEXT,
  settings TEXT,
  contact TEXT,
  note TEXT,
  ai INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS reports_created ON reports (created);
