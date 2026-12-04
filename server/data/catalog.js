'use strict';
// The starting shop catalog and leaderboard list. The one-time import (tools/import-old.js) replaces it with the old
// server's own catalog, so every item players already own keeps its id, look and price. This one only has to be a
// good shop on its own (a fresh server, the test rig).
const R = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const PRICE = { common: 3, uncommon: 6, rare: 12, epic: 25, legendary: 50 };
const items = [];
const add = (k, name, r, extra) => items.push(Object.assign({ id: k + ':' + name, k, n: extra && extra.label || name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), r, p: PRICE[r] || 0, g: '' }, extra || {}));
const pal = [['#ff6b6b', '#ffd93d'], ['#6bcBff', '#4d7cff'], ['#a0ff9e', '#1fb36b'], ['#ff9ef0', '#9b5cff'], ['#ffd1a6', '#ff7a3d'], ['#e0e0e0', '#7d7d7d'],
  ['#00e5ff', '#00ff95'], ['#ff004c', '#2b00ff'], ['#fff06b', '#ff9b00'], ['#b5ffef', '#2fd1c5'], ['#ffc4d6', '#ff5c8a'], ['#c7b8ff', '#5b3cc4']];

// pictures
add('pfp', 'free-smile', 'common', { e: '🙂', c: pal[1], free: 1, p: 0 });
'😎 🤠 🥳 🤖 👻 👽 🐸 🐱 🐶 🦊 🐼 🐵 🦁 🐯 🐙 🦄 🐲 🍕 🌮 🍩 🎮 🎧 🚀 🌈 ⚡ 🔥 💎 👑 🧠 🎃'.split(' ').forEach((e, i) =>
  add('pfp', 'p' + (i + 1), R[Math.min(4, Math.floor(i / 6.2))], { e, c: pal[i % pal.length], label: 'Picture ' + e }));
'🍔 🍟 🌭 🍿 🧁 🍓 🍉 🍋 🥑 🌵 🌻 🍄 🌙 ⭐ ☄️ 🌊 🏀 ⚽ 🎸 🎨 🛹 🏆 🎲 🧩 💀'.split(' ').forEach((e, i) =>
  add('pfp', 'q' + (i + 1), R[Math.min(4, Math.floor(i / 5.1))], { e, c: pal[(i + 5) % pal.length], label: 'Picture ' + e }));
// frames
['simple', 'gold', 'neon', 'fire', 'ice', 'leaf', 'candy', 'galaxy', 'pixel', 'royal', 'storm', 'glitch'].forEach((n, i) =>
  add('frame', n, R[Math.min(4, Math.floor(i / 2.5))], { c: pal[i % pal.length], st: i % 3 === 2 ? 'spin' : i % 4 === 3 ? 'double' : undefined }));
add('frame', 'prism', 'legendary', { c: ['#ff004c', '#ffd93d', '#00ff95', '#4d7cff', '#9b5cff'], st: 'spin', an: 1 });
// sidekicks (pets)
'🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🐛 🦋 🐌 🐞 🐢 🐍 🦖 🐙 🦑 🦀 🐠 🐬 🐳'.split(' ').forEach((e, i) => {
  const names = ['dog', 'cat', 'mouse', 'hamster', 'bunny', 'fox', 'bear', 'panda', 'koala', 'tiger', 'lion', 'cow', 'pig', 'frog', 'monkey', 'chicken', 'penguin', 'bird', 'chick', 'duck', 'owl', 'bat', 'wolf', 'boar', 'horse', 'unicorn', 'bee', 'bug', 'butterfly', 'snail', 'ladybug', 'turtle', 'snake', 'trex', 'octopus', 'squid', 'crab', 'fish', 'dolphin', 'whale'];
  add('pet', names[i], R[Math.min(4, Math.floor(i / 8.2))], { e });
});
// chat bubbles
['sunset', 'mint', 'ocean', 'grape', 'lemon', 'cherry', 'slate', 'peach', 'forest', 'candy', 'midnight', 'lava', 'sky', 'rose', 'gold', 'aurora', 'toxic', 'vapor'].forEach((n, i) =>
  add('bubble', n, R[Math.min(4, Math.floor(i / 3.7))], { c: pal[i % pal.length] }));
