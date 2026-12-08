'use strict';
// Tacos (still "goons" on the wire), the shop, what people wear. A wallet is JSON in user_saves (user_id '~eco',
// k = userId), as the rig's tests expect; read once per server run, then kept in memory and written through.
const CAT0 = require('../data/catalog');

// every power an admin can have; the owner ticks them one by one (Admins list). A power nobody ticked is off.
const ALL_PERMS = {
  reports: 'Reports: read and answer them', moderate: 'Warn, mute, slow mode, delete messages', effects: 'Fun effects (clown, uwu, rename, bonk, shame...)',
  ban: 'Ban for a while (up to their limit)', permaban: 'Ban forever and device bans', announce: 'Post announcements (#announcements, #effects)',
  inspect: 'Chat console: stats, users, search, who is who', peek: 'Read any chat room or DM', firehose: 'Watch every message live (DMs too)',
  rooms: 'Freeze and rename any room', roomboss: 'Owner powers in every chat room (private ones too)', wipe: 'Wipe every message in a room',
  invites: 'Make and remove invite codes', titles: 'Give and take items and titles', goons: 'Give or take tacos (up to their limit)', chips: 'Give or take casino chips',
  accounts: 'Look up an account', progress: 'Read and change game saves', leaderboards: 'Freeze and clear leaderboard places', shop: 'Shop',
  info: 'Info tab (who is online and every number)', dbuse: 'Database use', admins: 'Change other admins (never past their own powers)' };
// what each power lets an admin do, exactly: shown when the owner hovers over it in the Admins list
const PERM_HELP = {
  reports: 'Opens the Reports inbox: reads every report players send (about a player, a message, a bug), with the reported message text, and closes, reopens or adds notes to them. Acting on a report (warn, mute, ban) still needs those powers too. They also get a ping when a new report comes in.',
  moderate: 'Warns someone (they see the reason, and warnings add up on their record), mutes them so they cannot chat for a while, puts them on slow mode (one message every few seconds), clears their warnings, and lifts mutes and slow mode. In chat rooms (#main included) it deletes any message, and silences, kicks or bans people from a room, outranking every room role (not the room\'s owner). Mutes are capped by their "Longest mute or ban" limit.',
  effects: 'The fun tools: Clown, UwU, ALL CAPS, Backwards, Mime, Pirate (their chat messages get changed for a while), Rename (a different name shows for a while), Bonk and Shame (a big animation on their screen). Each one is posted in #effects. Never works on the people in this admin\'s "No effects on" blacklist. Can lift effects, but not mutes.',
  ban: 'Bans an account for a set time (it cannot sign in until then, on any device) and unbans people. Never forever: that is "Ban forever". Capped by their "Longest mute or ban" limit.',
  permaban: 'Bans an account for good, and device bans: every Chromebook or computer that account used is blocked too, so new accounts made on it are stopped. Also allows timed bans and unbanning. The strongest moderation power.',
  announce: 'Posts as the Server in #announcements (everyone sees it, nobody else can post there) and in #effects, and posts in those two rooms from the chat app.',
  inspect: 'The chat app\'s admin console: server numbers (accounts, messages, online), the hourly chart, the list of every room and every account, searching all messages, and "whois" (when an account was made, how many messages it sent, if it is banned or an admin).',
  peek: 'Reads the recent history of any conversation without joining it: private rooms, group chats and direct messages between other players included. The players are not told.',
  firehose: 'Turns on a live feed of every message sent anywhere on Grapevine, as it is sent: private rooms, group chats and direct messages included. The players are not told. The most private power: think before giving it.',
  rooms: 'Freezes any chat room (nobody can post until it is unfrozen) and renames any room, from the chat console.',
  roomboss: 'Acts as the owner of every chat room: joins private rooms without an invite, deletes rooms, changes their settings, roles and permissions, kicks and bans people from rooms, and always outranks everyone in them.',
  wipe: 'Deletes every message ever sent in one chat room, for good, for everyone. It cannot be undone.',
  invites: 'Makes invite codes (with a number of uses and a note) and deletes them, and sees the list of codes.',
  titles: 'Gives any shop item or title to an account, or takes it away (it is unequipped too), and makes custom titles (any text, 2 to 24 characters) for someone. Free: no tacos are spent.',
  goons: 'Gives tacos to an account, or takes them away (a negative number), up to 1,000,000 at a time. Capped by their "Most tacos a day" limit, counting tacos given and taken.',
  chips: 'Gives casino chips to an account, or takes them away. No daily limit.',
  accounts: 'Looks up any account: when it was made and last seen, tacos, chips, items, achievements, the last taco changes, which game saves it has (and how big), its leaderboard places and its save backups.',
  progress: 'Reads any account\'s game saves and changes them (the progress editor: levels, numbers, unlocks; one button finishes all of Last Light), and puts back an older backup of a save ("Look up an account" can put back backups too). A change goes into their account and onto their devices.',
  leaderboards: 'Freezes an account\'s places on a game\'s leaderboards (their scores stop counting), lets them count again, or removes their places.',
  shop: 'Reserved for the shop tools: nothing uses it right now.',
  info: 'The Info tab: everyone online and what each is doing (game, party code, tab, chat room, idle), their account, tacos and moderation record, each window\'s device, browser, screen and network, and the server\'s numbers. IP addresses are shown to the owner only.',
  dbuse: 'The Server page\'s database use: how many MB an hour the server reads from the database, and which reads cost the most.',
  admins: 'Opens the Admins list and changes other admins: makes someone an admin, ticks powers on or off, and removes admins. Never themselves, never someone else with this power, never a power they do not have, and never the limits or blacklists (those are the owner\'s only). Also "promote" in the chat console.',
};
const REFUND = { 'color:rainbow': 20, 'perk:customtitle': 30 };   // retired items: paid back when a wallet loads
const SLOTS = ['pfp', 'frame', 'pet', 'bubble', 'banner', 'title', 'skin', 'avatar', 'music'];
const RARW = { common: 50, uncommon: 28, rare: 14, epic: 6, legendary: 2 };

