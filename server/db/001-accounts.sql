-- Accounts. user_id = sha256(recovery key) on every Grapevine server, so the same person has the same id here and on
-- the server they move from. pub = their ed25519 key (derived from the recovery key), checked at every sign-in.
CREATE TABLE IF NOT EXISTS grapevine.accounts (
  user_id      text PRIMARY KEY,
  pub          text NOT NULL,
  name         text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen    timestamptz NOT NULL DEFAULT now(),
  dev          text NOT NULL DEFAULT '',
  devs         text[] NOT NULL DEFAULT '{}',   -- every device id seen (device bans)
  owner        boolean NOT NULL DEFAULT false,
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
-- h = sha256 of v (so the save list never reads values), bytes = length, at = ms epoch of the save.
CREATE TABLE IF NOT EXISTS grapevine.user_saves (
  user_id text NOT NULL,
  k       text NOT NULL,
  v       text NOT NULL,
  h       text NOT NULL DEFAULT '',
  bytes   integer NOT NULL DEFAULT 0,
  sc      double precision,            -- progress score (gv/core.js saveScore), null = not comparable
  at      bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, k)
);

-- Server-wide settings (catalog, boards, flags), one JSON value per key.
CREATE TABLE IF NOT EXISTS grapevine.settings (
  k  text PRIMARY KEY,
  v  jsonb NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);

-- Everything else the server keeps is a small JSON document, loaded into memory at start and written through:
-- kind = 'conv', 'friends', 'report', 'song', 'invite', 'block', 'flag', ... (school-sized: thousands, not millions).
CREATE TABLE IF NOT EXISTS grapevine.docs (
  kind text NOT NULL,
  id   text NOT NULL,
  v    jsonb NOT NULL,
  at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, id)
);

-- Leaderboards: the best value each player holds on each board.
CREATE TABLE IF NOT EXISTS grapevine.lb (
  board   text NOT NULL,
  user_id text NOT NULL,
  s       double precision NOT NULL,
  d       jsonb,
  at      bigint NOT NULL,
  PRIMARY KEY (board, user_id)
);

-- Chat history (Grapevine tab). seq is per conversation.
CREATE TABLE IF NOT EXISTS grapevine.messages (
  conv_id   text NOT NULL,
  seq       integer NOT NULL,
  msg_id    text NOT NULL,
  user_id   text NOT NULL,
  name      text NOT NULL,
  text      text NOT NULL,
  kind      text NOT NULL DEFAULT 'text',
  reply_to  text,
  ts        bigint NOT NULL,
  edited    boolean NOT NULL DEFAULT false,
  deleted   boolean NOT NULL DEFAULT false,
  reactions jsonb,
  PRIMARY KEY (conv_id, seq)
);
CREATE UNIQUE INDEX IF NOT EXISTS messages_msg_id ON grapevine.messages (msg_id);
