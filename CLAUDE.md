# Taco Games

Single-file browser games (each `<Game>/index.html`, inline JS/CSS) played on school Chromebooks through the
Launcher (`loader.html` pasted into jsfiddle/jsbin, which loads the hub `index.html` from `coderadam2000/huntington-rebuilt@main` through jsDelivr).

## Usage limits are tight: work efficiently
- Never read a whole game file (they are 5k-20k lines). Grep with line numbers, then Read only the ranges you need.
- Make targeted edits. Do not rewrite or re-read large sections you already know.
- Verify in the browser through the game's debug hook (`window.__<slug>`) with `page.evaluate` assertions.
  Screenshots only for new UI layout, at most 2 per task.
- Keep tool output small: pipe logs through `tail`/`grep`, never print whole files or big JSON.
- Subagents: use `model: "sonnet"` and `effort: "medium"` unless a task truly needs more; at most 2 at a time;
  ask for short reports. One game at a time. Use the `game-finish` workflow (`.claude/workflows/game-finish.js`).
- Keep replies to the owner short and plain.

## Hard rules
- Never edit the `<!--HG-->...<!--/HG-->` licence block in any game; `tools/build-release.py` owns it.
- Never commit the licence secret (it lives only in `$HG_TOOLS/hg_secret.txt`, outside the repo, and rotates every release).
- Never commit unfinished game work to `main`: `main` is live (GitHub Pages) and releases are tagged from it.
  Back up work in progress to the `wip/content-wave` branch with a temporary index.
- Keep existing saves working: migrate, never wipe.

## Tools
- EVERY game is built from many files in `<game>/src/` (+ `data/`): edit those, never its `index.html`, then
  `node tools/build-game.js "<game dir>" --check` and commit the sources and the rebuilt `index.html` together.
  Sovereign, Blocky Shooter V2 and Last Light join `src/js/*.js` into one module (`<!--@js-->`); the older games were split
  by `tools/split-game.py` and paste their pieces back in verbatim (`<!--@inline js/10-game/-->`), plain scripts and all.
- The launcher hub too: edit `launcher/` (shell.html, css/, js/10-hub/ pieces), then `node tools/build-game.js . --src launcher --check`.
- The Grapevine server is our own, in `server/` here (there is no separate grapevine checkout; nothing lives in
  `~/Documents/grapevine`). `server/README.md` has the layout: `lib/` (link, sign-in, state), `handlers/NN-*.js` (one file
  per area, loaded in name order, `srv.on(type, fn, { rate })`), `data/catalog.js` (shop items and boards; `extra` items and
  every board reach the live server even though its catalog was imported from the old one), `data/pass.js` (Battle Pass
  seasons), `db/NNN-*.sql` (migrations). Something new the launcher may ask for goes in the welcome `feats`
  (`srv.cfg.feats.push(...)`), and `gv/core.js` asks only when it sees it (`has(...)`).
  Server tests: `node server/test/perks-mem.js` (no database, seconds); `cd server && npm test` needs Postgres on :55432.
  It runs on a Vultr machine (`server/deploy/README.md`): after a release the owner runs `grapevine-update r<N>` there.
  The Grapevine tab (`gv/app.html`) is an old copy of the upstream client; `tools/sync-grapevine.sh` needs that checkout,
  which we do not have, so leave `gv/app.html` and `gv/app-redesign.css` alone.
  `gv/account.js` is built from `gv/core.js`, `ach.js`, `ui.js`: `bash tools/build-gv.sh`.
- Minigames share one lobby: edit `Minigames/_shared/mg.js|mg.css`, then `bash Minigames/build.sh`.

## Checking and testing (use these, do not reinvent them)
- `node tools/check.js` (2 s): every built file matches its sources, every launcher game is in the release list and has
  its picture. `--fix` rebuilds what is out of step. The pre-commit hook (`.githooks`) runs it for the games in the commit.
- `bash tools/verify.sh` (2 min, no rig): check + `tools/tests/smoke.mjs` (every game opens, no script error) +
  `tools/tests/load.mjs` (the CDN download path with slow/dead mirrors). `--full` adds every rig suite.
- The rig (Postgres, a Grapevine server, this repo on :8090) is scripted in `tools/rig/`. With no upstream checkout it
  runs our `server/` (`RIG_TACO`, `tools/rig/taco.sh`). Its scripts expect a Linux container (`pg_lsclusters`); on the Mac
  there is no Postgres, so use `server/test/perks-mem.js` and the smoke test there:
  `setup.sh` once per container (the session-start hook runs it), `up.sh` after a restart, `reset.sh` before each launcher
  suite, `test.sh [suite...]` runs suites with one summary line each, `gv-suite.sh test/e2e-eco.mjs` runs one of Grapevine's.
  (`gv-battery.sh` and `gv-suite.sh` run the upstream Grapevine's own suites and need its checkout: not available.)
- Launcher suites are `tools/tests/gv*.mjs` (copy the first 61 lines of `gv-saves.mjs` for the rig helpers).
  New launcher feature = a new or extended suite; a leaderboard change must keep `gv-lb.mjs` passing (it plants each
  game's save and checks the number on each board).
- Playwright: `NODE_PATH=/opt/node22/lib/node_modules` (on the Mac: `/tmp/hg-tools/node_modules`), launch Chromium with
  `--use-gl=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. No internet: route three@0.160.0
  to `/tmp/hg-tools/cdn/package/`, Tailwind to `/tmp/hg-tools/node_modules/tailwindcss-cdn/tailwindcss.js`.
- Serve locally with `python3 -m http.server <port>`; `localhost` skips the licence gate.

## Releasing
- `tools/release.sh ship <N> "<message>"` does the whole release from the work branch (clean tree, check.js, licence
  build in a worktree, gate tests, secret-not-in-diff, smoke test on the release build, push to main, fast-forward the
  branch, wait for tag rN). Set `HG_TRAILER` to the commit trailer lines. If `server/` changed in a way
  the launcher needs, ship it in the same release and have the owner run `grapevine-update r<N>` on the server.
- Every release re-keys the licence inside every game, so a game copy from release N only runs under hub N.
- Works on a Mac too: run `bash tools/setup-tools.sh` once (installs Playwright into `/tmp/hg-tools`), and
  `HG_DRY=1 tools/release.sh ship <N> "..."` rehearses the whole release (licence build, gate and smoke tests) without pushing.

## Things that have bitten before
- A new reply type from the server needs a `case` in `gv/core.js` (`onFrame`), then `bash tools/build-gv.sh`.
- A new save key needs a prefix in `GAME_KEYS` (gv/core.js) or it does not sync; settings-like keys use `hgq:`.
- The launcher wraps `playNow`/`closePlayer`/`render` in later pieces: call them by name, never keep a reference.
- Leaderboard feeds (launcher `050-goons-feed.js`) read each game's save: when a game's save format changes, update the
  feed and `gv-lb.mjs` in the same commit.
- Brown E Clicker's Tailwind CSS is built ahead of time (`Brown E Clicker/tools/tailwind.sh`); a new Tailwind class
  there needs that script run (check.js notices). No game may load `cdn.tailwindcss.com` any more.
- Database egress is billed (free plan: 5 GB a month, ~7 MB an hour). Never read a list or a row per message, per sync, per
  connect or on a timer without caching it; check with `bash tools/rig/test.sh gv-egress`.
- Rate limits: launcher traffic classes are `soft` (refused, never punished). Pace bursts on the client (`paced`, `rpc`).

Current state and next steps: `SERVER_TODO.md` (there is no `.claude/HANDOFF.md` any more).
