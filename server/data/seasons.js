'use strict';
// Battle Pass seasons (2026-12-08 roadmap). A new season every 2 months; the premium track costs 10 tacos.
// Each season has 30 tiers. Its reward items are added to the catalog's `extra` list (ids must never change: wallets
// keep them) and are not for sale (p: 0, bp: season id).
// The Christmas event (12/12-12/24) is here too: its advent gifts are items of the same kind.
const TIERS = 30, XP_TIER = 800, COST = 10;
const SEASONS = [
  { id: 's1', n: 1, name: 'Sports', e: '🏆', start: '2026-12-09', end: '2027-02-09', c: ['#22c55e', '#facc15'],
    pfp: ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏒', '🥊'], pet: [['goalie-gecko', '🦎'], ['mvp-goat', '🐐']],
    titles: [['rookie-of-the-year', 'Rookie of the Year'], ['all-star', 'All-Star'], ['hall-of-famer', 'Hall of Famer']] },
  { id: 's2', n: 2, name: 'Time Travel', e: '⏳', start: '2027-02-09', end: '2027-04-09', c: ['#38bdf8', '#a78bfa'],
    pfp: ['⏳', '⌛', '🕰️', '🦖', '🚀', '🤖', '🛸', '🧭'], pet: [['tiny-trex', '🦖'], ['clockwork-owl', '🦉']],
    titles: [['time-tourist', 'Time Tourist'], ['paradox', 'Paradox'], ['chrononaut', 'Chrononaut']] },
  { id: 's3', n: 3, name: 'Ancient Civilizations', e: '🏛️', start: '2027-04-09', end: '2027-06-09', c: ['#f59e0b', '#b45309'],
    pfp: ['🏛️', '🗿', '🏺', '⚱️', '📜', '🛕', '🐫', '🔱'], pet: [['temple-cat', '🐈'], ['sacred-scarab', '🪲']],
    titles: [['scribe', 'Scribe'], ['pharaoh', 'Pharaoh'], ['emperor', 'Emperor']] },
  { id: 's4', n: 4, name: 'MEMES', e: '😂', start: '2027-06-09', end: '2027-08-09', c: ['#f472b6', '#22d3ee'],
    pfp: ['😂', '💀', '🗿', '🤡', '😭', '🫠', '🤨', '🐸'], pet: [['doge', '🐕'], ['stonks-cat', '😼']],
    titles: [['npc', 'NPC'], ['main-character', 'Main Character'], ['certified-meme-lord', 'Certified Meme Lord']] },
  { id: 's5', n: 5, name: 'Safari', e: '🦁', start: '2027-08-09', end: '2027-10-09', c: ['#eab308', '#65a30d'],
    pfp: ['🦁', '🦒', '🦓', '🐘', '🦏', '🐆', '🦛', '🌴'], pet: [['baby-elephant', '🐘'], ['cheeky-monkey', '🐒']],
    titles: [['explorer', 'Explorer'], ['ranger', 'Ranger'], ['king-of-the-savanna', 'King of the Savanna']] },
  { id: 's6', n: 6, name: 'Winter', e: '❄️', start: '2027-10-09', end: '2027-12-09', c: ['#bae6fd', '#6366f1'],
    pfp: ['❄️', '☃️', '⛄', '🧊', '🎿', '⛸️', '🏂', '🐧'], pet: [['snow-penguin', '🐧'], ['polar-bear', '🐻‍❄️']],
    titles: [['snowflake', 'Snowflake'], ['ice-cold', 'Ice Cold'], ['frostborn', 'Frostborn']] }
];

