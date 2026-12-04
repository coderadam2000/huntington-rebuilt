'use strict';
// The move end to end: an "old" server (this same code, standing in for the old Grapevine server) with a player who
// has saves, tacos, a bought title, a friend and a DM; the player moves to a "new" server; everything is there.
const { stack, client, signin, newKey, check } = require('./helpers');
const keys = require('../lib/keys');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function move(st, key, opts) {
  const id = keys.fromRecoveryKey(key);
  const c = await client(st, { key, manual: true });
  const ch = c.challenge || await c.next('challenge', 10000);
  const cn = keys.randHex(16);
  const steps = [];
  c.c.on('data', (f) => {
    if (f.type === 'moveStep') steps.push(f.step);
    if (f.type === 'moveSign') {
      const ok = f.text.startsWith('gv-login|' + st.env.GV_OLD_ARCHIVE + '|');
      if (!ok || (opts && opts.refuse)) return;     // the browser refuses to sign anything else
      c.send({ type: 'moveSig', sig: keys.sign(id.kp, f.text) });
    }
  });
  c.send({ type: 'moveStart', userId: id.userId, pub: id.pub, cnonce: cn, sig: keys.sign(id.kp, 'gv-login|' + st.env.GV_ARCHIVE_ID + '|' + ch.nonce + '|' + c.c.pid + '|' + cn) });
  const done = await c.next('moveDone', 90000);
  c.close();
  return { done, steps };
}

