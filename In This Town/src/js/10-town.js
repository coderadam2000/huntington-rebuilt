// ==========================================
// IN THIS TOWN - 50 tiny towns, each with one strange rule. Play by the rule or get run out of town.
// An arena engine: spawners (what appears and how it moves), a goal, and modifiers (how the town bends you).
// A few towns are talk towns: answer the mayor the town's way.
// Save (synced, prefix taco): taco.town.v1 = { v, st: { townIndex: stars 1..3 }, mute }
// Debug hook: window.__town
// ==========================================
const KEY = 'taco.town.v1';
let SV = { v: 1, st: {}, mute: 0 };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; SV = Object.assign(SV, o); SV.st = SV.st || {}; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SV)); } catch (e) {} };
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const pick = (a, R = Math.random) => Array.isArray(a) ? a[R() * a.length | 0] : a;

// ---------- the towns ----------
// s: spawners { e, m: sky|rise|side|pop|static|wander|chase|stomp|echo|color|shy, k: good|bad|npc, rate, n, spd, r, life }
// g: goal { collect } { survive } { cross } { order } { find } { deliver, cap, src, dst } { score } { quiz }
// m: modifiers rev revY ice dark wind music giant tiny fast slow mirror flip spin bounce blink hiccup shrink trail tiptoe twin sneeze
const TOWNS = [
    { n: 'Pennyfall', r: 'it rains coins.', g: { collect: 15 }, t: 30, s: [{ e: '🪙', m: 'sky', rate: 1.6 }, { e: '🌂', m: 'sky', k: 'bad', rate: .45, spd: 200 }], o: "Everyone in Pennyfall is rich. Nobody can afford a roof." },
    { n: 'Piano Hill', r: 'pianos fall from the sky every afternoon.', g: { survive: 25 }, s: [{ e: '🎹', m: 'stomp', rate: 1.3, r: 46 }], o: "The town band is very good, and very flat." },
    { n: 'Backwardsville', r: 'everything is backwards. Even your feet.', g: { collect: 10 }, s: [{ e: '🍎', m: 'pop', rate: .9, life: 6 }], m: ['rev'], o: "!yad ecin a evaH" },
    { n: 'Slipton', r: 'the roads are made of ice.', g: { collect: 10 }, s: [{ e: '🧤', m: 'pop', rate: .8, life: 6 }, { e: '⛄', m: 'static', k: 'bad', n: 6 }], m: ['ice'], o: "The mayor arrives at work three hours early and two miles late." },
    { n: "Liars' Hollow", r: 'everybody lies. Always.', g: { quiz: [["Is the sun hot?", ["Yes", "No"], 1], ["Do fish live in water?", ["Of course", "Never"], 1], ["Are you lying right now?", ["Yes", "No"], 1], ["Is this a nice town?", ["Terrible", "Lovely"], 0], ["Will you come back?", ["Never!", "Definitely"], 0]] }, o: "\"We hated having you,\" says the mayor, waving warmly." },
    { n: 'Quackton', r: 'ducks have the right of way.', g: { cross: 5 }, s: [{ e: '🦆', m: 'side', k: 'bad', rate: 2.2, spd: 150 }], o: "Nobody in Quackton has ever been on time." },
    { n: 'Nighttown', r: 'the streetlights were never invented.', g: { collect: 8 }, s: [{ e: '🔑', m: 'static', n: 8 }, { e: '🦇', m: 'wander', k: 'bad', n: 3, spd: 90 }], m: ['dark'], t: 45, o: "Everyone in Nighttown owns 40 spare keys." },
    { n: 'Gustbury', r: 'the wind never, ever stops.', g: { collect: 12 }, s: [{ e: '🪁', m: 'pop', rate: 1, life: 5 }, { e: '🗑️', m: 'side', k: 'bad', rate: .5, spd: 220 }], m: ['wind'], o: "All the hats in Gustbury are in the next town over." },
    { n: 'Freeze Falls', r: 'you may only move while the music plays.', g: { collect: 10 }, s: [{ e: '🍬', m: 'pop', rate: .9, life: 7 }], m: ['music'], t: 45, o: "The town DJ is the most powerful person in Freeze Falls." },
    { n: 'Tiny Creek', r: 'everyone is the size of an ant.', g: { collect: 12 }, s: [{ e: '🍞', m: 'pop', rate: 1, life: 6, r: 12 }, { e: '👟', m: 'stomp', k: 'bad', rate: .9, r: 70 }], m: ['tiny'], o: "One cookie feeds Tiny Creek for a year." },
    { n: 'Bigfoot Bay', r: 'everyone is enormous.', g: { collect: 10 }, s: [{ e: '🐚', m: 'pop', rate: .8, life: 7 }, { e: '🦀', m: 'wander', k: 'bad', n: 5, spd: 70 }], m: ['giant'], o: "The beach in Bigfoot Bay is one grain of sand." },
    { n: 'Chaseworth', r: 'the dogs love you. Too much.', g: { survive: 25 }, s: [{ e: '🐕', m: 'chase', k: 'bad', n: 1, rate: .12, spd: 150 }], o: "You leave covered in fur and happiness." },
    { n: 'Pie Town', r: 'everybody throws pies at strangers.', g: { survive: 25 }, s: [{ e: '🥧', m: 'side', k: 'bad', rate: 2.4, spd: 300 }], o: "Welcome gifts in Pie Town are delicious and sudden." },
    { n: 'Spellwick', r: "you must spell the town's name before you speak.", g: { order: 'SPELLWICK' }, s: [{ m: 'pop', rate: 1.4, life: 5 }], t: 45, o: "Conversations in Spellwick take about a week." },
    { n: 'Countdown', r: 'everyone counts everything, in order.', g: { order: '123456789' }, s: [{ m: 'pop', rate: 1.5, life: 5 }], t: 45, o: "Countdown has 1 bakery, 2 banks, 3 hats, 4 dogs, and so on." },
    { n: 'Grumpton', r: 'nobody likes being touched. Deliver the mail anyway.', g: { collect: 10 }, s: [{ e: '📨', m: 'pop', rate: .9, life: 6 }, { e: '😠', m: 'wander', k: 'bad', n: 7, spd: 80 }], o: "\"Thanks,\" says nobody in Grumpton. They mean it, though." },
    { n: 'Mirrorvale', r: 'everything is reflected, left to right.', g: { collect: 10 }, s: [{ e: '🎈', m: 'pop', rate: .9, life: 6 }, { e: '🌵', m: 'static', k: 'bad', n: 6 }], m: ['mirror'], o: "The town sign says ELAVRORRIM. It took years to paint." },
    { n: 'Sneezeby', r: 'everybody sneezes at once, every few seconds.', g: { collect: 10 }, s: [{ e: '🧻', m: 'pop', rate: .9, life: 6 }, { e: '🌵', m: 'static', k: 'bad', n: 5 }], m: ['sneeze'], o: "Bless you. And you. And you." },
    { n: 'Shadowmere', r: 'your shadow copies you two seconds late, and it bites.', g: { collect: 12 }, s: [{ e: '🫐', m: 'pop', rate: 1, life: 6 }, { m: 'echo', k: 'bad' }], o: "Nobody in Shadowmere ever walks in circles." },
    { n: 'Vegville', r: 'only vegetables are allowed.', g: { collect: 15 }, s: [{ e: ['🥕', '🥦', '🌽', '🍅'], m: 'sky', rate: 1.4 }, { e: ['🍔', '🍩', '🍕', '🍟'], m: 'sky', k: 'bad', rate: 1, spd: 180 }], o: "The Vegville burger is a carrot in a hat." },
    { n: 'Sockton', r: 'the laundry flies away every Monday.', g: { collect: 15 }, s: [{ e: '🧦', m: 'sky', rate: 1.5, spd: 120 }, { e: '🧺', m: 'side', k: 'bad', rate: .8, spd: 230 }], o: "Nobody in Sockton has a matching pair." },
    { n: 'Bubbleburg', r: 'everything floats up, eventually.', g: { collect: 15 }, s: [{ e: '🫧', m: 'rise', rate: 1.6, spd: 110 }, { e: '📌', m: 'rise', k: 'bad', rate: .6, spd: 170 }], o: "The Bubbleburg roof repair business is booming." },
    { n: 'Hushby', r: 'nobody makes a sound. Ever.', g: { collect: 10 }, s: [{ e: '🥄', m: 'static', n: 10 }, { e: '🧸', m: 'static', k: 'bad', n: 9 }], t: 40, o: "The squeakiest thing in Hushby is a whisper." },
    { n: 'Lava Lane', r: 'the floor really is lava. Sometimes.', g: { collect: 10 }, s: [{ e: '💎', m: 'pop', rate: .9, life: 6 }, { e: '🔥', m: 'stomp', k: 'bad', rate: 1.2, r: 75, life: 1.4 }], o: "Lava Lane shoes are very, very thick." },
    { n: 'Speedwell', r: 'everyone is in a terrible hurry.', g: { collect: 25 }, s: [{ e: '☕', m: 'pop', rate: 2, life: 1.8 }], m: ['fast'], t: 25, o: "Speedwell was founded on a Tuesday and finished by lunch." },
    { n: 'Snailton', r: 'the Snail is coming. It is slow. It never stops.', g: { survive: 35 }, s: [{ e: '🐌', m: 'chase', k: 'bad', n: 1, spd: 70, grow: 4 }], m: ['shrink'], o: "Snailton has no exits, only very long goodbyes." },
    { n: 'Magnetfield', r: 'everything metal is drawn to you.', g: { collect: 12 }, s: [{ e: '🧲', m: 'pop', rate: .9, life: 6 }, { e: ['🍴', '🔩', '🥫'], m: 'chase', k: 'bad', rate: .6, spd: 110, life: 7 }], o: "Fridges in Magnetfield are covered in townspeople." },
    { n: 'Blinkton', r: 'everyone teleports every four seconds.', g: { collect: 12 }, s: [{ e: '⭐', m: 'pop', rate: 1, life: 6 }, { e: '💣', m: 'static', k: 'bad', n: 7 }], m: ['blink'], o: "In Blinkton, \"see you later\" is a promise nobody can keep." },
    { n: 'Upside', r: 'the whole town is upside down.', g: { collect: 10 }, s: [{ e: '🍒', m: 'pop', rate: .9, life: 6 }, { e: '🐝', m: 'wander', k: 'bad', n: 4, spd: 100 }], m: ['flip'], o: "In Upside, the sky is the floor and the floor is lovely." },
    { n: 'Spin City', r: 'the town slowly turns, all day long.', g: { collect: 10 }, s: [{ e: '🍩', m: 'pop', rate: .9, life: 6 }, { e: '🌵', m: 'static', k: 'bad', n: 5 }], m: ['spin'], o: "Nobody in Spin City has ever found north." },
    { n: 'Bounceborough', r: 'the streets are trampolines. Nobody stops.', g: { collect: 12 }, s: [{ e: '🍪', m: 'pop', rate: 1, life: 6 }, { e: '🌵', m: 'static', k: 'bad', n: 5 }], m: ['bounce'], o: "Bounceborough has the tallest kids in the county." },
    { n: 'Grinbury', r: 'everyone smiles all day, except the mayor.', g: { find: 5, decoys: ['😀', '😃', '😄', '😁', '😊', '🙂'], target: '😐' }, o: "The mayor is secretly very happy you visited." },
    { n: 'Hiccup Hollow', r: 'everybody has the hiccups.', g: { collect: 10 }, s: [{ e: '🥛', m: 'pop', rate: .9, life: 6 }, { e: '🌵', m: 'static', k: 'bad', n: 6 }], m: ['hiccup'], o: "Hic. Thank you for visiting. Hic." },
    { n: 'Cloudtop', r: 'the town is on a cloud, and the edges are melting.', g: { collect: 10 }, s: [{ e: '🌈', m: 'pop', rate: 1, life: 6 }], m: ['shrink'], t: 30, o: "Cloudtop gets a little smaller every year. And bigger when it rains." },
    { n: 'Glueville', r: 'everything is sticky, especially your footprints.', g: { collect: 10 }, s: [{ e: '🍯', m: 'pop', rate: 1, life: 7 }], m: ['trail'], o: "Glueville's welcome mat has never let anyone leave." },
    { n: 'Snoozeville', r: 'everyone is asleep. Do not wake them.', g: { collect: 8 }, s: [{ e: '🍪', m: 'static', n: 8 }, { e: '😴', m: 'static', k: 'bad', n: 6 }], m: ['tiptoe'], t: 50, o: "Snoozeville's alarm clock is a strongly worded letter." },
    { n: 'Pigeonford', r: 'the pigeons run the town. Keep them fed.', g: { deliver: 8, cap: 3, src: '🥖', dst: 'npc' }, s: [{ e: '🐦', m: 'wander', k: 'npc', n: 5, spd: 90 }], t: 45, o: "The mayor of Pigeonford is a pigeon named Gerald." },
    { n: 'Boxmouth', r: 'the houses move around. The mail must still arrive.', g: { deliver: 8, cap: 2, src: '📦', dst: 'npc' }, s: [{ e: '🏠', m: 'wander', k: 'npc', n: 3, spd: 60, r: 26 }, { e: '🐕', m: 'wander', k: 'bad', n: 2, spd: 110 }], t: 50, o: "In Boxmouth your address changes hourly." },
    { n: 'Tick Tock', r: 'time is always running out.', g: { score: 20 }, s: [{ e: '⏰', m: 'pop', rate: 1.1, life: 4 }], o: "Tick Tock's clocks are all fast, just in case." },
    { n: 'Greedmore', r: 'you can only carry three things at a time.', g: { deliver: 15, cap: 3, src: null, dst: '🏦' }, s: [{ e: '💰', m: 'pop', rate: 1.3, life: 6 }, { e: '🦝', m: 'wander', k: 'bad', n: 3, spd: 110 }], t: 50, o: "The Greedmore bank is very full and very small." },
    { n: 'Hueston', r: 'you may only touch your own colour, and your colour keeps changing.', g: { collect: 12 }, s: [{ m: 'color', rate: 1.6, life: 5 }], m: ['hue'], t: 40, o: "Hueston's paint shop is the richest in the world." },
    { n: 'Twinsville', r: 'everyone has a twin who copies them, mirrored.', g: { collect: 14 }, s: [{ e: '🍓', m: 'pop', rate: 1.1, life: 6 }, { e: '🌵', m: 'static', k: 'bad', n: 6 }], m: ['twin'], o: "Twinsville has one school, mirrored, also in Twinsville." },
    { n: 'Rush Hour', r: 'it is always rush hour.', g: { cross: 6 }, s: [{ e: ['🚗', '🚕', '🚙', '🚌'], m: 'side', k: 'bad', rate: 3, spd: 280 }], t: 50, o: "Everyone in Rush Hour lives in their car." },
    { n: 'Ghostwick', r: 'the ghosts only move when you do.', g: { collect: 10 }, s: [{ e: '🕯️', m: 'pop', rate: .8, life: 8 }, { e: '👻', m: 'shy', k: 'bad', n: 3, spd: 150 }], o: "The Ghostwick haunted house is just a house that is shy." },
    { n: 'Rhymington', r: 'everyone must answer in rhyme.', g: { quiz: [["Hello there, how are you?", ["Fine, thanks.", "Feeling new, how about you?", "Hello."], 1], ["What would you like to eat?", ["Something sweet!", "A sandwich.", "Not hungry."], 0], ["Where are you going today?", ["To the shops.", "Far away, I cannot stay!", "Home."], 1], ["Do you like our little town?", ["It's okay.", "Yes!", "Best around, I won't frown!"], 2], ["Goodbye, friend, see you soon!", ["Bye!", "Off I go, beneath the moon!", "See you."], 1]] }, o: "The Rhymington mayor waves and says: \"Do stay! Or go away!\"" },
    { n: 'Literal Falls', r: 'everyone takes everything literally.', g: { quiz: [["Can you give me a hand?", ["Sure, what do you need?", "Here is a glove-shaped hand. 🧤"], 1], ["Break a leg on stage tonight!", ["Thanks!", "I'd rather not. Legs are useful."], 1], ["It's raining cats and dogs!", ["Grab an umbrella.", "Quick, catch the puppies!"], 1], ["Can you keep an eye on my bag?", ["*places an eye on the bag*", "Sure thing."], 0], ["Hop on the bus!", ["*climbs aboard*", "*hops on the roof*"], 1]] }, o: "Literal Falls is a waterfall. Exactly as advertised." },
    { n: 'Askwith', r: 'every answer must be a question.', g: { quiz: [["What's your name?", ["Who's asking?", "It's Sam.", "No name."], 0], ["Lovely weather today!", ["Isn't it?", "It is.", "Nope."], 0], ["Where do you live?", ["Far away.", "Why do you want to know?", "Here."], 1], ["Would you like some tea?", ["Is there cake too?", "Yes, please.", "No."], 0], ["Leaving so soon?", ["Yes, sorry.", "Bye.", "Is it soon, though?"], 2]] }, o: "Was it a good visit? Who can say?" },
    { n: 'Gravity Gulch', r: 'things fall up.', g: { collect: 15 }, s: [{ e: ['🍎', '🍐'], m: 'rise', rate: 1.6, spd: 140 }, { e: '⚓', m: 'rise', k: 'bad', rate: .8, spd: 200 }], m: ['revY'], o: "Gravity Gulch keeps its pets on very short leashes." },
    { n: 'Balloonia', r: 'you are a balloon. Avoid sharp things.', g: { survive: 30 }, s: [{ e: '📌', m: 'chase', k: 'bad', rate: .28, spd: 95, life: 8 }, { e: '🌵', m: 'side', k: 'bad', rate: .6, spd: 150 }], m: ['wind'], o: "Balloonia has never had a successful birthday party." },
    { n: 'Taco Town', r: 'every rule of every town is true at once.', g: { collect: 12 }, s: [{ e: '🌮', m: 'pop', rate: 1, life: 6 }, { e: '🐕', m: 'chase', k: 'bad', n: 1, spd: 110 }, { e: '🎹', m: 'stomp', k: 'bad', rate: .5, r: 46 }], m: ['rev', 'dark', 'sneeze'], t: 50, o: "You are now the mayor of Taco Town. Congratulations. Good luck." }
];
const NAME_POP = i => 40 + ((i * 7919) % 9000);

