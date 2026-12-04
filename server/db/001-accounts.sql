-- Accounts. user_id = sha256(recovery key) on every Grapevine server, so the same person has the same id here and on
-- the server they move from. pub = their ed25519 key (derived from the recovery key), checked at every sign-in.
CREATE TABLE IF NOT EXISTS grapevine.accounts (
  user_id      text PRIMARY KEY,
  pub          text NOT NULL,
  name         text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen    timestamptz NOT NULL DEFAULT now(),
  dev          text NOT NULL DEFAULT '',
  perms        text[] NOT NULL DEFAULT '{}',
  banned_until timestamptz,
  ban_text     text,
  muted_until  timestamptz,
  profile      jsonb NOT NULL DEFAULT '{}',
  moved_at     timestamptz,             -- when this account was copied from the old server
  moved_from   text                     -- the old server's archive id
);
CREATE UNIQUE INDEX IF NOT EXISTS accounts_name_lower ON grapevine.accounts (lower(name));

-- Every save the launcher syncs (GAME_KEYS in gv/core.js), plus server-held rows under pseudo-users such as '~eco'.
CREATE TABLE IF NOT EXISTS grapevine.user_saves (
  user_id text NOT NULL,
  k       text NOT NULL,
  v       text NOT NULL,
  at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, k)
);

-- Server-wide settings (catalog, boards, flags), one JSON value per key.
CREATE TABLE IF NOT EXISTS grapevine.settings (
  k  text PRIMARY KEY,
  v  jsonb NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