module.exports = async function () {
  const old = await stack();
  const neu = await stack({ DATABASE_URL: 'postgres://postgres:x@127.0.0.1:55432/grapevine_unit2', GV_OLD_ARCHIVE: old.env.GV_ARCHIVE_ID, GV_OLD_PUB: old.app.link.kp.pubHex, GV_OLD_RELAYS: old.broker.url });
  try {
    const ka = newKey(), kb = newKey();
    const a = await signin(old, { key: ka, signup: true, name: 'Alice' });
    const b = await signin(old, { key: kb, signup: true, name: 'Bob' });
    check(a.welcome.type === 'welcome' && b.welcome.type === 'welcome', 'two players on the old server');
    let r = await a.rpc({ type: 'savesPut', items: [{ k: 'td2_save', v: JSON.stringify({ wave: 42, gold: 1234 }), at: Date.now(), base: '' }, { k: 'lumi_save1', v: '{"lv":7}', at: Date.now(), base: '' }] }, 'ok');
    check(r.stored === 2, 'alice has two saves on the old server');
    await a.rpc({ type: 'ecoAdmin', op: 'goons', name: 'Bob', n: 30 }, 'eco');
    await b.rpc({ type: 'ecoBuy', id: 'title:gamer' }, 'eco');
    r = await b.rpc({ type: 'ecoEquip', slot: 'title', id: 'title:gamer' }, 'eco');
    check(r.eco.goons === 29 && r.eco.equip.title === 'title:gamer', 'bob has 29 tacos and wears a title he bought');
    await b.rpc({ type: 'friendRequest', name: 'Alice' }, 'friends');
    await a.rpc({ type: 'friendAccept', name: 'Bob' }, 'friends');
    const dm = await b.rpc({ type: 'dm', name: 'Alice' }, 'conv');
    b.send({ type: 'chat', convId: dm.id, msgId: 'm-' + keys.randHex(6), text: 'hi alice, see you on the new server', ts: Date.now(), kind: 'text' });
    await b.next('chat');
    r = await a.rpc({ type: 'lbBatch', items: [{ b: 'clicker:total', s: 9999 }] }, 'lbAck');
    check(r.best['clicker:total'] === 9999, 'alice is on a leaderboard');
    await sleep(1500);   // the launcher paces its requests; a burst is dropped quietly
    r = await b.rpc({ type: 'savesPut', items: [{ k: 'blockyStats', v: '{"xp":5000}', at: Date.now(), base: '' }] }, 'ok', 20000, (x) => x.op === 'savesPut');
    check(r.stored === 1, 'bob has a save on the old server');
    b.send({ type: 'profileSet', profile: { about: 'I like tacos', status: 'busy' } }); await b.next('profile');
    await sleep(300);

    // a browser that will not sign: nothing moves
    let mv = await move(neu, kb, { refuse: true }).catch((e) => ({ done: { ok: false, err: e.message } }));
    check(!mv.done.ok, 'the move stops if the browser does not sign in to the old server');
    check(!neu.app.srv.st.acct(keys.fromRecoveryKey(kb).userId), '...and nothing was written on the new server');

    mv = await move(neu, kb);
    check(mv.done.ok, 'bob moves: ' + JSON.stringify(mv.done.summary || mv.done.err));
    check(['connect', 'saves', 'tacos', 'friends', 'write', 'mark'].every((s) => mv.steps.includes(s)), 'the screen got every step');
    const s = mv.done.summary;
    check(s.saves === 1 && s.goons === 29 && s.friends === 1 && s.messages >= 1, 'summary counts are right');

    const nb = await signin(neu, { key: kb, full: true });
    check(nb.welcome.type === 'welcome' && nb.welcome.displayName === 'Bob', 'bob signs in on the new server with the same key');
    const list = await nb.rpc({ type: 'savesList' }, 'saves');
    check(list.items.some((x) => x.k === 'blockyStats'), 'his save is there');
    const data = await nb.rpc({ type: 'savesGet', keys: ['blockyStats'] }, 'savesData');
    check(data.items[0] && data.items[0].v === '{"xp":5000}', '...byte for byte');
    const eco = await nb.rpc({ type: 'eco', cat: false }, 'eco');
    check(eco.eco.goons === 29 && eco.eco.owned.includes('title:gamer') && eco.eco.equip.title === 'title:gamer', 'tacos, the bought title, and what he wears');
    const dmc = (nb.welcome.convs || []).find((c) => c.kind === 'dm');
    check(!!dmc, 'the DM is in his conversations');
    const bl = await nb.rpc({ type: 'open', convId: dmc.id }, 'backlog');
    check(bl.msgs.some((x) => /see you on the new server/.test(x.text)), '...with its history');
    const prof = await nb.rpc({ type: 'profileGet', name: 'Bob' }, 'profile');
    check(prof.profile.about === 'I like tacos', 'his profile');
    const fr = await nb.rpc({ type: 'friendsList' }, 'friends');
    check(fr.friends.length === 0, 'alice is not on the new server yet, so not listed');

    // the note on the old server, for his other devices
    const ol = await b.rpc({ type: 'savesList' }, 'saves');
    check(ol.items.some((x) => x.k === 'hgq:gvMoved'), 'the old server got the hgq:gvMoved note');
    const again = await move(neu, kb);
    check(again.done.ok && again.done.already, 'moving twice just says it is done');

    // the first move also copied the shared data: alice (not moved yet) is on the board under her name
    let imp = null;
    for (let t = 0; t < 300 && !(imp = neu.app.srv.st.get('meta', 'imported')); t++) await sleep(500);
    check(!!imp && imp.boards > 100, 'the first move copied every leaderboard: ' + JSON.stringify(imp));
    const lb = await nb.rpc({ type: 'lbGet', board: 'clicker:total' }, 'lb');
    check(lb.rows.some((x) => x.n === 'Alice' && x.s === 9999), '...with players who have not moved, by name', JSON.stringify(lb).slice(0, 300));
    mv = await move(neu, ka);
    check(mv.done.ok && mv.done.summary.saves === 2, 'alice moves too');
    const fr2 = await nb.rpc({ type: 'friendsList' }, 'friends');
    check(fr2.friends.some((f) => f.name === 'Alice'), 'now they are friends on the new server');
    const na = await signin(neu, { key: ka, full: true });
    check(na.welcome.isFounder === true && nb.welcome.isFounder === false, 'the old owner owns the new server, not whoever moved first');
    const dma = (na.welcome.convs || []).find((c) => c.kind === 'dm');
    check(dma && dma.id === dmc.id, 'and share the same DM');
    const wrong = await signin(neu, { key: newKey() });
    check(wrong.welcome.code === 'no-account', 'a key that never moved: no-account (the launcher then tries the old server)');
    for (const x of [a, b, nb, na, wrong]) x.close();
  } finally { await neu.close(); await old.close(); }
};