// banners
['dawn', 'dusk', 'sea', 'meadow', 'berry', 'ember', 'frost', 'cosmos', 'tropic', 'steel', 'bloom', 'void', 'rainbow', 'circuit', 'lava-lamp'].forEach((n, i) =>
  add('banner', n, R[Math.min(4, Math.floor(i / 3.1))], { c: i === 12 ? ['#ff004c', '#ffd93d', '#00ff95', '#4d7cff', '#9b5cff'] : pal[i % pal.length] }));
// titles: bought, earned in play (ra), given by an admin
[['gamer', 'common', 1], ['rookie', 'common'], ['pro', 'uncommon'], ['speedrunner', 'rare'], ['tryhard', 'uncommon'], ['chill', 'common'], ['legend', 'epic'], ['goated', 'legendary'],
  ['taco-fan', 'common'], ['night-owl', 'uncommon'], ['strategist', 'rare'], ['sharpshooter', 'rare'], ['builder', 'uncommon'], ['collector', 'epic'], ['big-brain', 'rare'], ['menace', 'epic']]
  .forEach(([n, r, p]) => add('title', n, r, p ? { p } : {}));
[['flawless', 'Flawless'], ['lightbringer', 'Lightbringer'], ['rank1', 'Rank #1'], ['timeless', 'Timeless'], ['godly', 'Godly'], ['record-holder', 'Record Holder'], ['champion', 'Champion'], ['survivor', 'Survivor']]
  .forEach(([n, label]) => add('title', n, 'legendary', { label, p: 0, ra: 1, x: 'Earned in play' }));
[['betatester', 'Beta Tester'], ['dayone', 'Day One'], ['kimjonggoon', 'Kim Jong Goon'], ['helper', 'Helper'], ['artist', 'Artist'], ['og', 'OG']]
  .forEach(([n, label]) => add('title', n, 'secret', { label, p: 0, x: 'Given by an admin' }));
// Blocky skins and avatars, music
['red', 'blue', 'green', 'gold', 'shadow', 'camo', 'candy', 'robot', 'ninja', 'pirate', 'astronaut', 'zombie', 'knight', 'wizard', 'lava', 'ice'].forEach((n, i) =>
  add('skin', n, R[Math.min(4, Math.floor(i / 3.3))], { c: pal[i % pal.length], g: 'Games: Blocky Shooter' }));
['cube', 'sphere', 'cat', 'dog', 'alien', 'ghost', 'robot', 'crown', 'taco', 'dragon'].forEach((n, i) =>
  add('avatar', n, R[Math.min(4, Math.floor(i / 2.1))], { e: ['🧊', '🔮', '🐱', '🐶', '👽', '👻', '🤖', '👑', '🌮', '🐲'][i], g: 'Games: Blocky Shooter' }));
['lofi', 'chiptune', 'synthwave', 'jazz', 'rock', 'orchestra', 'drum-and-bass', 'ambient'].forEach((n, i) =>
  add('music', n, R[Math.min(4, Math.floor(i / 1.7))], {}));