// a day in New York (the school's day), as YYYY-MM-DD
const dayOf = (t) => new Date(t || Date.now()).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const prevDay = (d) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
// the week a day is in, named by its Monday (YYYY-MM-DD)
const weekOf = (d) => { const t = new Date((d || dayOf()) + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); };

module.exports = function (srv) {
  const st = srv.st;
  srv.ALL_PERMS = ALL_PERMS; srv.PERM_HELP = PERM_HELP; srv.dayOf = dayOf; srv.prevDay = prevDay; srv.weekOf = weekOf;
  srv.playHooks = [];   // f(uid, wallet, game, day): one active minute of play (the AFK rule already applied)
  // ---- catalog (settings 'catalog' once imported, else the seed) ----
  let cat = null, byId = new Map();
  // An imported catalog (the old server's) replaces the seed, but boards it lacks and the items every server must have
  // (CAT0.extra: admin titles, newer pictures) are added to it, so they reach the live server too.
  function setCatalog(c) {
    const items = (c.items || []).slice(), have = new Set(items.map((i) => i.id));
    for (const it of CAT0.extra) if (!have.has(it.id)) items.push(it);
    cat = { items, boards: Object.assign({}, CAT0.boards, c.boards || {}), prices: Object.assign({}, CAT0.prices, c.prices || {}) };
    byId = new Map(cat.items.map((i) => [i.id, i]));
    srv.catalog = cat;
  }
  srv.setCatalog = setCatalog;
  srv.item = (id) => byId.get(id) || null;
  srv.hook('start', async () => {
    const r = await srv.db.one("SELECT v FROM grapevine.settings WHERE k = 'catalog'");
    setCatalog(r ? r.v : CAT0);
  });

  // ---- wallets ----
  const wallets = new Map();
  const blank = () => ({ v: 1, goons: 0, owned: {}, equip: {}, earned: {}, ach: {}, log: [], ctitles: {}, buys: {}, streak: 0, lastDay: '', playSec: 0, chips: 0, paid: {}, gifts: {} });
  async function wallet(uid) {
    let w = wallets.get(uid);
    if (w) return w;
    const r = await st.read('eco', "SELECT v FROM grapevine.user_saves WHERE user_id = '~eco' AND k = $1", [uid]);
    let changed = false;
    if (r[0]) { try { w = Object.assign(blank(), JSON.parse(r[0].v)); } catch (e) { w = blank(); } }
    else { w = blank(); w.owned['pfp:free-smile'] = 1; changed = true; }
    if (wallets.has(uid)) return wallets.get(uid);
    wallets.set(uid, w);
    // retired items come back as tacos
    let back = 0;
    for (const id of Object.keys(w.owned)) {
      if (/^color:/.test(id) || id === 'perk:customtitle') { back += REFUND[id] || 2; delete w.owned[id]; changed = true; }
    }
    if (w.equip.color) { delete w.equip.color; changed = true; }
    if (w.owned['perk:customtitle'] === undefined && w.equip.title && /^title:c-/.test(w.equip.title) && !w.earned[w.equip.title]) { delete w.equip.title; changed = true; }
    if (back) {
      for (const k of Object.keys(w.ctitles)) { if (!w.earned[k] || /^title:c-own/.test(k)) { if (w.equip.title === k) delete w.equip.title; delete w.ctitles[k]; delete w.earned[k]; } }
      give(w, back, 'Refund for retired shop items');
    }
    if (changed) saveWallet(uid);
    return w;
  }
  srv.wallet = wallet;
  srv.walletLoaded = (uid) => wallets.get(uid) || null;   // no database read: the admins' Info tab
  function saveWallet(uid) {
    const w = wallets.get(uid); if (!w) return;
    const v = JSON.stringify(w);
    st.wq = st.wq.then(() => srv.db.tx(async (t) => {
      await t.q("DELETE FROM grapevine.user_saves WHERE user_id = '~eco' AND k = $1", [uid]);
      await t.q("INSERT INTO grapevine.user_saves (user_id, k, v, h, bytes, at) VALUES ('~eco', $1, $2, '', $3, $4)", [uid, v, v.length, Date.now()]);
    })).catch((e) => srv.log('[wallet write]', e.message));
  }
  srv.saveWallet = saveWallet;
  function give(w, n, why) {
    w.goons = Math.max(0, (w.goons || 0) + n);
    w.log.push({ n, why, at: Date.now() }); if (w.log.length > 40) w.log.splice(0, w.log.length - 40);
  }
  const isDev = (uid) => { const a = st.acct(uid); return !!(a && (a.owner || srv.cfg.admins.includes(uid))); };
  srv.isDev = isDev;
  function view(uid, w) {
    const a = st.acct(uid), p = srv.profileOf(uid), dev = isDev(uid);
    const perms = a && a.owner ? Object.keys(ALL_PERMS) : ((a && a.perms) || []);
    const earned = Object.keys(w.earned);
    if (srv.isAdmin(uid)) for (const it of cat.items) if (it.adm) earned.push(it.id);     // admin titles: worn by admins only
    return { goons: dev ? -1 : w.goons, owned: Object.keys(w.owned), earned, equip: w.equip, ctitles: w.ctitles,
      log: w.log.slice(-20), dev, owner: !!(a && a.owner), perms, checkedIn: w.lastDay === dayOf(), streak: w.streak, playSec: w.playSec,
      achIds: Object.keys(w.ach), nick: p.nick || '', chips: w.chips || 0 };
  }
  srv.ecoFrame = async (uid, extra) => { const w = await wallet(uid); return Object.assign({ type: 'eco', eco: view(uid, w) }, extra || {}); };
  async function pushEco(uid, extra) { if (srv.isOnline(uid)) srv.toUser(uid, await srv.ecoFrame(uid, extra)); }
  srv.pushEco = pushEco;
  // the one way other parts pay tacos (multiplayer bonus, playtime, casino...)
  srv.ecoGive = async (uid, n, why, push) => {
    const w = await wallet(uid); give(w, n, why); saveWallet(uid);
    if (push !== false) await pushEco(uid, n > 0 ? { gained: { n, why } } : {});
    return w;
  };
  const ecoErr = (ctx, code, text) => ctx.send({ type: 'error', code, text });
  const owns = (uid, w, it) => it.adm ? srv.isAdmin(uid) : isDev(uid) ? !it.ra || !!w.earned[it.id] : !!(w.owned[it.id] || w.earned[it.id] || it.free);
  srv.owns = owns;

  srv.on('eco', async (ctx, m) => {
    const f = await srv.ecoFrame(ctx.uid, m.cat ? { cat } : {});
    if (m.cat) f.buys = (await wallet(ctx.uid)).buys;
    ctx.send(f);
  }, { rate: 'soft' });

  srv.on('ecoBuy', async (ctx, m) => {
    const it = srv.item(String(m.id || '')), w = await wallet(ctx.uid);
    if (!it) return ecoErr(ctx, 'not-for-sale', 'That is not in the shop.');
    if (it.ra) return ecoErr(ctx, 'not-for-sale', 'That title must be earned in play.');
    if (it.adm) return ecoErr(ctx, 'not-for-sale', 'Only admins can wear that.');
    if (!(it.p > 0)) return ecoErr(ctx, 'not-for-sale', 'That is not for sale.');
    if (owns(ctx.uid, w, it)) return ecoErr(ctx, 'owned', 'You already have that.');
    if (!isDev(ctx.uid)) {
      if (w.goons < it.p) return ecoErr(ctx, 'goons', `You have ${w.goons} goons. That costs ${it.p}.`);
      give(w, -it.p, 'Bought ' + it.n);
    }
    w.owned[it.id] = 1; w.buys[it.id] = (w.buys[it.id] || 0) + 1;
    const all = st.get('stat', 'buys') || {}; all[it.id] = (all[it.id] || 0) + 1; st.put('stat', 'buys', all);
    saveWallet(ctx.uid);
    ctx.send(await srv.ecoFrame(ctx.uid, { bought: it.id, buys: { [it.id]: all[it.id] } }));
  });

  srv.on('ecoEquip', async (ctx, m) => {
    const slot = String(m.slot || ''), w = await wallet(ctx.uid);
    if (!SLOTS.includes(slot)) return ecoErr(ctx, 'not-owned', 'You do not have that.');
    if (m.id == null || m.id === '') { delete w.equip[slot]; if (slot === 'pfp') delete w.equip.pfpImg; }
    else {
      const id = String(m.id), it = srv.item(id);
      const custom = slot === 'title' && w.ctitles[id] && w.earned[id];
      if (!custom && (!it || it.k !== slot || !owns(ctx.uid, w, it))) return ecoErr(ctx, 'not-owned', 'You do not have that.');
      w.equip[slot] = id;
      if (slot === 'pfp') {
        if (typeof m.img === 'string' && isDev(ctx.uid) && /^data:image\/(webp|jpeg|png);base64,/.test(m.img) && m.img.length <= 29000) w.equip.pfpImg = m.img;
        else delete w.equip.pfpImg;
      }
    }
    saveWallet(ctx.uid); cosDirty(ctx.uid);
    ctx.send(await srv.ecoFrame(ctx.uid));
  });

  srv.on('ecoClaim', async (ctx, m) => {
    const w = await wallet(ctx.uid), kind = String(m.kind || '');
    let n = 0, why = '';
    if (kind === 'daily') {
      const d = dayOf();
      if (w.lastDay === d) return ctx.send(await srv.ecoFrame(ctx.uid));
      w.streak = w.lastDay === prevDay(d) ? (w.streak || 0) + 1 : 1; w.lastDay = d;
      n = w.streak % 7 === 0 ? 3 : 1; why = w.streak % 7 === 0 ? `Daily check-in: ${w.streak} days in a row` : 'Daily check-in';
    } else if (kind === 'ach') {
      const id = String(m.id || '').slice(0, 80);
      if (!id || w.ach[id]) return;
      if (Object.keys(w.ach).length >= 2000) return;
      w.ach[id] = Date.now(); n = 1; why = 'Achievement unlocked';
    } else if (kind === 'waves' || kind === 'rank') {
      const k = String(m.game || kind).slice(0, 20), v = Math.max(0, Math.min(Math.floor(Number(m.n) || 0), kind === 'waves' ? 100000 : 1000));
      const due = kind === 'waves' ? Math.floor(v / 15) : v;
      const had = (w.paid[kind + ':' + k] || 0);
      if (due <= had) return;
      n = Math.min(due - had, 50); w.paid[kind + ':' + k] = had + n;
      why = kind === 'waves' ? 'Waves cleared' : 'Ranked up';
    } else return;
    give(w, n, why); saveWallet(ctx.uid);
    ctx.send(await srv.ecoFrame(ctx.uid, { gained: { n, why } }));
  }, { rate: 'soft' });

  srv.on('ecoGift', async (ctx, m) => {
    const t = st.byname(m.name), n = Math.floor(Number(m.n) || 0);
    if (!t) return ecoErr(ctx, 'no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.');
    if (t.user_id === ctx.uid) return ecoErr(ctx, 'self', 'That is you.');
    if (!srv.areFriends(ctx.uid, t.user_id)) return ecoErr(ctx, 'gift', 'You can only gift goons to a friend.');
    if (n < 1 || n > cat.prices.giftMax) return ecoErr(ctx, 'gift', `Gifts are 1 to ${cat.prices.giftMax} goons.`);
    const w = await wallet(ctx.uid), d = dayOf();
    if (w.gifts.d !== d) w.gifts = { d, n: 0 };
    if (w.gifts.n + n > cat.prices.giftMax) return ecoErr(ctx, 'gift', `You can give 20 goons a day: ${cat.prices.giftMax - w.gifts.n} left today.`);
    if (!isDev(ctx.uid) && w.goons < n) return ecoErr(ctx, 'goons', `You have ${w.goons} goons.`);
    w.gifts.n += n;
    if (!isDev(ctx.uid)) give(w, -n, 'Gift to ' + t.name);
    saveWallet(ctx.uid);
    await srv.ecoGive(t.user_id, n, 'Gift from ' + ctx.acct.name);
    ctx.send(await srv.ecoFrame(ctx.uid, { gifted: { n, to: t.name } }));
  });

  srv.on('ecoCrate', async (ctx) => {
    const w = await wallet(ctx.uid), price = cat.prices.crate;
    const pool = cat.items.filter((i) => i.p > 0 && !i.ra && !w.owned[i.id] && RARW[i.r]);
    if (!pool.length) return ecoErr(ctx, 'owned', 'You already own everything a crate can hold.');
    if (!isDev(ctx.uid) && w.goons < price) return ecoErr(ctx, 'goons', `You have ${w.goons} goons. A crate costs ${price}.`);
    let tot = 0; for (const i of pool) tot += RARW[i.r];
    let r = Math.random() * tot, pick = pool[0];
    for (const i of pool) { r -= RARW[i.r]; if (r <= 0) { pick = i; break; } }
    if (!isDev(ctx.uid)) give(w, -price, 'Crate');
    w.owned[pick.id] = 1; saveWallet(ctx.uid);
    ctx.send(await srv.ecoFrame(ctx.uid, { crate: pick.id }));
  });

  srv.on('ecoAdmin', async (ctx, m) => {
    const op = String(m.op || ''), need = op === 'goons' ? 'goons' : op === 'chips' ? 'chips' : 'titles';
    if (!srv.can(ctx.uid, need)) return ecoErr(ctx, 'not-admin', 'Admins only.');
    const t = st.byname(m.name); if (!t) return ecoErr(ctx, 'no-such-name', 'No account called ' + String(m.name || '').slice(0, 30) + '.');
    const w = await wallet(t.user_id);
    if (op === 'goons' || op === 'chips') {
      const n = Math.max(-100000, Math.min(1000000, Math.floor(Number(m.n) || 0)));
      if (op === 'goons' && srv.tacoBudget) { const no = srv.tacoBudget(ctx.uid, n); if (no) return ecoErr(ctx, 'not-admin', no); }
      if (op === 'chips') { w.chips = Math.max(0, (w.chips || 0) + n); saveWallet(t.user_id); await pushEco(t.user_id); }
      else await srv.ecoGive(t.user_id, n, 'From an admin');
    } else if (op === 'give' || op === 'take') {
      const it = srv.item(String(m.id || '')); if (!it) return ecoErr(ctx, 'bad-title', 'No such item.');
      if (op === 'give') { if (it.ra) w.earned[it.id] = 1; else w.owned[it.id] = 1; }
      else { delete w.owned[it.id]; delete w.earned[it.id]; for (const s of Object.keys(w.equip)) if (w.equip[s] === it.id) delete w.equip[s]; }
      saveWallet(t.user_id); cosDirty(t.user_id); await pushEco(t.user_id);
    } else if (op === 'custom') {
      const text = String(m.text || '').trim();
      if (text.length < 2 || text.length > 24) return ecoErr(ctx, 'bad-title', 'Custom titles are 2 to 24 characters.');
      const id = 'title:c-' + Date.now().toString(36);
      w.ctitles[id] = text; w.earned[id] = 1; saveWallet(t.user_id); await pushEco(t.user_id);
    } else return ecoErr(ctx, 'not-admin', 'Unknown action.');
    srv.audit && srv.audit(ctx.uid, 'ecoAdmin', t.name, op + ' ' + (m.id || m.n || m.text || ''));
    ctx.send(await srv.ecoFrame(ctx.uid));
  });

  // ---- the wheel: a banned word typed anywhere spins it; 1 in 5 lands on BAN ----
  srv.spinWheel = (ctx, extra) => {
    const seg = Math.floor(Math.random() * 5), ban = seg === 0;
    ctx.send(Object.assign({ type: 'spin', seg, ban }, extra || {}));
    if (ban && srv.banAccount) setTimeout(() => srv.banAccount(ctx.uid, 0, 'The wheel landed on BAN.', null), 6000);
  };
  srv.on('slur', (ctx) => srv.spinWheel(ctx), { rate: 'chat' });

  // ---- what people wear (cos), cached and rebuilt when it changes ----
  const cosCache = new Map();
  function cosDirty(uid) { cosCache.delete(uid); }
  srv.cosDirty = cosDirty;
  async function cosOf(uid) {
    let c = cosCache.get(uid); if (c) return c;
    const w = await wallet(uid), p = srv.profileOf(uid), e = w.equip;
    c = {};
    if (e.pfp) c.p = e.pfp; if (e.pfpImg) c.img = e.pfpImg; if (e.frame) c.fr = e.frame; if (e.pet) c.pt = e.pet; if (e.bubble) c.bb = e.bubble;
    if (e.banner) c.b = e.banner; if (e.title && !(srv.item(e.title) && srv.item(e.title).adm && !srv.isAdmin(uid))) { c.t = e.title; if (w.ctitles[e.title]) c.tn = w.ctitles[e.title]; }
    if (p.nick) c.nn = p.nick;
    const tg = srv.tagsOf(uid); if (tg.length) c.tg = tg;
    if (srv.lbBadges) { const b = srv.lbBadges(uid); if (b.ranks && Object.keys(b.ranks).length) c.ranks = b.ranks; if (b.rec && b.rec.length) c.rec = b.rec; }
    cosCache.set(uid, c);
    setTimeout(() => cosCache.delete(uid), 120000);
    return c;
  }
  srv.cosOf = cosOf;
  srv.on('cosGet', async (ctx, m) => {
    const ids = (Array.isArray(m.ids) ? m.ids : []).slice(0, 60).map(String).filter((u) => st.acct(u));
    const map = {};
    for (const u of ids) map[u] = await cosOf(u);
    ctx.send({ type: 'cos', map });
  }, { rate: 'soft' });

  // ---- playtime: 'play' every minute while a game is open ----
  srv.on('play', async (ctx, m) => {
    const now = Date.now();
    if (ctx.lastPlay && now - ctx.lastPlay < 45000) return;
    ctx.lastPlay = now;
    if (!m.active) return;
    const game = String(m.game || '').replace(/\s+v?\d+(\.\d+)*\s*(beta|alpha)?$/i, '').trim().slice(0, 40);
    const w = await wallet(ctx.uid);
    w.playSec = (w.playSec || 0) + 60;
    w.playToday = w.playToday && w.playToday.d === dayOf() ? w.playToday : { d: dayOf(), s: 0 };
    w.playToday.s += 60;
    if (w.playSec % 900 === 0) give(w, 1, 'Played for 15 minutes');
    for (const f of srv.playHooks) { try { await f(ctx.uid, w, game, w.playToday.d); } catch (e) { srv.log('[playHook]', e && e.stack || e); } }
    saveWallet(ctx.uid);
    if (srv.statPlay) srv.statPlay(ctx.uid, game);
    if (w.playSec % 900 === 0) await pushEco(ctx.uid, { gained: { n: 1, why: 'Played for 15 minutes' } });
  }, { rate: 'soft' });

  // permission changes show at once (the wallet view carries perms)
  srv.hook('welcome', async (ctx) => { await wallet(ctx.uid); });
};
module.exports.ALL_PERMS = ALL_PERMS;
