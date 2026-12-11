-- Vault «Телефон», stage 2: what the phone adds, sealed by the phone (src/shared/domain/phone/protocol.ts).
-- An item is `pending` until Vault answers; then `data` is dropped and `state` / `result` (Vault's sealed answer) stay
-- for the phone until INBOX_DONE_TTL_MS has passed. The id is the phone's: the same id twice is one item.
CREATE TABLE IF NOT EXISTS inbox (
  id TEXT PRIMARY KEY,
  received_at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending',
  data TEXT,
  size INTEGER NOT NULL DEFAULT 0,
  result TEXT,
  done_at INTEGER
);

CREATE INDEX IF NOT EXISTS inbox_pending ON inbox (state, received_at);