// ---------- state ----------
const cv = $('cv'), ctx = cv.getContext('2d');
const W = 960, H = 540;
let SC = 1, OX = 0, OY = 0, DPR = 1;
function resize() { DPR = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * DPR; cv.height = innerHeight * DPR; SC = Math.min(innerWidth / W, innerHeight / H); OX = (innerWidth - W * SC) / 2; OY = (innerHeight - H * SC) / 2; }
addEventListener('resize', resize); resize();
const S = { mode: 'map', i: 0, town: null, t: 0, left: 0, got: 0, hits: 0, ents: [], zones: [], parts: [], trail: [], hist: [], carry: 0, step: 0, need: 0, music: { on: true, t: 2 }, noise: 0, hue: 0, hueT: 5, sneezeT: 4, blinkT: 4, hicT: 3, hop: 0, inv: 0, arena: 1, quiz: null, deco: [], res: null, wind: { a: 0 } };
const P = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 16, face: 1 };
const K = {}; let PTR = null;
const COLORS = ['#ef4444', '#3b82f6', '#22c55e'];

// ---------- sound ----------
let AC = null;
function snd(f, d = .08, type = 'square', vol = .05, f2) {
    if (SV.mute) return;
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
        o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
        o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d); } catch (e) {}
}

// ---------- towns ----------
const has = m => !!(S.town && S.town.m && S.town.m.includes(m));
function goalText(T) {
    const g = T.g;
    if (g.collect) { const e = (T.s || []).find(s => (s.k || 'good') === 'good'); return e && e.m === 'color' ? `Collect ${g.collect} dots of your own colour` : `Collect ${g.collect} ${e ? [].concat(e.e).join(' ') : ''}`; }
    if (g.survive) return `Survive ${g.survive} seconds`;
    if (g.cross) return `Cross the street ${g.cross} times (touch the far pavement, then come back)`;
    if (g.order) return `Collect ${g.order.split('').join(' ')} in order. The wrong one hurts.`;
    if (g.find) return `Find the mayor ${g.target} ${g.find} times. Don't bother the others.`;
    if (g.deliver) return g.src ? `Pick up ${g.src} at the shop and bring ${g.deliver} to the ${T.s[0].e}` : `Bank ${g.deliver} ${T.s[0].e} at the ${g.dst}. You can carry ${g.cap}.`;
    if (g.score) return `Grab ${g.score} ${T.s[0].e}. Each one adds 2 seconds.`;
    if (g.quiz) return 'Answer the mayor the town way (4 of 5 right).';
    return '';
}
function rnd(a, b) { return a + Math.random() * (b - a); }
function spot(minD = 140, sep = 0) { for (let k = 0; k < 40; k++) { const x = rnd(50, W - 50), y = rnd(80, H - 50); if (Math.hypot(x - P.x, y - P.y) > minD && inArena(x, y, 20) && (!sep || S.ents.every(e => Math.hypot(e.x - x, e.y - y) > sep))) return { x, y }; } return { x: rnd(50, W - 50), y: rnd(80, H - 50) }; }
function inArena(x, y, pad = 0) { if (!has('shrink')) return true; const R = arenaR(); return Math.hypot(x - W / 2, y - H / 2) < R - pad; }
const arenaR = () => 80 + 470 * S.arena;

