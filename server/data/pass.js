'use strict';
// Battle Pass seasons: a new one every 2 weeks (14 days from its start, New York days), 10 rewards, costs 10 tacos.
// One level for every 10 minutes of play in the season (the 'play' minutes, so the AFK rule applies). To add a season:
// add its 9 items to data/catalog.js with bp: '<id>' (never sold), then an entry here starting the day the last one ends.
// Reward order: 1 title, 2 frame, 3 banner, 4 sidekick, 5 music, 6 chat bubble, 7 Blocky skin, 8 Blocky avatar,
// 9 picture, 10 15 tacos.
const seasons = [
  { id: 's1', n: 1, name: 'Sports', start: '2026-12-07',
    rewards: ['title:bp-baller', 'frame:bp-baseball', 'banner:bp-bowling-lane', 'pet:bp-helmet', 'music:batterup', 'bubble:bp-hockey-arena',
      'skin:bp-usa', 'avatar:football', 'pfp:bp-basketball', { goons: 15 }] }
];
const DAYS = 14, PRICE = 10, MIN_PER_LEVEL = 10, LEVELS = 10;
const addDays = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
for (const s of seasons) s.end = addDays(s.start, DAYS);   // first day after it
// the season running on a day (YYYY-MM-DD), else null; next = the one that starts after it
const current = (day) => seasons.find((s) => day >= s.start && day < s.end) || null;
const next = (day) => seasons.filter((s) => s.start > day).sort((a, b) => (a.start < b.start ? -1 : 1))[0] || null;
module.exports = { seasons, current, next, DAYS, PRICE, MIN_PER_LEVEL, LEVELS };
