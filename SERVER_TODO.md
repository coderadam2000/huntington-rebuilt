# Updates waiting for server access

These items from `2026_11_20_prompt.md` need changes on the **Grapevine server** (accounts, goons, leaderboards,
reports, admin). The server code is not in this repository and was not available, so they are not done yet.
Everything that could be done in the games and the launcher is already live.

When we have access: put the Grapevine repository next to this one (`~/Documents/grapevine`), then work through the
list top to bottom. Each item says what the launcher already has, so nothing is built twice.

---

## 1. Leaderboards for the new games (small, do first)

The launcher already sends these scores. It only waits for the server to list the boards (`feedHasBoard` in
`launcher/js/10-hub/050-goons-feed.js`). To do: add the boards to the server's catalog, then check them in the
Leaderboards tab.

| Board | Value | Game |
|---|---|---|
| `mini:chess-elo`, `mini:checkers-elo` | highest rating | Chess and Checkers |
| `mini:chess-wins`, `mini:checkers-wins` | most wins | Chess and Checkers |
| `zoom:wins` | race wins | Zoom |
| `zoom:trophies` | Grand Prix trophies | Zoom |
| `lumi:linear` | best LINEAR Run | Last Light |

Added 2026-11-22 (one board or two for every listed game that had none; all "higher is better"):

| Board | Value | Game |
|---|---|---|
| `wc:wins`, `wc:reign` | worlds won, longest reign (years) | World Conflict |
| `craft:made` | pieces made | Crochet & Knitting Simulator |
| `pancake:best` | best rating | Pancake Simulator |
| `bbb:score`, `bbb:fc` | best scores of every song added up, full combos | Bing Bong BANG! |
| `doom:score`, `doom:kills` | best score of every arena added up, kills | DoomsDay |
| `zvy:endless`, `zvy:kills` | best endless wave, zombies killed | Zombie vs. You |
| `slither:best`, `slither:kills` | longest snake, kills | Slither |
| `bulb:total` | bulbs baked, all time (big numbers) | Edible Light Bulb Clicker |
| `sketch:best` | best height | Sketch |
| `bbclassic:earned`, `bbclassic:best` | money earned in all games, most money held | Bean & Brew Classic |
| `ndr:best` | best score (the game's own World board reads it too) | Neon Dash Rebuilt |
| `mini:battleship-wins`, `mini:sports-wins` | wins | Battleship, Sports Mix |
| `mini:rock-time` | seconds spent with the rock | Rock Simulator |
| `mini:reaction-wins`, `mini:snake-wins`, `mini:typing-wins`, `mini:pong-wins`, `mini:connect4-wins`, `mini:tictactoe-wins` | wins | the lobby minigames |

Added 2026-12-01: **Pulse // Path** (`Pulse Path`, released r86). Unlike the boards above, the launcher half is
**not done yet** either: do both halves together.

| Board | Value | Game |
|---|---|---|
| `pulse:standard`, `pulse:survival`, `pulse:mania` | best score of a 3:00 run in that mode (higher is better) | Pulse // Path |

- Why only 3:00 runs: the game's own best score (`highScores` in its save, `taco.pulsepath.v1`) counts runs of any
  length, up to 30 minutes or endless, so a long run would always beat a fair one. The default timer is 3:00.
- Zen, Auto-Pilot and No Fail never count (the game already leaves them out of its best scores). BPM and the other
  mods count: they already change the score multiplier or the number of notes.
- Game (`Pulse Path/src/js/10-game.js`, `endRun`): also keep `rankedBest: { standard, survival, maniaRush }`, set only
  when `settings.timerSeconds === 180` and the run ended by the timer or by running out of health. Older saves get
  `{}` (migrate, never wipe).
- Launcher: in the `new:*` feed of `050-goons-feed.js`, read `taco.pulsepath.v1` and send the three boards with
  `add(...)` (sent only once the server lists them, like the others); add `pulse: 'Pulse Path'` to `LB_DIRS` in
  `040-profile-shop.js`; plant the save and check the three numbers in `tools/tests/gv-lb.mjs` in the same commit.
- Server: add the three boards to the catalog, then check them in the Leaderboards tab.

The Leaderboards tab shows only the boards of games in the launcher's list (`lbPlayable` in `040-profile-shop.js`);
the boards of games taken off the list stay on the server as they are. Design Anything, the casino and the External
Games have no board (nothing to score, tacos are already the casino's number, and other people's games keep their own saves).

Also: 100 Levels of Spikes already sends a "victor" tag for players who beat all 100 (and all 100 in one life). The
server should keep that tag so victors sort above everyone else at level 100.

## 2. Admin system

- **Admin list.** BobertoDaRoberto, Alexander tomato, BillyBobJonetheTheThirds, Levybowls, Clover; the owner is Adaboy.
  The launcher already colours these names (admins blue, owner yellow) from a list in `launcher/js/10-hub/001-util.js`.
  To do: make the server the source of who is an admin, so it is not only a list in the launcher.
- **See reports and reply to them.** Admins get a reports inbox; a reply reaches the player who reported. (Check what
  exists first: the launcher already shows a note to a player when a report is answered.)
- **Ban players.** The server can already ban an account and all its devices (`launcher/js/10-hub/005-ban.js`). To do:
  let admins ban from the launcher, not only the owner.
- **Paycheck: 25 goons a week** for each admin.
- **Special admin titles** that only admins can wear.

## 3. Weekly goons

If you play on at least 3 of the 7 days in a week, you get 2 goons at the end of the week. The server already counts
play time per day (the Activity chart), so it can check the days and pay out once a week.

## 4. Likes and dislikes on games

A like / dislike on every game, one vote per player per game, with the totals shown on the game cards. The server
stores the votes and the totals.

## 5. More profile pictures

More picture choices in the Profile tab. The pictures themselves live in the server's catalog (with the other shop
items), so new ones are added there.

