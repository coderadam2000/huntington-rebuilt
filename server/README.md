# Our own Grapevine server

This is a new server that speaks the same protocol as the old Grapevine server, which we do not host. The launcher, the Grapevine tab and the games' cloud saves all work against it unchanged. It runs on one small Vultr machine; see `deploy/README.md`.

## Layout
- `index.js`: reads the settings, then starts everything.
- `lib/link.js`: the server half of GVLink. It talks to clients over MQTT relay rooms, one per shard, plus a direct `wss` door.
- `lib/server.js`: sessions, sign-in (challenge, signature, welcome), rate limits, bans.
- `lib/state.js`: everything is kept in memory and written through to Postgres. Lists are never read per message.
- `lib/oldlink.js`: a client of the old server, used for the move.
- `handlers/*.js`: one file per area. They load in file-name order.

| File | Covers |
|---|---|
| 10 | people, friends, profile |
| 30 | saves |
| 40 | tacos and the shop |
| 50 | leaderboards |
| 60 | admin and moderation |
| 70 | parties, stats, songs |
| 77 | casino |
| 80 | chat rooms and DMs |
| 90 | the move |

- `db/NNN-*.sql`: migrations, each applied once.

## The move from the old server
- The Account tab shows a **Move to the new server** button. It appears only when `CFG.next` is set in `gv/core.js`.
- Pressing it does the following:
  1. The new server signs in to the old one as the player. The player's browser signs the old server's challenge, after checking that it really is a sign-in to the old server.
  2. The new server copies the player's saves, tacos, items, friends, profile and chats.
  3. It writes everything on the new server.
  4. It leaves a `hgq:gvMoved` note on the old server. The player's other devices see the note at their next sync and switch by themselves.
- That device then sticks to the new server (`hgv:endpoint` = `next`).
- The Grapevine tab follows a moved player: the launcher swaps the server in the tab's `CONFIG`.
- The first move also copies the shared data, once: the shop catalog and every leaderboard. Players who have not moved yet stay on the boards under their old names.
- Owner: the account named in `GV_OWNER` (set in the startup script) becomes owner when it moves. If none is named, the old server's owner does. Moving first never makes anyone owner.

## Going live
1. The owner sets up the Vultr server (`deploy/README.md`) and sends back the `GV_INFO` line.
2. Put it in `gv/core.js`:
   ```js
   next: { archive: '<archive>', pub: '<pub>', shards: 4 }
   ```
   Then run `bash tools/build-gv.sh` and `node tools/check.js`.
3. Release the launcher (`tools/release.sh ship <N> "..."`).
4. Point the server at the release tag: `grapevine-update r<N>`.
5. Change `REF` in `deploy/vultr-startup.sh` to `main`.

## Tests
- `npm test`: login, casino, and the move end to end with two servers. Each run takes about 2 minutes.
- Launcher suites against this server: `bash tools/rig/test.sh` (from the repo root). `gv-move` covers the button and the moving screen.