// leaderboards: key -> { g: game, n: board, f: format, lo: lower is better }
const boards = {};
const B = (k, g, n, f, lo) => { boards[k] = { g, n }; if (f) boards[k].f = f; if (lo) boards[k].lo = true; };
B('spikes:level', '50 Levels Of Spikes', 'Highest level'); B('spikes:onelife', '50 Levels Of Spikes', 'One life'); B('spikes:endless', '50 Levels Of Spikes', 'Endless');
B('clicker:total', 'Brown E Clicker', 'Total baked', 'big'); B('clicker:asc', 'Brown E Clicker', 'Ascensions'); B('clicker:rb', 'Brown E Clicker', 'Rebirths');
B('tetris:score', 'Tetris', 'Score'); B('tetris:lines', 'Tetris', 'Lines'); B('tetris:floor', 'Tetris', 'Floor'); B('tetris:sprint', 'Tetris', '40-line sprint', 'time', true);
B('market:worth', 'Market Life', 'Net worth', 'money'); B('market:score', 'Market Life', 'Life score');
B('td:endless', 'Tower Defense', 'Endless wave'); B('td:best', 'Tower Defense', 'Best run');
B('steel:wins', 'Steel Storm', 'Wins'); B('steel:kills', 'Steel Storm', 'Kills');
B('mayhem:crowns', 'Mayhem Marathon', 'Crowns'); B('mayhem:qualified', 'Mayhem Marathon', 'Rounds qualified');
B('lumi:full', 'Last Light', 'Full run', 'time', true); B('lumi:flawless', 'Last Light', 'Flawless levels'); B('lumi:onelife', 'Last Light', 'One life'); B('lumi:medals', 'Last Light', 'Medals'); B('lumi:linear', 'Last Light', 'LINEAR run');
for (const [w, n] of [[1, 10], [2, 10], [3, 10], [4, 10], [5, 1], [6, 11]]) for (let i = 1; i <= n; i++) B(`lumi:lv${w}-${i}`, 'Last Light', `Level ${w}-${i}`, 'time', true);
B('blocky:xp', 'Blocky Shooter', 'XP'); B('blocky:wave', 'Blocky Shooter', 'Best wave'); B('blocky:classes', 'Blocky Shooter', 'Classes mastered'); B('blocky:kills', 'Blocky Shooter', 'Kills');
B('neon:best', 'Neon Drift', 'Best score'); B('coffee:best', 'Coffee Shop', 'Best day', 'money'); B('imposter:wins', 'Imposter', 'Wins'); B('frontline:wins', 'Frontline', 'Wins');
B('zoom:wins', 'Zoom', 'Race wins'); B('zoom:trophies', 'Zoom', 'Grand Prix trophies'); B('sov:best', 'Sovereign', 'Best reign'); B('elementlab:ch', 'Element Lab', 'Challenges');
for (const g of ['chess', 'checkers']) { B(`mini:${g}-elo`, 'Minigames', g[0].toUpperCase() + g.slice(1) + ' rating'); B(`mini:${g}-wins`, 'Minigames', g[0].toUpperCase() + g.slice(1) + ' wins'); }
for (const g of ['battleship', 'sports', 'reaction', 'snake', 'typing', 'pong', 'connect4', 'tictactoe']) B(`mini:${g}-wins`, 'Minigames', g[0].toUpperCase() + g.slice(1) + ' wins');
B('mini:rock-time', 'Minigames', 'Time with the rock', 'dur');
B('wc:wins', 'World Conflict', 'Worlds won'); B('wc:reign', 'World Conflict', 'Longest reign (years)'); B('craft:made', 'Crochet & Knitting Simulator', 'Pieces made');
B('pancake:best', 'Pancake Simulator', 'Best rating'); B('bbb:score', 'Bing Bong BANG!', 'Total best scores'); B('bbb:fc', 'Bing Bong BANG!', 'Full combos');
B('doom:score', 'DoomsDay', 'Total best scores'); B('doom:kills', 'DoomsDay', 'Kills'); B('zvy:endless', 'Zombie vs. You', 'Best endless wave'); B('zvy:kills', 'Zombie vs. You', 'Zombies killed');
B('slither:best', 'Slither', 'Longest snake'); B('slither:kills', 'Slither', 'Kills'); B('bulb:total', 'Edible Light Bulb Clicker', 'Bulbs baked', 'big'); B('sketch:best', 'Sketch', 'Best height');
B('bbclassic:earned', 'Bean & Brew Classic', 'Money earned', 'money'); B('bbclassic:best', 'Bean & Brew Classic', 'Most money held', 'money'); B('ndr:best', 'Neon Dash Rebuilt', 'Best score');
B('pulse:standard', 'Pulse // Path', 'Standard (3:00)'); B('pulse:survival', 'Pulse // Path', 'Survival (3:00)'); B('pulse:mania', 'Pulse // Path', 'Mania Rush (3:00)');
B('casino:won', 'Casino', 'Chips won');
B('hub:playtime', 'Taco Games', 'Time played', 'dur'); B('hub:tacos', 'Taco Games', 'Tacos earned'); B('hub:gp', 'Taco Games', 'Goon Points', 'gp');