## 6. Battle Pass

- A new pass every 2 weeks, 10 rewards, costs 10 goons.
- One level every 10 minutes of play (the server already counts play time; the AFK rule still applies).
- Reward order: 1 Title, 2 Frame, 3 Banner, 4 Sidekick, 5 Music, 6 Chat banner, 7 Blocky skin, 8 Blocky avatar,
  9 Picture, 10 15 goons.
- **Season 1: Sports** (fits Sports Mix): Baller title, Baseball frame, Bowling Lane banner, Helmet sidekick, "Batter Up"
  music, Hockey Arena chat banner, USA Colors Blocky skin, Football Player Blocky avatar, Basketball picture, 15 goons.
- Server: passes, purchases, levels, claiming rewards, the catalog items. Launcher: a Battle Pass screen.
  Blocky Shooter: wear the pass skins and avatars.

## 7. Goon Points (one rating for the whole platform)

- An Elo-style rating that games raise on a win and lower on a loss, by how strong the bot or player was.
- One combined number per player, shown in the Leaderboards tab with the ranks Rookie, Contender, Veteran, Elite,
  Master, Grandmaster, Legendary and Unreal (Chess and Checkers already uses these ranks for its own ratings).
- Goons can be spent to boost Goon Points.
- Server: the rating, the checks (a game cannot just send any number), the board, the goon boost. Games: report
  each ranked result (Chess and Checkers, Zoom, Sports Mix, Steel Storm Duel are good first ones).

## 8. Linked Google and Apple calendars (branch `wip/calendar-sync`)

The Calendar tab (r84, `launcher/calendar/`) should show the events of a player's Google or Apple calendar and pick
up new ones by itself. The player pastes the calendar's private link: Google "Secret address in iCal format", or an
iCloud public-calendar link (`webcal://` becomes `https://`). Browsers cannot read those links (CORS), so the server
fetches them for the launcher.

- **The launcher side is done** (branch `wip/calendar-sync`): the "Linked calendars" box in Calendar settings, the .ics
  reader (`launcher/calendar/ics.js`: time zones, repeats, EXDATE, moved and cancelled repeats), read-only display,
  refresh on opening the tab and every 15 minutes, the last good copy kept on the device (`hgcal:links`, not synced).
  Test: `tools/tests/calendar.mjs` (no rig). It already works for links the browser may read; Google and iCloud need:
- **Server, still to do:**
  - Add `'calIcs'` to the `feats` list in the `welcome` message. The launcher sends nothing until it sees it
    (`gv/core.js` `cal.ics`), so the current server never gets an unknown request.
  - Handle `{ type: 'calIcs', url, rid }`: fetch the URL (https only; hosts `calendar.google.com`, `*.icloud.com`,
    `outlook.live.com`, `outlook.office365.com`; at most 3 MB and 10 s; follow at most 3 redirects, same hosts) and reply
    `{ type: 'calIcs', rid, ok: true, text }` or `{ type: 'calIcs', rid, ok: false, err }` (err `not-found` for 404/410).
    The launcher reads the .ics itself, so the server just passes the text on.
  - Cache each URL's answer 10-15 minutes in memory, so a class opening the tab together makes one fetch. No database
    reads or writes (egress). Rate-limit as a `soft` class (a few per minute per account).
  - Add `calIcs` to `LITE_OK` (040-hello) or launcher sessions never get the reply.
  - Then add a rig suite (`tools/tests/gv-calendar.mjs`) that links a calendar through the real server.
- Release order: either side can ship first. A launcher without the server part says "waiting for the Grapevine update";
  a server with it simply gets no calIcs requests until the launcher is out.
- One way only (Google/Apple to Taco). Two-way sync was ruled out: Google needs a verified OAuth app (school admins
  usually block it) and Apple has no web API.
- School Google accounts often have the secret iCal link turned off; personal Gmail and iCloud work.

## 9. Final checks (from the roadmap)

- Everything above works together: Battle Pass, Goon Points, ranks and game progress.
- Menus still fit on small screens with the new tabs and buttons.
- Saves still sync (any new save key needs its prefix in `GAME_KEYS`).
- Database egress stays low (free plan): no reading lists or rows per message or on a timer without caching
  (`bash tools/rig/test.sh gv-egress`).