function startTown(i) {
    const T = TOWNS[i]; S.i = i; S.town = T; S.mode = 'card'; S.res = null; ui();
}
function begin() {
    const T = S.town, g = T.g;
    if (g.quiz) { S.mode = 'quiz'; S.quiz = { i: 0, right: 0, lock: 0 }; ui(); return; }
    Object.assign(S, { t: 0, got: 0, hits: 0, ents: [], zones: [], parts: [], trail: [], hist: [], carry: 0, step: 0, noise: 0, hue: 0, hueT: 5, sneezeT: 4, blinkT: 4, hicT: 2.5, hop: 0, inv: 1, arena: 1, music: { on: true, t: 3 }, spawnT: {}, wind: { a: Math.random() * 6 }, ready: .9 });
    Object.assign(P, { x: W / 2, y: H / 2 + 120, vx: 0, vy: 0, r: has('giant') ? 40 : has('tiny') ? 9 : 16 });
    S.left = g.score ? 8 : g.survive ? g.survive : (T.t || 35);
    if (g.cross) { S.zones.push({ k: 'top', y0: 0, y1: 90 }, { k: 'bot', y0: H - 90, y1: H }); P.y = H - 45; S.need = 'top'; }
    if (g.deliver) { if (g.src) S.zones.push({ k: 'src', e: g.src, x: 70, y: H / 2, r: 44 }); if (g.dst && g.dst !== 'npc') S.zones.push({ k: 'dst', e: g.dst, x: W - 70, y: H / 2, r: 44 }); }
    if (g.find) findRound();
    for (const s of T.s || []) { if (s.n) for (let k = 0; k < s.n; k++) spawn(s); }
    // town look
    const R = rng(i2seed(S.i)); S.deco = [];
    const HOUSES = ['🏠', '🏡', '🏪', '🏫', '⛪', '🏦', '🌳', '🌲', '🏬', '🏥'];
    for (let k = 0; k < 18; k++) S.deco.push({ e: HOUSES[R() * HOUSES.length | 0], x: R() * W, y: R() < .5 ? R() * 40 + 10 : H - R() * 30 - 10, s: 22 + R() * 14 });
    S.ground = ['#a3e635', '#86efac', '#fde68a', '#bae6fd', '#d9f99d', '#fecdd3', '#ddd6fe', '#fed7aa'][S.i % 8];
    S.mode = 'play'; ui();
}
const i2seed = i => i * 2654435761 + 17;
function findRound() {
    const g = S.town.g; S.ents = S.ents.filter(e => e.k !== 'find' && e.k !== 'decoy');
    for (let k = 0; k < 16; k++) { const p = spot(60); S.ents.push({ e: pick(g.decoys), k: 'decoy', x: p.x, y: p.y, r: 18, vx: rnd(-30, 30), vy: rnd(-30, 30), m: 'wander', spd: 30 + S.got * 10 }); }
    const p = spot(160); S.ents.push({ e: g.target, k: 'find', x: p.x, y: p.y, r: 18, vx: rnd(-30, 30), vy: rnd(-30, 30), m: 'wander', spd: 30 + S.got * 10 });
}
function spawn(s) {
    const k = s.k || 'good', r = s.r || 18, spd = s.spd || 160, e = { e: pick(s.e), k, m: s.m, r, spd, t: 0, life: s.life || 0, src: s };
    if (s.m === 'sky') Object.assign(e, { x: rnd(30, W - 30), y: -20, vx: 0, vy: spd * rnd(.8, 1.2) });
    else if (s.m === 'rise') Object.assign(e, { x: rnd(30, W - 30), y: H + 20, vx: 0, vy: -spd * rnd(.8, 1.2) });
    else if (s.m === 'side') { const L = Math.random() < .5, lanes = S.town.g.cross ? rnd(110, H - 110) : rnd(70, H - 30); Object.assign(e, { x: L ? -30 : W + 30, y: lanes, vx: (L ? 1 : -1) * spd * rnd(.8, 1.25), vy: 0 }); }
    else if (s.m === 'pop' || s.m === 'color' || s.m === 'static') { const p = s.m === 'static' ? spot(110, 75) : spot(90, 40); Object.assign(e, { x: p.x, y: p.y, vx: 0, vy: 0, life: s.m === 'static' ? 0 : (s.life || 4) });
        if (s.m === 'color') { e.c = Math.random() < .45 ? S.hue : (Math.random() * 3 | 0); e.e = null; }
        if (S.town.g.order) { const seq = S.town.g.order, nx = seq[S.step] || seq[0]; e.e = null; e.ch = Math.random() < .42 ? nx : seq[Math.random() * seq.length | 0]; } }
    else if (s.m === 'wander' || s.m === 'shy') { const p = spot(150); const a = Math.random() * 6.28; Object.assign(e, { x: p.x, y: p.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd }); }
    else if (s.m === 'chase') { const a = Math.random() * 6.28; Object.assign(e, { x: W / 2 + Math.cos(a) * 560, y: H / 2 + Math.sin(a) * 340, vx: 0, vy: 0 }); e.x = clamp(e.x, -20, W + 20); e.y = clamp(e.y, -20, H + 20); }
    else if (s.m === 'stomp') { const near = Math.random() < .6; const p = near ? { x: clamp(P.x + rnd(-120, 120), 30, W - 30), y: clamp(P.y + rnd(-100, 100), 60, H - 30) } : spot(0);
        Object.assign(e, { x: p.x, y: p.y, vx: 0, vy: 0, r: s.r || 50, warn: 1.1, life: s.life || .5, k: 'stomp' }); }
    else if (s.m === 'echo') Object.assign(e, { x: P.x, y: P.y, vx: 0, vy: 0, r: P.r, e: '👤' });
    S.ents.push(e); return e;
}