// Items every server must have, also on a server whose catalog was imported from the old one (40-eco setCatalog adds
// the ones it lacks). Ids here must never change: wallets keep them.
const extra = [];
const X = (k, name, r, o) => { const it = Object.assign({ id: k + ':' + name, k, n: name, r, p: PRICE[r] || 0, g: '' }, o); extra.push(it); items.push(it); };
// more pictures (2026-12-03)
[['x-pizza-cat', '🐈', 'common'], ['x-axolotl', '🦎', 'common'], ['x-cactus', '🌵', 'common'], ['x-donut', '🍩', 'common'], ['x-sushi', '🍣', 'common'],
  ['x-boba', '🧋', 'common'], ['x-dino', '🦕', 'uncommon'], ['x-shark', '🦈', 'uncommon'], ['x-owl', '🦉', 'uncommon'], ['x-panda', '🐼', 'uncommon'],
  ['x-flamingo', '🦩', 'uncommon'], ['x-sloth', '🦥', 'uncommon'], ['x-ufo', '🛸', 'rare'], ['x-volcano', '🌋', 'rare'], ['x-planet', '🪐', 'rare'],
  ['x-gamepad', '🕹️', 'rare'], ['x-ninja', '🥷', 'rare'], ['x-robot-arm', '🦾', 'epic'], ['x-crystal', '🔮', 'epic'], ['x-phoenix', '🐦‍🔥', 'epic'],
  ['x-trophy', '🏆', 'epic'], ['x-galaxy', '🌌', 'legendary'], ['x-dragon-face', '🐉', 'legendary'], ['x-golden-taco', '🌮', 'legendary']]
  .forEach(([n, e, r], i) => X('pfp', n, r, { e, c: pal[(i + 3) % pal.length], n: 'Picture ' + e }));
// titles only admins can wear (worn while they are admins; 'adm')
[['adm-admin', 'Admin'], ['adm-moderator', 'Moderator'], ['adm-staff', 'Taco Staff'], ['adm-guardian', 'Guardian']]
  .forEach(([n, label]) => X('title', n, 'secret', { n: label, p: 0, adm: 1, x: 'Admins only' }));
// Battle Pass rewards ('bp' = the season), never sold: see data/pass.js
const BP = (k, name, label, o) => X(k, name, 'epic', Object.assign({ n: label, p: 0, bp: 's1', x: 'Battle Pass: Sports' }, o));
BP('title', 'bp-baller', 'Baller');
BP('frame', 'bp-baseball', 'Baseball', { c: ['#ffffff', '#d62828'], st: 'double' });
BP('banner', 'bp-bowling-lane', 'Bowling Lane', { c: ['#c8893e', '#f4d28a', '#7a4a1c'] });
BP('pet', 'bp-helmet', 'Helmet', { e: '🪖' });
BP('music', 'batterup', 'Batter Up');
BP('bubble', 'bp-hockey-arena', 'Hockey Arena', { c: ['#e8f4ff', '#1d4ed8'] });
BP('skin', 'bp-usa', 'USA Colors', { c: ['#b22234', '#3c3b6e'], pat: 'stripe', g: 'Games: Blocky Shooter' });
BP('avatar', 'football', 'Football Player', { e: '🏈', g: 'Games: Blocky Shooter' });
BP('pfp', 'bp-basketball', 'Basketball', { e: '🏀', c: ['#ff8c1a', '#7a3300'] });

const prices = { crate: 6, giftMax: 20, chipsPerGoon: 100 };
module.exports = { items, boards, prices, extra };
