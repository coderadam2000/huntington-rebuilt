'use strict';
// The admins' Info tab: everyone online, what each of them is doing right now, and every number the server keeps.
// Everything here comes from memory (sessions, cached wallets, docs): asking costs no database read. IP addresses go to
// the owner only.
const os = require('os');

module.exports = function (srv) {
  const st = srv.st;
  srv.cfg.feats.push('info');
  const live = (t) => t && t > Date.now();
  const ago = (t) => (t ? new Date(t).getTime() : 0);

  function person(uid, owner) {
    const a = st.acct(uid) || {}, m = st.get('mod', uid) || {}, w = srv.walletLoaded ? srv.walletLoaded(uid) : null, act = srv.actOf ? srv.actOf(uid) : null;
    const fx = {}; for (const k in m.fx || {}) if (live(m.fx[k])) fx[k] = m.fx[k];
    const fr = srv.friendsOf ? srv.friendsOf(uid) : [];
    const sessions = srv.sessionsOf(uid).map((c) => {
      const s = { at: c.at, last: c.lastAt || 0, frames: c.nFrames || 0, via: c.via || '', client: c.client || '', lite: !!c.lite, dev: String(c.dev || '').slice(0, 8), where: c.where || null };
      if (s.where && s.where.conv && srv.convName) s.where = Object.assign({}, s.where, { convName: srv.convName(s.where.conv) });
      if (owner) s.ip = c.ip || '';
      return s;
    });
    const o = {
      uid, name: a.name || st.nameOf(uid), owner: !!a.owner, perms: a.perms || [], created: ago(a.created_at), lastSeen: ago(a.last_seen),
      devs: (a.devs || []).length, movedFrom: a.moved_from ? true : undefined,
      friends: fr.length, friendsOn: fr.filter((f) => srv.isOnline(f)).length, convs: srv.convCountOf ? srv.convCountOf(uid) : 0,
      game: act && Date.now() - act.at < 180000 ? { name: act.game, code: act.code || null, gid: act.gid || null, at: act.at } : null,
      mod: { warns: (m.warns || []).length, mute: live(m.mute) ? m.mute : 0, mutedUntil: live(ago(a.muted_until)) ? ago(a.muted_until) : 0,
        slow: live(m.slowUntil) ? m.slow : 0, nick: m.nick && (!m.nick.until || live(m.nick.until)) ? m.nick.text : '', fx, slurs: m.slurs || 0 },
      sessions,
    };
    if (w) o.wallet = { goons: w.goons || 0, chips: w.chips || 0, streak: w.streak || 0, lastDay: w.lastDay || '', playSec: w.playSec || 0,
      owned: Object.keys(w.owned || {}).length, earned: Object.keys(w.earned || {}).length, ach: Object.keys(w.ach || {}).length,
      equip: w.equip || {}, mpToday: w.mp && w.mp.d === srv.dayOf() ? w.mp.today : 0, log: (w.log || []).slice(-5).map((l) => ({ n: l.n, why: l.why })) };
    return o;
  }

  function server() {
    const now = Date.now(), mem = process.memoryUsage(), d = srv.dayOf(), day = st.get('day', d) || {}, gd = st.get('gday', d) || {};
    let accts = 0, admins = 0, banned = 0, muted = 0, effects = 0, newToday = 0, seenToday = 0, seenWeek = 0, sessions = 0, lite = 0, idle = 0, hidden = 0;
    const since = new Date(now - 86400e3), week = new Date(now - 7 * 86400e3);
    for (const a of st.accts.values()) {
      accts++; if (a.owner || (a.perms && a.perms.length)) admins++;
      if (a.banned_until && new Date(a.banned_until) > new Date()) banned++;
      if (a.created_at && new Date(a.created_at) > since) newToday++;
      if (a.last_seen && new Date(a.last_seen) > since) seenToday++;
      if (a.last_seen && new Date(a.last_seen) > week) seenWeek++;
    }
    for (const m of st.kind('mod').values()) { if (live(m.mute)) muted++; if (Object.values(m.fx || {}).some(live)) effects++; }
    const tabs = {}, games = {}, clients = {};
    for (const set of srv.online.values()) for (const c of set) {
      sessions++; if (c.lite) lite++;
      clients[c.client || '?'] = (clients[c.client || '?'] || 0) + 1;
      const w = c.where; if (w) { if (w.idle) idle++; if (w.hidden) hidden++; if (w.tab) tabs[w.tab] = (tabs[w.tab] || 0) + 1; }
    }
    for (const uid of srv.online.keys()) { const a = srv.actOf && srv.actOf(uid); if (a && now - a.at < 180000) { const n = a.game.replace(/\s+v?\d+(\.\d+)*$/, ''); games[n] = (games[n] || 0) + 1; } }
    let reports = 0; for (const r of st.kind('report').values()) if (r.state === 'open') reports++;
    const audit = Array.from(st.kind('audit').values()).sort((x, y) => y.at - x.at).slice(0, 15);
    const e = st.egress, hours = Math.max(1 / 60, (now - e.since) / 3600e3);
    const docs = {}; for (const [k, m] of st.docs) docs[k] = m.size;
    return {
      now, up: Math.round(process.uptime()), node: process.version, host: { load: os.loadavg().map((x) => Math.round(x * 100) / 100), mem: os.totalmem(), free: os.freemem(), cpus: os.cpus().length },
      mem: { rss: mem.rss, heap: mem.heapUsed, heapMax: mem.heapTotal },
      egress: { mbPerHour: Math.round(e.total / 1048576 / hours * 100) / 100, total: e.total, calls: e.calls, hours: Math.round(hours * 10) / 10 },
      people: { online: srv.online.size, sessions, lite, idle, hidden, accts, admins, banned, muted, effects, newToday, seenToday, seenWeek },
      today: { d, players: day.players || 0, minutes: day.minutes || 0, peak: day.peak || 0,
        games: Object.keys(gd).map((n) => ({ name: n, minutes: gd[n].minutes, players: Object.keys(gd[n].users || {}).length })).sort((x, y) => y.minutes - x.minutes).slice(0, 15) },
      tabs, games, clients, reports, parties: srv.partiesNow ? srv.partiesNow() : [], chat: srv.chatStats ? srv.chatStats() : null, docs, audit, feats: srv.cfg.feats,
    };
  }

  srv.on('adminInfo', (ctx) => {
    if (!srv.can(ctx.uid, 'info')) return ctx.send({ type: 'adminInfo', ok: false, err: 'The owner has not given you the Info tab.' });
    if (ctx.infoAt && Date.now() - ctx.infoAt < 2000) return;           // the tab asks every few seconds at most
    ctx.infoAt = Date.now();
    const owner = !!ctx.acct.owner;
    const people = Array.from(srv.online.keys()).map((uid) => person(uid, owner)).sort((x, y) => (!!y.game - !!x.game) || x.name.localeCompare(y.name));
    ctx.send({ type: 'adminInfo', ok: true, owner, server: server(), people });
  }, { rate: 'soft' });
};