// ---------- play ----------
function input() {
    if (S.bot) return S.bot;
    let x = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), y = (K.ArrowDown || K.KeyS ? 1 : 0) - (K.ArrowUp || K.KeyW ? 1 : 0);
    if (PTR) { const wx = (PTR.x - OX) / SC, wy = (PTR.y - OY) / SC; let dx = wx - P.x, dy = wy - P.y;
        if (has('mirror')) dx = (W - wx) - P.x; if (has('flip')) dy = (H - wy) - P.y;
        const d = Math.hypot(dx, dy); if (d > 8) { x = dx / d; y = dy / d; } }
    if (has('spin')) { const a = -S.t * .35, c = Math.cos(a), s = Math.sin(a); [x, y] = [x * c - y * s, x * s + y * c]; }
    if (has('rev')) x = -x;
    if (has('revY')) y = -y;
    const d = Math.hypot(x, y); return d > 1 ? { x: x / d, y: y / d } : { x, y };
}
function hit(why) {
    if (S.inv > 0 || S.hop > 0) return;
    S.hits++; S.inv = 1.1; snd(160, .25, 'sawtooth', .06, 60);
    for (let i = 0; i < 10; i++) S.parts.push({ x: P.x, y: P.y, vx: rnd(-200, 200), vy: rnd(-200, 200), t: .5, c: '#ef4444' });
    if (S.hits >= 3) end(false, why);
}
function good(e) {
    S.got++; snd(700 + S.got * 20, .1, 'triangle', .06, 1100);
    for (let i = 0; i < 8; i++) S.parts.push({ x: e.x, y: e.y, vx: rnd(-160, 160), vy: rnd(-160, 160), t: .4, c: '#fde047' });
}
function end(win, why) {
    if (S.mode !== 'play' && S.mode !== 'quiz') return;
    const stars = win ? Math.max(1, 3 - S.hits) : 0;
    if (win) { SV.st[S.i] = Math.max(SV.st[S.i] || 0, stars); save(); snd(523, .5, 'sine', .08); setTimeout(() => snd(784, .6, 'sine', .08), 160); }
    S.res = { win, stars, why }; S.mode = 'result'; ui();
}
function step(dt) {
    const T = S.town, g = T.g;
    S.t += dt;
    if (S.ready > 0) { S.ready -= dt; return; }
    S.inv -= dt; S.hop -= dt;
    // timers
    if (g.survive) { S.left -= dt; if (S.left <= 0) return end(true); }
    else { S.left -= dt; if (S.left <= 0) return end(false, 'Time ran out.'); }
    // modifiers
    if (has('music')) { S.music.t -= dt; if (S.music.t <= 0) { S.music.on = !S.music.on; S.music.t = S.music.on ? rnd(2, 4) : rnd(1.4, 2.6); S.music.grace = .35; snd(S.music.on ? 660 : 220, .15, 'square', .05); } S.music.grace -= dt; }
    if (has('hue')) { S.hueT -= dt; if (S.hueT <= 0) { S.hue = (S.hue + 1 + (Math.random() * 2 | 0)) % 3; S.hueT = 5; snd(500, .2, 'sine', .05, 800); } }
    if (has('shrink')) S.arena = Math.max(.25, 1 - S.t / ((g.survive || T.t || 35) * 1.2));
    let spd = 260 * (has('fast') ? 1.7 : 1) * (has('slow') ? .5 : 1) * (has('giant') ? .85 : 1);
    const I = input();
    if (has('bounce')) {
        const cur = Math.hypot(P.vx, P.vy) || 1; let a = Math.atan2(P.vy, P.vx);
        if (cur < 10) { a = -Math.PI / 2; }
        if (I.x || I.y) { const ta = Math.atan2(I.y, I.x); let d = ta - a; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; a += clamp(d, -5 * dt, 5 * dt); }
        P.vx = Math.cos(a) * 300; P.vy = Math.sin(a) * 300;
    } else {
        const acc = has('ice') ? 380 : 2400, tx = I.x * spd, ty = I.y * spd;
        const dvx = tx - P.vx, dvy = ty - P.vy, dl = Math.hypot(dvx, dvy), mx = acc * dt;
        if (dl <= mx) { P.vx = tx; P.vy = ty; } else { P.vx += dvx / dl * mx; P.vy += dvy / dl * mx; }
    }
    if (has('wind')) { S.wind.a += dt * .3; P.x += Math.cos(S.wind.a) * 120 * dt; P.y += Math.sin(S.wind.a) * 70 * dt; }
    if (has('sneeze')) { S.sneezeT -= dt; if (S.sneezeT <= 0) { const a = Math.random() * 6.28; P.vx += Math.cos(a) * 900; P.vy += Math.sin(a) * 900; S.sneezeT = rnd(3.5, 5.5); snd(300, .3, 'sawtooth', .06, 900); S.achoo = .8; } S.achoo -= dt; }
    if (has('blink')) { S.blinkT -= dt; if (S.blinkT <= 0) { const p = spot(120); for (let i = 0; i < 10; i++) S.parts.push({ x: P.x, y: P.y, vx: rnd(-150, 150), vy: rnd(-150, 150), t: .4, c: '#a78bfa' }); P.x = p.x; P.y = p.y; S.blinkT = 4; S.inv = Math.max(S.inv, .4); snd(900, .15, 'sine', .05, 300); } }
    if (has('hiccup')) { S.hicT -= dt; if (S.hicT <= 0) { S.hop = .35; S.hicT = rnd(1.6, 3.2); const d = Math.hypot(P.vx, P.vy) || 1; P.x += P.vx / d * 70; P.y += P.vy / d * 70; snd(800, .08, 'square', .05, 1200); } }
    if (has('music') && !S.music.on && S.music.grace <= 0 && Math.hypot(P.vx, P.vy) > 40) hit('You moved without music.');
    if (has('tiptoe')) { S.noise += Math.hypot(P.vx, P.vy) / spd * dt * .55 - dt * .3; S.noise = Math.max(0, S.noise); if (S.noise >= 1) { S.noise = .3; hit('You woke someone up!'); for (const e of S.ents) if (e.e === '😴') e.e = '😠'; setTimeout(() => S.ents.forEach(e => { if (e.e === '😠') e.e = '😴'; }), 1500); } }
    P.x += P.vx * dt; P.y += P.vy * dt;
    if (P.vx) P.face = Math.sign(P.vx);
    // bounds
    if (has('bounce')) { if (P.x < P.r || P.x > W - P.r) P.vx = -P.vx; if (P.y < P.r || P.y > H - P.r) P.vy = -P.vy; }
    P.x = clamp(P.x, P.r, W - P.r); P.y = clamp(P.y, P.r, H - P.r);
    if (has('shrink')) { const R = arenaR() - P.r, dx = P.x - W / 2, dy = P.y - H / 2, d = Math.hypot(dx, dy); if (d > R) { P.x = W / 2 + dx / d * R; P.y = H / 2 + dy / d * R; } }
    // history (echo) and sticky trail
    S.hist.push({ x: P.x, y: P.y, t: S.t }); while (S.hist.length && S.hist[0].t < S.t - 2.2) S.hist.shift();
    if (has('trail')) { const l = S.trail[S.trail.length - 1]; if (!l || Math.hypot(l.x - P.x, l.y - P.y) > 10) S.trail.push({ x: P.x, y: P.y, t: S.t }); while (S.trail.length && S.trail[0].t < S.t - 6) S.trail.shift();
        for (const p of S.trail) if (S.t - p.t > .7 && Math.hypot(p.x - P.x, p.y - P.y) < P.r + 4) { hit('You got stuck in your own footprints.'); break; } }
    // spawners
    for (const [si, s] of (T.s || []).entries()) {
        if (!s.rate || s.m === 'static') continue;
        const ramp = 1 + S.t / 40;
        S.spawnT[si] = (S.spawnT[si] || rnd(0, .5)) - dt * ramp;
        if (S.spawnT[si] <= 0) { S.spawnT[si] = 1 / s.rate; spawn(s); }
    }
    // entities
    const tw = has('twin') ? { x: W - P.x, y: P.y, r: P.r } : null;
    for (let i = S.ents.length - 1; i >= 0; i--) {
        const e = S.ents[i]; e.t += dt;
        if (e.m === 'chase') { const a = Math.atan2(P.y - e.y, P.x - e.x), sp = e.spd * (1 + (e.src.grow ? S.t / e.src.grow * .1 : 0)); e.vx += (Math.cos(a) * sp - e.vx) * Math.min(1, dt * 2.2); e.vy += (Math.sin(a) * sp - e.vy) * Math.min(1, dt * 2.2); }
        if (e.m === 'shy') { const mv = Math.hypot(P.vx, P.vy) > 30; const a = Math.atan2(P.y - e.y, P.x - e.x); e.vx = mv ? Math.cos(a) * e.spd : 0; e.vy = mv ? Math.sin(a) * e.spd : 0; }
        if (e.m === 'wander') { if (Math.random() < dt * .7) { const a = Math.random() * 6.28; e.vx = Math.cos(a) * e.spd; e.vy = Math.sin(a) * e.spd; } if (e.x < 30 || e.x > W - 30) e.vx = -Math.sign(e.x - W / 2) * Math.abs(e.vx); if (e.y < 70 || e.y > H - 30) e.vy = -Math.sign(e.y - H / 2) * Math.abs(e.vy); }
        if (e.m === 'echo') { const h = S.hist[0]; if (h && S.t - h.t >= 1.9) { e.x = h.x; e.y = h.y; e.on = 1; } }
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.m === 'stomp') { if (e.warn > 0) { e.warn -= dt; if (e.warn <= 0) snd(110, .2, 'square', .05, 60); continue; } e.life -= dt; if (e.life <= 0) { S.ents.splice(i, 1); continue; } }
        else if (e.life && e.t > e.life) { S.ents.splice(i, 1); continue; }
        if (e.x < -60 || e.x > W + 60 || e.y < -60 || e.y > H + 60) { S.ents.splice(i, 1); continue; }
        if (has('shrink') && !inArena(e.x, e.y) && e.m !== 'chase') { S.ents.splice(i, 1); continue; }
        if (e.m === 'echo' && !e.on) continue;
        if (S.hop > 0) continue;
        const near = (o) => Math.hypot(e.x - o.x, e.y - o.y) < e.r * (e.k === 'stomp' ? 1 : .8) + o.r;
        const who = near(P) ? P : (tw && near(tw) ? tw : null);
        if (!who) continue;
        if (e.k === 'bad' || e.k === 'stomp') { hit(); if (e.k !== 'stomp' && e.m !== 'echo' && e.m !== 'chase' && e.m !== 'wander' && e.m !== 'shy' && e.m !== 'static') S.ents.splice(i, 1); continue; }
        if (e.k === 'decoy') { hit('That was not the mayor.'); S.ents.splice(i, 1); continue; }
        if (e.k === 'find') { good(e); if (S.got >= g.find) return end(true); findRound(); break; }
        if (e.k === 'npc') { if (S.carry > 0 && !(e.fed > S.t)) { S.carry--; e.fed = S.t + 1; good(e); if (S.got >= g.deliver) return end(true); } continue; }
        if (e.k === 'good') {
            if (e.ch) { const want = g.order[S.step]; S.ents.splice(i, 1); if (e.ch === want) { S.step++; good(e); if (S.step >= g.order.length) return end(true); } else hit('Wrong one! You needed ' + want + '.'); continue; }
            if (e.m === 'color') { S.ents.splice(i, 1); if (e.c === S.hue) { good(e); if (S.got >= g.collect) return end(true); } else hit('Not your colour!'); continue; }
            if (g.deliver && !g.src) { if (S.carry >= g.cap) continue; S.carry++; S.ents.splice(i, 1); snd(600, .08, 'triangle', .05); continue; }
            S.ents.splice(i, 1); good(e);
            if (g.score) S.left += 2;
            if ((g.collect && S.got >= g.collect) || (g.score && S.got >= g.score)) return end(true);
        }
    }
    // zones
    for (const z of S.zones) {
        if (z.k === 'top' || z.k === 'bot') { if (S.need === z.k && P.y > z.y0 && P.y < z.y1) { S.need = z.k === 'top' ? 'bot' : 'top'; S.got++; good(P); if (S.got >= g.cross) return end(true); } }
        else if (Math.hypot(P.x - z.x, P.y - z.y) < z.r + P.r) {
            if (z.k === 'src' && S.carry < g.cap) { S.carry = g.cap; snd(600, .1, 'triangle', .05); }
            if (z.k === 'dst' && S.carry > 0) { S.got += S.carry; S.carry = 0; good(z); if (S.got >= g.deliver) return end(true); }
        }
    }
    for (let i = S.parts.length - 1; i >= 0; i--) { const p = S.parts[i]; p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t <= 0) S.parts.splice(i, 1); }
}

