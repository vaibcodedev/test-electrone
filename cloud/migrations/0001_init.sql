-- Vault «Телефон»: storage of the encrypted snapshot (src/shared/domain/phone/protocol.ts).
-- meta: writer (install id), reader (SHA-256 of the read token), current / previous (snapshot ids).
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- A snapshot is pending until commit (committed_at IS NULL); readers see committed ones only.
CREATE TABLE IF NOT EXISTS snapshots (
  id TEXT PRIMARY KEY,
  chunks INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  committed_at INTEGER,
  size INTEGER NOT NULL DEFAULT 0
);

-- Ciphertext as base64url text, at most ~1.4 MB per row (D1 allows 2 MB).
CREATE TABLE IF NOT EXISTS chunks (
  snapshot_id TEXT NOT NULL,
  idx INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (snapshot_id, idx)
);
