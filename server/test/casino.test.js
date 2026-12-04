'use strict';
const { stack, signin, newKey, check } = require('./helpers');
const keys = require('../lib/keys');
module.exports = async function () {
  const st = await stack();
  try {
    const dev = await signin(st, { key: newKey(), signup: true, name: 'D' + keys.randHex(3) });   // the first account is the owner
    const ann = await signin(st, { key: newKey(), signup: true, name: 'A' + keys.randHex(3) });
    let rid = 0;
    const cas = (me, op, a) => me.rpc({ type: 'casino', op, rid: ++rid, a: a || {} }, 'casino', 8000, (f) => f.rid === rid);
    let r = await cas(ann, 'enter');
    check(r.ok && r.limits.rate === 100 && Object.keys(r.edge).length >= 20 && r.live.lr && r.tables.slots && r.daily === true && r.bal.chips === 0, 'enter');
    r = await cas(ann, 'coin', { bet: 10, pick: 'h' });
    check(!r.ok && /Not enough chips/.test(r.err), 'no chips, no bet');
    r = await cas(ann, 'buy', { goons: 5 });
    check(!r.ok && /You have \d+ goon/.test(r.err), 'cannot buy without goons');
    await srvGive(st, ann.uid, 30);
    r = await cas(ann, 'buy', { goons: 20 });
    check(r.ok && r.bal.chips === 2000 && r.bal.goons === 10, '20 goons buy 2000 chips');
    r = await cas(ann, 'coin', { bet: 10, pick: 'h' });
    check(r.ok && r.r.bet === 10 && r.bal.chips === 1990 + r.r.win, 'coin books balance');
    let chips = r.bal.chips;
    r = await cas(ann, 'slots', { bet: 10 });
    check(r.ok && r.r.grid.length === 3 && r.bal.chips === chips - 10 + r.r.win, 'slots books balance'); chips = r.bal.chips;
    r = await cas(ann, 'coin', { bet: 7.5, pick: 'h' }); check(!r.ok, 'fractional bet refused');
    r = await cas(ann, 'sicbo', { bets: [{ k: 'big', a: -1000 }, { k: 'small', a: 1005 }] }); check(!r.ok, 'negative sicbo bet refused');
    r = await cas(ann, 'bj', { act: 'deal', bet: 20 }); const dealt = r.ok;
    if (r.ok && !r.r.over) {
      check(['hit', 'stand', 'double', 'split'].includes(r.r.view.tip), 'bj tip');
      const second = await cas(ann, 'mines', { act: 'start', bet: 10, mines: 3 });
      check(!second.ok && /Finish your Blackjack/.test(second.err), 'one turn game at a time ' + JSON.stringify(second));
      r = await cas(ann, 'bj', { act: 'state' }); check(r.ok && r.r.resume, 'bj state resumes');
      while (r.ok && !r.r.over) r = await cas(ann, 'bj', { act: 'stand' });
    }
    check(dealt && r.ok && r.r.over, 'bj plays to the end');
    r = await cas(ann, 'daily'); const r2 = await cas(ann, 'daily');
    check(r.ok && r.win >= 20 && !r2.ok, 'one free spin a day');
    r = await cas(ann, 'sim', { game: 'coin', n: 10 }); check(!r.ok && /Developers only/.test(r.err), 'sim is for developers');
    r = await cas(dev, 'sim', { game: 'coin', n: 20000 }); check(r.ok && r.rtp > 0.9 && r.rtp < 1.0, 'coin rtp ' + r.rtp);
    for (const g of ['bj', 'vp', 'mines', 'hilo', 'slots', 'roulette', 'plinko', 'keno', 'wheel', 'crashx', 'baccarat', 'craps', 'sicbo', 'scratch', 'dice', 'lr', 'crash', 'race']) {
      r = await cas(dev, 'sim', { game: g, n: 100000, args: g === 'crashx' ? { target: 2 } : undefined }); console.log('   rtp', g, r.ok ? r.rtp.toFixed(3) : r.err);
    }
    r = await cas(dev, 'buy', { goons: 5 }); check(r.ok && r.bal.goons === -1 && r.bal.chips === 500, 'dev buys chips for free');
    // a duel moves stake from loser to winner (2% off the prize); a live-roulette bet is booked
    r = await cas(ann, 'duel', { act: 'open', bet: 50 }); const did = r.r.id; const a0 = r.bal.chips; r = await cas(dev, 'live'); const d0 = r.bal.chips;
    r = await cas(ann, 'duel', { act: 'take', id: did }); check(!r.ok && /yourself/.test(r.err), 'cannot duel yourself');
    r = await cas(dev, 'duel', { act: 'take', id: did }); await new Promise((res) => setTimeout(res, 300));
    const a1 = (await cas(ann, 'enter')).bal.chips, d1 = (await cas(dev, 'live')).bal.chips;
    check(r.ok && (r.r.won ? d1 === d0 - 50 + 98 && a1 === a0 : d1 === d0 - 50 && a1 === a0 + 98), 'duel pays the winner 98');
    r = await cas(ann, 'lr', { bets: [{ k: 'red', a: 10 }] }); check(r.ok ? r.r.round > 0 : /closed/.test(r.err), 'live roulette bet or closed');
    // rate limit: 100 plays a minute
    let slow = null; for (let i = 0; i < 110 && !slow; i++) { const x = await cas(ann, 'live'); r = await cas(ann, 'daily'); if (r.err === 'Slow down a little.') slow = r; }
    check(!!slow, 'rate limit answers Slow down a little.');
    ann.close(); dev.close();
  } finally { await st.close(); }
};
async function srvGive(st, uid, n) { await st.app.srv.ecoGive(uid, n, 'test', false); }