// ---------- quiz ----------
function answer(k) {
    const q = S.quiz, Q = S.town.g.quiz[q.i]; if (q.lock) return;
    q.lock = 1; q.pick = k; const ok = k === Q[2]; if (ok) { q.right++; snd(784, .15, 'triangle', .06); } else snd(180, .25, 'sawtooth', .05); ui();
    setTimeout(() => { q.lock = 0; q.pick = null; q.i++; if (q.i >= S.town.g.quiz.length) { S.hits = Math.max(0, 5 - q.right); S.mode = 'quiz'; if (q.right >= 4) end(true); else end(false, `Only ${q.right} of 5 the town way.`); } else ui(); }, 900);
}

// ---------- UI ----------
const UI = $('ui');
const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const cleared = () => Object.keys(SV.st).length;
const open = i => i <= cleared() + 2 || SV.st[i];
function ui() {
    const m = S.mode, T = S.town; let h = '';
    if (m === 'map') {
        const tot = Object.values(SV.st).reduce((a, b) => a + b, 0);
        h = `<div class="panel"><h1 class="title">In This Town<i>…</i></h1><div class="sub">50 towns. 50 rules. ★ ${tot} / 150 · ${cleared()} towns visited</div><div class="map">` +
            TOWNS.map((t, i) => open(i) ? `<div class="pc ${SV.st[i] ? 'done' : ''}" data-a="town" data-i="${i}"><b>${i + 1}</b>${t.n}<div class="st">${SV.st[i] ? stars(SV.st[i]) : ''}</div></div>` : `<div class="pc lock"><b>${i + 1}</b>???</div>`).join('') +
            `</div><div class="sub">Move with arrows / WASD, or hold the mouse or a finger where you want to go. <button class="btn small alt" data-a="mute">${SV.mute ? 'Sound off' : 'Sound on'}</button></div></div>`;
    } else if (m === 'card') {
        h = `<div class="panel"><div class="card"><div class="sign">${T.n}<small>pop. ${NAME_POP(S.i).toLocaleString()}</small></div><div class="rule">In this town, <span>${T.r}</span></div><div class="goal">${goalText(T)}</div>
            <div style="margin-top:14px" class="row"><button class="btn" data-a="go">Go!</button> <button class="btn alt" data-a="map">Map</button></div><div class="hint">Space to start · Esc for the map</div></div></div>`;
    } else if (m === 'quiz') {
        const q = S.quiz, Q = T.g.quiz[q.i];
        h = `<div class="panel"><div class="card"><div class="sign">${T.n}</div><div class="goal" style="margin-top:10px">In this town, ${T.r}</div><div class="quiz"><div class="q">🎩 "${Q[0]}"</div>` +
            Q[1].map((a, k) => `<button data-a="ans" data-k="${k}" class="${q.pick == null ? '' : k === Q[2] ? 'right' : k === q.pick ? 'wrong' : ''}">${a}</button>`).join('') + `</div><div class="hint">Question ${q.i + 1} of 5 · ${q.right} the town way</div></div></div>`;
    } else if (m === 'play') {
        h = `<div id="hud"><div class="pill rule">In this town, ${T.r}</div><div class="pill" id="hG"></div><div class="pill" id="hT"></div><div class="pill" id="hH"></div><div class="pill hidden" id="hX"></div></div>`;
    } else if (m === 'result') {
        const r = S.res;
        h = `<div class="panel"><div class="card"><div class="sign">${T.n}</div>` + (r.win ? `<div class="rule">The town approves!</div><div class="stars">${stars(r.stars)}</div><div class="out">${T.o}</div>
            <div class="row"><button class="btn" data-a="next">Next town</button> <button class="btn alt" data-a="again">Again</button> <button class="btn alt" data-a="map">Map</button></div>`
            : `<div class="rule">You were run out of town.</div><div class="out">${r.why || 'That is not how we do things here.'}</div><div class="row"><button class="btn" data-a="again">Try again</button> <button class="btn alt" data-a="map">Map</button></div>`) + `<div class="hint">Space: ${r.win ? 'next town' : 'try again'}</div></div></div>`;
    }
    UI.innerHTML = h;
}
UI.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'town') startTown(+b.dataset.i);
    else if (a === 'go' || a === 'again') begin();
    else if (a === 'map') { S.mode = 'map'; ui(); }
    else if (a === 'next') { if (S.i + 1 < TOWNS.length) startTown(S.i + 1); else { S.mode = 'map'; ui(); } }
    else if (a === 'ans') answer(+b.dataset.k);
    else if (a === 'mute') { SV.mute = SV.mute ? 0 : 1; save(); ui(); }
});
addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    K[e.code] = 1;
    if (e.code === 'Space' || e.code === 'Enter') { if (S.mode === 'card') begin(); else if (S.mode === 'result') { if (S.res.win && S.i + 1 < TOWNS.length) startTown(S.i + 1); else begin(); } }
    if (e.code === 'Escape') { if (S.mode !== 'map') { S.mode = 'map'; ui(); } }
    if (S.mode === 'quiz' && /^Digit[1-3]$/.test(e.code)) answer(+e.code.slice(5) - 1);
});
addEventListener('keyup', e => { K[e.code] = 0; });
addEventListener('blur', () => { for (const k in K) K[k] = 0; PTR = null; });
cv.addEventListener('pointerdown', e => { PTR = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (PTR) PTR = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => { PTR = null; }); addEventListener('pointercancel', () => { PTR = null; });

// ---------- drawing ----------
function emoji(e, x, y, s) { ctx.font = `${s}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, x, y); }
function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, innerWidth, innerHeight);
    if (!S.town || S.mode === 'map') { mapArt(); return; }
    ctx.save(); ctx.translate(OX, OY); ctx.scale(SC, SC);
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    if (has('mirror') || has('flip') || has('spin')) { ctx.translate(W / 2, H / 2); if (has('mirror')) ctx.scale(-1, 1); if (has('flip')) ctx.scale(1, -1); if (has('spin')) ctx.rotate(S.t * .35); ctx.translate(-W / 2, -H / 2); }
    ctx.fillStyle = S.ground || '#a3e635'; ctx.fillRect(-200, -200, W + 400, H + 400);
    ctx.fillStyle = 'rgba(0,0,0,.06)'; for (let x = 0; x < W; x += 48) for (let y = 0; y < H; y += 48) if ((x + y) / 48 % 2 === 0) ctx.fillRect(x, y, 48, 48);
    // roads
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(0, H / 2 - 26, W, 52); ctx.fillStyle = '#f8fafc'; for (let x = 10; x < W; x += 60) ctx.fillRect(x, H / 2 - 2, 30, 4);
    ctx.globalAlpha = .5; for (const d of S.deco) emoji(d.e, d.x, d.y, d.s); ctx.globalAlpha = 1;
    if (S.town.g.cross) { for (const z of S.zones) { ctx.fillStyle = S.need === z.k ? 'rgba(250,204,21,.55)' : 'rgba(255,255,255,.35)'; ctx.fillRect(0, z.y0, W, z.y1 - z.y0); }
        ctx.fillStyle = '#475569'; ctx.fillRect(0, 90, W, H - 180); ctx.fillStyle = '#f8fafc'; for (let y = 140; y < H - 100; y += 80) for (let x = 10; x < W; x += 60) ctx.fillRect(x, y, 30, 4); }
    if (has('shrink')) { ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.rect(-200, -200, W + 400, H + 400); ctx.arc(W / 2, H / 2, arenaR(), 0, 7, true); ctx.fill('evenodd');
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(W / 2, H / 2, arenaR(), 0, 7); ctx.stroke(); }
    for (const z of S.zones) if (z.e) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, 7); ctx.fill(); emoji(z.e, z.x, z.y, 48); }
    if (has('trail')) { for (const p of S.trail) { const age = S.t - p.t; ctx.fillStyle = age > .7 ? `rgba(180,83,9,${.7 * (1 - age / 6)})` : 'rgba(180,83,9,.2)'; ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, 7); ctx.fill(); } }
    for (const e of S.ents) drawEnt(e);
    if (has('twin')) drawPlayer(W - P.x, P.y, P.r, -P.face, .65);
    drawPlayer(P.x, P.y - (S.hop > 0 ? Math.sin(S.hop / .35 * Math.PI) * 26 : 0), P.r, P.face, 1);
    for (const p of S.parts) { ctx.globalAlpha = Math.max(0, p.t * 2); ctx.fillStyle = p.c; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); } ctx.globalAlpha = 1;
    ctx.restore();
    // overlays in screen space
    ctx.save(); ctx.translate(OX, OY); ctx.scale(SC, SC);
    if (has('dark')) { const g = ctx.createRadialGradient(sx(P.x), sy(P.y), 40, sx(P.x), sy(P.y), 150); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,6,23,.97)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (has('music')) { ctx.fillStyle = S.music.on ? 'rgba(34,197,94,.9)' : 'rgba(239,68,68,.9)'; ctx.fillRect(W / 2 - 90, H - 46, 180, 36); ctx.fillStyle = '#fff'; ctx.font = '800 20px Trebuchet MS'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(S.music.on ? '♪ MOVE ♪' : 'FREEZE!', W / 2, H - 28); }
    if (has('hue')) { ctx.fillStyle = COLORS[S.hue]; ctx.fillRect(W / 2 - 90, H - 46, 180, 36); ctx.fillStyle = '#fff'; ctx.font = '800 18px Trebuchet MS'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Your colour (' + Math.ceil(S.hueT) + ')', W / 2, H - 28); }
    if (has('tiptoe')) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(W / 2 - 100, H - 40, 200, 20); ctx.fillStyle = S.noise > .7 ? '#ef4444' : '#f59e0b'; ctx.fillRect(W / 2 - 98, H - 38, 196 * Math.min(1, S.noise), 16); ctx.fillStyle = '#0f172a'; ctx.font = '800 13px Trebuchet MS'; ctx.textAlign = 'center'; ctx.fillText('NOISE', W / 2, H - 30); }
    if (has('sneeze') && S.achoo > 0) { ctx.font = '900 64px Trebuchet MS'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 6; ctx.strokeText('ACHOO!', W / 2, H / 2 - 120); ctx.fillText('ACHOO!', W / 2, H / 2 - 120); }
    if (S.ready > 0) { ctx.font = '900 80px Trebuchet MS'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 8; ctx.strokeText('GO!', W / 2, H / 2); ctx.fillText('GO!', W / 2, H / 2); }
    ctx.restore();
}
// world point to screen point (for the dark mask under mirror/flip/spin)
function sx(x) { return has('mirror') ? W - x : x; }
function sy(y) { return has('flip') ? H - y : y; }
function drawEnt(e) {
    if (e.m === 'stomp') {
        if (e.warn > 0) { ctx.fillStyle = `rgba(0,0,0,${.15 + (1.1 - e.warn) * .35})`; ctx.beginPath(); ctx.ellipse(e.x, e.y, e.r, e.r * .6, 0, 0, 7); ctx.fill(); emoji(e.e, e.x, e.y - 40 - e.warn * 260, e.r * 1.4); }
        else { emoji(e.e, e.x, e.y - e.r * .3, e.r * 1.8); }
        return;
    }
    if (e.m === 'echo') { if (!e.on) return; ctx.globalAlpha = .7; ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill(); ctx.fillStyle = '#ef4444'; ctx.fillRect(e.x - 6, e.y - 4, 4, 4); ctx.fillRect(e.x + 2, e.y - 4, 4, 4); ctx.globalAlpha = 1; return; }
    let a = 1; if (e.life && e.m !== 'stomp') { const left = e.life - e.t; if (left < 1) a = (Math.sin(e.t * 30) > 0 ? .4 : 1); }
    ctx.globalAlpha = a;
    if (e.m === 'color') { ctx.fillStyle = COLORS[e.c]; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
    else if (e.ch) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 2, 0, 7); ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#0f172a'; ctx.font = '900 22px Trebuchet MS'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e.ch, e.x, e.y + 1); }
    else emoji(e.e, e.x, e.y, e.r * 1.9);
    if (e.k === 'npc' && S.carry > 0 && !(e.fed > S.t)) { ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6 + Math.sin(S.t * 6) * 2, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;
}
function drawPlayer(x, y, r, face, alpha) {
    if (S.inv > 0 && Math.sin(S.t * 30) > 0 && alpha === 1) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + r * .9, r * .9, r * .35, 0, 0, 7); ctx.fill();
    ctx.fillStyle = has('hue') ? COLORS[S.hue] : '#f97316'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = Math.max(2, r * .12); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + face * r * .25 - r * .22, y - r * .15, r * .24, 0, 7); ctx.arc(x + face * r * .25 + r * .22, y - r * .15, r * .24, 0, 7); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(x + face * r * .32 - r * .22, y - r * .15, r * .11, 0, 7); ctx.arc(x + face * r * .32 + r * .22, y - r * .15, r * .11, 0, 7); ctx.fill();
    ctx.fillStyle = '#1e293b'; ctx.fillRect(x - r * .8, y - r * 1.05, r * 1.6, r * .22); ctx.fillRect(x - r * .5, y - r * 1.5, r, r * .5);
    if (S.carry > 0 && alpha === 1) { const g = S.town.g; emoji(g.src || S.town.s[0].e, x + r, y - r, 18); ctx.font = '800 14px Trebuchet MS'; ctx.fillStyle = '#0f172a'; ctx.fillText('x' + S.carry, x + r + 16, y - r); }
    ctx.globalAlpha = 1;
}
function mapArt() {
    const t = S.t;
    for (let i = 0; i < 14; i++) emoji(['🏠', '🏡', '🏪', '⛪', '🌳', '🏫', '🏦'][i % 7], ((i * 173 + t * 20) % (innerWidth + 100)) - 50, innerHeight - 30 - (i % 3) * 10, 34);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (S.mode === 'play') {
        step(dt);
        if (S.mode === 'play') {
            const g = S.town.g, hG = $('hG');
            if (hG) {
                hG.textContent = g.survive ? '' : g.order ? 'Next: ' + (g.order[S.step] || '✓') + ' (' + S.step + '/' + g.order.length + ')' : g.cross ? 'Crossings ' + S.got + '/' + g.cross + (S.need === 'top' ? ' ⬆' : ' ⬇') : g.deliver ? `Delivered ${S.got}/${g.deliver} · carrying ${S.carry}` : `${S.got}/${g.collect || g.find || g.score}`;
                hG.classList.toggle('hidden', !!g.survive);
                $('hT').textContent = '⏱ ' + Math.max(0, S.left).toFixed(1); $('hT').className = 'pill ' + (g.survive ? 'ok' : S.left < 5 ? 'warn' : '');
                $('hH').textContent = '❤️'.repeat(3 - S.hits) + '🖤'.repeat(S.hits);
            }
        }
    } else S.t += dt;
    draw();
    requestAnimationFrame(frame);
}
ui(); requestAnimationFrame(frame);
window.__town = { S, P, SV, TOWNS, startTown, begin, step, end, answer, ui, K };