// one season's 30 tiers: { t, free: reward, prem: reward } where a reward is { tacos } or { item }
const R = ['common', 'common', 'uncommon', 'uncommon', 'rare', 'rare', 'epic', 'legendary'];
function seasonItems(s) {
  const id = (k, n) => k + ':bp' + s.n + '-' + n, x = 'Battle Pass Season ' + s.n + ' (' + s.name + ')';
  const it = (k, n, r, o) => Object.assign({ id: id(k, n), k, r, p: 0, g: '', bp: s.id, x }, o);
  const pf = s.pfp.map((e, i) => it('pfp', 'p' + (i + 1), R[i], { e, c: s.c, n: 'Picture ' + e }));
  return {
    pfp: pf,
    pet: s.pet.map(([n, e], i) => it('pet', n, i ? 'legendary' : 'epic', { e, n: n.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) })),
    title: s.titles.map(([n, label], i) => it('title', n, ['rare', 'epic', 'legendary'][i], { n: label })),
    frame: it('frame', 'frame', 'epic', { c: s.c, st: 'spin', n: s.name + ' Frame' }),
    banner: it('banner', 'banner', 'epic', { c: s.c, n: s.name + ' Banner' }),
    bubble: it('bubble', 'bubble', 'rare', { c: s.c, n: s.name + ' Bubble' })
  };
}
function tiers(s) {
  const I = seasonItems(s), out = [];
  // where the items go: free gets 2 pictures and the first title; premium gets the rest, best last
  const free = { 4: I.pfp[0], 12: I.pfp[1], 20: I.title[0] };
  const prem = { 1: I.pfp[2], 3: I.bubble, 6: I.pfp[3], 9: I.pfp[4], 12: I.pet[0], 15: I.banner, 18: I.pfp[5], 21: I.title[1],
    24: I.pfp[6], 26: I.frame, 28: I.pfp[7], 29: I.pet[1], 30: I.title[2] };
  for (let t = 1; t <= TIERS; t++) {
    out.push({ t,
      free: free[t] ? { item: free[t].id } : t % 2 === 0 || t === TIERS ? { tacos: t === TIERS ? 5 : 1 } : null,
      prem: prem[t] ? { item: prem[t].id } : { tacos: 1 } });
  }
  return out;
}
const items = [];
for (const s of SEASONS) { const I = seasonItems(s); items.push(...I.pfp, ...I.pet, ...I.title, I.frame, I.banner, I.bubble); }

// ---- Christmas event: Dec 12 - Dec 24 (New York days). One gift a day; the last day's is the best. ----
const XMAS = { start: '2026-12-12', end: '2026-12-24', xpMul: 2 };
const xi = (n, k, r, o) => Object.assign({ id: k + ':xmas26-' + n, k, r, p: 0, g: '', ev: 'xmas26', x: 'Christmas Event 2026' }, o);
const XMAS_ITEMS = [
  xi('tree', 'pfp', 'uncommon', { e: '🎄', c: ['#16a34a', '#dc2626'], n: 'Picture 🎄' }),
  xi('santa', 'pfp', 'rare', { e: '🎅', c: ['#dc2626', '#f8fafc'], n: 'Picture 🎅' }),
  xi('gift', 'pfp', 'uncommon', { e: '🎁', c: ['#dc2626', '#facc15'], n: 'Picture 🎁' }),
  xi('snowman', 'pfp', 'rare', { e: '⛄', c: ['#e0f2fe', '#38bdf8'], n: 'Picture ⛄' }),
  xi('reindeer', 'pet', 'epic', { e: '🦌', n: 'Reindeer' }),
  xi('candy-cane', 'frame', 'epic', { c: ['#dc2626', '#f8fafc'], st: 'spin', n: 'Candy Cane Frame' }),
  xi('snowfall', 'banner', 'rare', { c: ['#0f172a', '#93c5fd'], n: 'Snowfall Banner' }),
  xi('cocoa', 'bubble', 'uncommon', { c: ['#78350f', '#fde68a'], n: 'Hot Cocoa Bubble' }),
  xi('elf', 'title', 'rare', { n: "Santa's Elf" }),
  xi('naughty', 'title', 'rare', { n: 'Naughty List' }),
  xi('nice', 'title', 'rare', { n: 'Nice List' }),
  xi('north-pole', 'title', 'legendary', { n: 'North Pole Legend' })
];
// day 1 (12/12) .. day 13 (12/24)
const XMAS_GIFTS = [{ tacos: 2 }, { item: 'pfp:xmas26-tree' }, { tacos: 2 }, { item: 'bubble:xmas26-cocoa' }, { item: 'title:xmas26-elf' }, { tacos: 3 },
  { item: 'pfp:xmas26-gift' }, { item: 'banner:xmas26-snowfall' }, { item: 'title:xmas26-naughty' }, { item: 'pfp:xmas26-snowman' }, { item: 'frame:xmas26-candy-cane' },
  { item: 'pfp:xmas26-santa' }, { item: 'pet:xmas26-reindeer', also: ['title:xmas26-north-pole'], tacos: 5 }];
// the nice title is for anyone who claims every gift
const XMAS_ALL = 'title:xmas26-nice';
items.push(...XMAS_ITEMS);

module.exports = { SEASONS, TIERS, XP_TIER, COST, tiers, items, XMAS, XMAS_GIFTS, XMAS_ALL };
