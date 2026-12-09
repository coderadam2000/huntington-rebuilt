// ==========================================
// ESCAPE ROOMS - the 20 rooms (data for 10-escape.js)
// room: { id, e, n, tag, story, end, c: [top, bottom colour], items: { id: [emoji, name, description, readable text?] }, start: [items],
//         walls: [{ n, if, o: [objects] }], mix: [[itemA, itemB, action]], auto: [[condition, action]], h: [[done-condition, hint]] }
// object: { id, e, n, x, y, s, look, read, give, say, set, stay, if, if2, no, act, use: { item: action }, lock: { k, a, p, opts, col, if, no, then }, alt: [[condition, overrides]] }
// action: { if, no, say, give, take, set, read, keep, win }. A lock that opens sets <id>_open; a give sets g_<id>.
// ==========================================
const ROOMS = [
{ id: 'light', e: '🗼', n: 'Storm Signal', c: ['#1e3a5f', '#0b1626'], tag: 'A lighthouse on a stormy night. A fishing boat is heading for the rocks.',
  story: "Keeper Ada Marsh hasn't lit the lamp tonight, and the little fishing boat out in the storm is sailing blind towards the Black Tooth rocks. You were sheltering from the rain in Ada's study. The way up to the lamp room is locked. Find it, and light the lamp before it's too late.",
  end: "The great beam sweeps across the water. Out in the dark, the little boat turns hard away from the rocks. Down below, someone is knocking: Ada, soaked, back from rowing to the village for help. \"You lit it? Bless you.\"",
  items: { key: ['🗝️', 'Brass key', 'A small brass key with an anchor on it.'], note: ['📝', 'Folded note', 'A note in the keeper\'s handwriting.', "If you're reading this, the matches are where I keep my tea.\n- Ada"], stool: ['🪑', 'Stool', 'A sturdy three-legged stool.'], matches: ['🔥', 'Storm matches', 'Long matches that light in the wind.'], oil: ['🛢️', 'Oil can', 'Lamp oil, nearly full.'], cloth: ['🧽', 'Soft cloth', 'Good for polishing glass.'], chart: ['🗺️', 'Chart page', 'A torn page from a sea chart.', "Scrawled in the margin:\n\"The stair door only opens for the name of a boat in trouble, spelled backwards. Old superstition. I set it myself.\n- A.M.\""] },
  walls: [
    { n: "The keeper's desk", o: [
        { id: 'log', e: '📖', n: 'Logbook', x: 30, y: 55, read: "KEEPER'S LOG, Black Tooth Light\n\nOct 2: Fog. Lamp lit 6 pm.\nOct 3: Oiled the lamp. Put the spare key in the desk drawer. Drawer code is the old rhyme: SHIPS, then GULLS, then BUOYS. Count them, keeper, count them.\nOct 4: Storm coming. One boat still out." },
        { id: 'drawer', e: '🗄️', n: 'Desk drawer', x: 55, y: 72, lock: { k: 'digits', a: '372', p: 'A three-number lock.', then: { give: ['key', 'note'], say: 'The drawer slides open.' } }, alt: [['drawer_open', { look: 'The drawer is empty now.' }]] },
        { id: 'bottle', e: '🍾', n: 'Ship in a bottle', x: 78, y: 45, look: 'Tiny ships inside the glass. You count three.' },
        { id: 'dlamp', e: '🪔', n: 'Desk lamp', x: 14, y: 40, look: 'An old desk lamp. The bulb died years ago.' }] },
    { n: 'The window', o: [
        { id: 'window', e: '🪟', n: 'Window', x: 50, y: 40, s: 96, look: 'Rain lashes the glass. Far out, a little fishing boat pitches in the waves. Painted on her bow: MARIGOLD.' },
        { id: 'paint', e: '🖼️', n: 'Painting of gulls', x: 18, y: 35, look: 'Seven white gulls circling a black rock. Ada painted it herself.' },
        { id: 'buoys', e: '🛟', n: 'Lifebuoys', x: 82, y: 55, look: 'Two lifebuoys hang on hooks.' }] },
    { n: 'The shelves', o: [
        { id: 'shelf', e: '📚', n: 'Top shelf', x: 50, y: 25, look: 'A tea tin sits on the very top shelf, far out of reach.', use: { stool: { set: 'tin', give: 'matches', say: 'You climb on the stool and reach the tea tin. Under the tea leaves...' } }, alt: [['tin', { look: 'Just tea now.' }]] },
        { id: 'clock', e: '🕰️', n: 'Clock', x: 20, y: 58, look: 'Twenty to midnight.' },
        { id: 'coat', e: '🧥', n: "Keeper's coat", x: 80, y: 60, give: 'cloth', say: 'In the coat pocket:' }] },
    { n: 'The stair door', o: [
        { id: 'curtain', e: '🟥', n: 'Heavy curtain', x: 15, y: 50, s: 90, give: 'stool', say: 'Behind the curtain:' },
        { id: 'chest', e: '🧰', n: 'Sea chest', x: 35, y: 74, look: 'A heavy chest with a small brass keyhole.', use: { key: { set: 'chest', give: ['oil', 'chart'], say: 'The brass key turns.' } }, alt: [['chest', { look: 'The chest is empty.' }]] },
        { id: 'door', e: '🚪', n: 'Stair door', x: 65, y: 48, s: 100, lock: { k: 'letters', a: 'DLOGIRAM', p: 'Eight letter wheels. Brass letters above them: SPEAK HER NAME AND TURN IT ROUND.', then: { set: 'up', say: 'The wheels click and the stair door swings open. Cold air pours down from the lamp room.' } }, alt: [['up', { look: 'The stairs to the lamp room are open.' }]] }] },
    { n: 'The lamp room', if: 'up', c: '#0f172a', o: [
        { id: 'lamp', e: '💡', n: 'Great lamp', x: 50, y: 40, s: 110, look: 'The great lamp is dark. Its oil is dry and the lens is crusted with salt.', use: { oil: { set: 'oiled', say: 'You fill the lamp with oil.' }, cloth: { set: 'clean', say: 'You polish the salt off the great lens until it shines.' }, matches: { if: 'oiled clean', no: 'The lamp needs oil and a clean lens first, or it will barely glow.', set: 'lit', say: 'The wick catches. The great lens throws a beam far out over the black water!' } }, alt: [['lit', { look: 'Blazing bright.' }]] },
        { id: 'gal', e: '🌊', n: 'Gallery window', x: 15, y: 60, look: 'The boat is heading straight for the rocks!', alt: [['lit', { look: 'The boat turns away from the rocks. She is safe!' }]] },
        { id: 'hatch', e: '🚪', n: 'Way down', x: 85, y: 70, act: { if: 'lit', no: 'First things first: light the lamp!', win: true } }] }],
  h: [['drawer_open', "The logbook on the desk talks about a drawer code: count the ships, the gulls and the buoys. They're all over the room."], ['g_curtain', 'The note says the matches are with the tea. The tea is up high. Look behind things for something to stand on.'], ['tin', 'Use the stool on the top shelf.'], ['chest', 'The brass key from the drawer fits the sea chest.'], ['up', 'The chart page: the name of a boat in trouble, backwards. Look out of the window.'], ['oiled', 'Fill the great lamp with the oil can.'], ['clean', "Polish the lens with the cloth from the keeper's coat."], ['lit', 'Light the lamp with the matches.'], ['never', 'Head back down.']] },

{ id: 'bakery', e: '🥐', n: "Grandma Rosa's Bakery", c: ['#7c2d12', '#2a1208'], tag: 'The front door jammed at dawn. The spare key is baked into a loaf.',
  story: "You came in early to help Grandma Rosa open her bakery, but she popped out for eggs and the old front door slammed and jammed behind her. Rosa calls through the letterbox: \"The spare key! It's baked into my Lucky Loaf. You'll have to bake one. My recipe's on the counter!\" The morning queue is already forming.",
  end: "The door swings open to cheers from the queue. Grandma Rosa hugs you, covered in flour. \"Now you know the family secret. Don't tell anyone the key's in the bread!\"",
  items: { eggs: ['🥚', 'Eggs', 'Half a dozen eggs.'], butter: ['🧈', 'Butter', 'A block of butter.'], flour: ['🌾', 'Flour', 'A bag of flour.'], sugar: ['🍬', 'Sugar', 'A bag of sugar.'], dough: ['🫓', 'Dough', 'Smooth, springy dough.'], loaf: ['🍞', 'Lucky Loaf', 'Warm and golden. Something clinks when you shake it.'], knife: ['🔪', 'Bread knife', 'A long serrated knife.'], key: ['🗝️', 'Front door key', 'Still warm.'] },
  walls: [
    { n: 'The counter', o: [
        { id: 'recipe', e: '📜', n: 'Recipe card', x: 22, y: 50, read: "ROSA'S LUCKY LOAF\n(The spare key bakes inside. Shh!)\n\nInto the bowl, in this order and no other:\n  1. Flour\n  2. Eggs\n  3. Sugar\n  4. Butter\n\nThen into the oven. Set the oven to the number of times the cuckoo sings, times ten." },
        { id: 'bowl', e: '🥣', n: 'Mixing bowl', x: 50, y: 66, look: 'A big mixing bowl.', use: { flour: { if: '!b1', set: 'b1', say: 'Flour in.' }, eggs: { if: 'b1', no: "Rosa's card says flour goes in first.", set: 'b2', say: 'Eggs in.' }, sugar: { if: 'b2', no: 'Not yet. Check the order on the recipe.', set: 'b3', say: 'Sugar in.' }, butter: { if: 'b3', no: 'Not yet. Check the order on the recipe.', set: 'b4', give: 'dough', say: 'Butter in. You mix it all into a smooth dough.' } }, alt: [['b4', { look: 'Empty and floury.' }]] },
        { id: 'knives', e: '🔪', n: 'Knife block', x: 80, y: 62, give: 'knife', stay: 1, alt: [['g_knives', { look: 'One knife missing. You have it.' }]] },
        { id: 'stand', e: '🧁', n: 'Cupcake stand', x: 72, y: 30, look: 'A three-tier stand. Top tier: 2 cupcakes. Middle tier: 5. Bottom tier: 8.' }] },
    { n: 'The kitchen', o: [
        { id: 'fridge', e: '🧊', n: 'Fridge', x: 22, y: 50, s: 90, give: ['eggs', 'butter'], stay: 1, say: 'Cold air rolls out.', alt: [['g_fridge', { look: 'Milk, jam, and a very old lemon.' }]] },
        { id: 'pantry', e: '🚪', n: 'Pantry', x: 58, y: 50, s: 90, lock: { k: 'digits', a: '258', p: 'A three-dial lock. A sticky note: "Count the cakes, top to bottom! - R"', then: { give: ['flour', 'sugar'], say: 'The pantry swings open.' } }, alt: [['pantry_open', { look: 'Shelves of jars and tins.' }]] },
        { id: 'cuckoo', e: '🐦', n: 'Cuckoo clock', x: 86, y: 25, look: 'The cuckoo clock is stuck. The little bird pops out and sings... you count eighteen times. Then it starts again.' }] },
    { n: 'The oven', o: [
        { id: 'oven', e: '🧱', n: 'Brick oven', x: 30, y: 52, s: 100, lock: { k: 'digits', a: '180', p: 'Three dials for the temperature.', then: { set: 'hot', say: 'Whoomph! The oven roars to life.' } }, alt: [['hot', { look: 'The oven glows red-hot.' }]], use: { dough: { if: 'hot', no: 'The oven is cold. Set the temperature first.', set: 'baked', give: 'loaf', say: 'Twenty minutes later, the Lucky Loaf comes out golden.' } } },
        { id: 'sign', e: '🪧', n: 'Sign', x: 58, y: 30, look: '"OPEN AT 7." It is 6:52.' },
        { id: 'fdoor', e: '🚪', n: 'Front door', x: 82, y: 50, s: 100, look: 'Jammed shut. Faces press against the glass.', use: { key: { win: true } } }] }],
  mix: [['knife', 'loaf', { set: 'sliced', give: 'key', say: 'You slice the loaf. Clink! Inside is the spare key, and it smells amazing.' }]],
  h: [['g_fridge', "Read Rosa's recipe card, then gather the ingredients. Start with the fridge."], ['pantry_open', 'The pantry note says count the cakes top to bottom. Look at the cupcake stand.'], ['b4', 'Put the ingredients in the bowl in the recipe order.'], ['hot', 'The oven setting is the number of cuckoo calls, times ten.'], ['baked', 'Put the dough in the hot oven.'], ['sliced', 'Slice the loaf with a knife from the knife block (pick the knife, then click the loaf).'], ['never', 'Use the key on the front door.']] },

{ id: 'tomb', e: '🏺', n: 'Tomb of the Sun Queen', c: ['#78350f', '#1c0d02'], tag: 'Sealed in an ancient burial chamber. The Queen left a way out.',
  story: "You are an archaeologist, and you slipped into the burial chamber of the Sun Queen just as the great stone slab slid shut behind you. Your team is outside, but they can't move the slab. Legends say the Queen left a way out for anyone who honours the sun.",
  end: "The symbols blaze gold and the slab rumbles aside. Your team pulls you into the desert sunrise. \"Dawn,\" says your professor, reading the slab. \"Of course. The sun always finds a way out.\"",
  items: { torch: ['🔥', 'Torch', 'A burning torch.'], scarab: ['🪲', 'Gold scarab', 'A golden beetle with a sun carved on its back.'], papyrus: ['📜', 'Papyrus', 'A brittle scroll.', "To leave the Queen's house, count as she counted:\nthe stars above,\nthe lamps below,\nthe steps to her altar.\n\nPlace the sun in the stone, then speak the word of the sun's return."], disk: ['🌞', 'Sun disk', 'A heavy golden disk.'] },
  walls: [
    { n: 'The sealed entrance', o: [
        { id: 'slab', e: '🪨', n: 'Stone slab', x: 50, y: 46, s: 110, look: 'The slab that sealed you in. There is a round, empty socket in its centre.', use: { disk: { set: 'disk', say: 'The sun disk fits the socket. Symbols glow around it.' } }, alt: [['disk', { look: 'Glowing symbols ring the sun disk.' }]] },
        { id: 'glyphs', e: '✨', n: 'Glowing symbols', x: 50, y: 18, if: 'disk', lock: { k: 'letters', a: 'DAWN', p: 'Four letter wheels under the glowing signs: 🦅 🐍 🌾 ☀️', then: { win: true } } },
        { id: 'torch', e: '🔥', n: 'Wall torch', x: 15, y: 35, give: 'torch', say: 'You lift the torch from its bracket.' }] },
    { n: 'The dark corner', o: [
        { id: 'corner', e: '⬛', n: 'Dark corner', x: 50, y: 52, s: 120, if: '!litc', look: 'Too dark to see anything.', use: { torch: { keep: true, set: 'litc', say: 'The torchlight shows a carved table of signs, each with a letter beside it.' } } },
        { id: 'table', e: '🧱', n: 'Carved table of signs', x: 50, y: 52, s: 90, if: 'litc', read: "THE SCRIBE'S TABLE\n\n🐍 = A      🦅 = D      🌊 = E\n☀️ = N      🦉 = R      👁️ = S\n🪲 = U      🌾 = W      🦂 = T" },
        { id: 'stars', e: '⭐', n: 'Painted ceiling', x: 50, y: 10, s: 40, look: 'Painted stars on a deep blue ceiling. You count nine.' }] },
    { n: 'The jars', o: [
        { id: 'mural', e: '🖼️', n: 'Painted procession', x: 25, y: 35, look: 'A painted procession: a falcon walks first, then a man, then a jackal, and last of all a baboon.' },
        { id: 'jars', e: '🏺', n: 'Canopic jars', x: 62, y: 52, s: 80, lock: { k: 'sym', opts: ['🐺', '🐒', '🦅', '🙂'], a: ['🦅', '🙂', '🐺', '🐒'], p: 'Four jar lids: jackal, baboon, falcon and man. They must go in the right order.', then: { give: 'scarab', say: 'The last lid clicks into place and a hidden drawer slides out of the shelf.' } } },
        { id: 'lamps', e: '🪔', n: 'Oil lamps', x: 85, y: 76, look: 'Four oil lamps line the floor, long cold.' }] },
    { n: 'The altar', o: [
        { id: 'statue', e: '🗿', n: 'Statue of the Queen', x: 22, y: 45, s: 100, look: 'The Queen holds her hands cupped, as if waiting for a gift.', use: { scarab: { set: 'statue', give: 'papyrus', say: 'You place the scarab in her hands. Her stone mouth grinds open and a papyrus slides out.' } }, alt: [['statue', { look: 'The Queen holds the scarab.' }]] },
        { id: 'steps', e: '🪜', n: 'Altar steps', x: 62, y: 76, look: 'Six worn steps lead up to the altar.' },
        { id: 'abox', e: '📦', n: 'Altar box', x: 62, y: 38, lock: { k: 'digits', a: '946', p: 'Three dials carved with numbers.', then: { give: 'disk', say: 'The lid lifts.' } } }] }],
  h: [['g_torch', 'Take the torch from the wall.'], ['litc', 'The dark corner needs light. Use the torch on it.'], ['jars_open', 'A painting shows a procession. Line up the jar lids in the same order.'], ['statue', "The Queen's statue holds out her hands. Give her the scarab."], ['abox_open', 'Read the papyrus (click it twice in your bag). Count the stars, the lamps and the altar steps.'], ['disk', "Put the sun disk in the slab's socket."], ['never', "Use the scribe's table in the dark corner to read the glowing symbols."]] },

{ id: 'station', e: '🚀', n: 'Module 7', c: ['#1e293b', '#020617'], tag: 'A space station hit by a meteor. Reach the escape pod.',
  story: "A meteor strike has sealed you inside Module 7 of the research station Halcyon. The rest of the crew made it to the other pods. Oxygen is at 30%. Power is down. Get the airlock working and launch the last escape pod home.",
  end: "The pod shoots free of the station and Earth swings into view, blue and enormous. Over the radio, Commander Hale laughs with relief. \"Welcome home, crew member.\"",
  items: { screwdriver: ['🪛', 'Screwdriver', 'A small screwdriver.'], fuseA: ['🔌', 'Fuse A', 'A station power fuse.'], fuseB: ['🔋', 'Fuse B', 'Another power fuse.'], card: ['💳', 'Keycard', "Commander Hale's keycard."], suit: ['🧑‍🚀', 'Spacesuit', 'Your size, roughly.'] },
  walls: [
    { n: 'Bunks', o: [
        { id: 'poster', e: '🪐', n: 'Solar system poster', x: 20, y: 30, look: 'A poster of the solar system. Eight planets, all labelled.' },
        { id: 'note', e: '📝', n: 'Sticky note', x: 42, y: 45, read: "Toolbox code, because I keep forgetting it:\nPLANETS · MODULE · DAY\n- Okafor" },
        { id: 'pillow', e: '🛏️', n: 'Bunk', x: 65, y: 70, give: 'fuseB', say: 'Under the pillow, someone was hoarding:' },
        { id: 'jacket', e: '🧥', n: "Commander Hale's jacket", x: 86, y: 45, give: 'card', say: 'In the pocket:' },
        { id: 'roster', e: '📋', n: 'Crew roster', x: 42, y: 20, s: 44, read: "CREW ROSTER - HALCYON STATION\n\nHale - Commander\nOkafor - Engineer\nMendez - Medic\nEriksen - Scientist\n\nPod launch phrase: our initials, in roster order." }] },
    { n: 'Workshop', o: [
        { id: 'toolbox', e: '🧰', n: 'Toolbox', x: 25, y: 65, lock: { k: 'digits', a: '8714', p: 'Four number dials.', then: { give: 'screwdriver' } } },
        { id: 'cal', e: '📅', n: 'Mission calendar', x: 50, y: 28, look: 'DAY 14 of the mission is circled in red.' },
        { id: 'plaque', e: '🔖', n: 'Hatch plaque', x: 75, y: 25, look: 'MODULE 7 - HALCYON RESEARCH STATION' },
        { id: 'vent', e: '🔲', n: 'Vent panel', x: 75, y: 65, look: 'A vent cover held on with four screws.', use: { screwdriver: { set: 'vent', give: 'fuseA', say: 'You unscrew the cover. Taped inside:' } }, alt: [['vent', { look: 'An open vent.' }]] }] },
    { n: 'Control', o: [
        { id: 'term', e: '🖥️', n: 'ORBIT terminal', x: 25, y: 45, s: 80, read: "ORBIT: Hello, crew member. Main power is offline. Two fuses are missing from the breaker panel.", alt: [['power', { read: "ORBIT: Power restored. Airlock override needs the warning light sequence from the moment of impact. Watch the lights." }]] },
        { id: 'breaker', e: '🔳', n: 'Breaker panel', x: 50, y: 70, look: 'Two empty fuse slots.', use: { fuseA: { set: 'fa', say: 'Fuse A clicks in.' }, fuseB: { set: 'fb', say: 'Fuse B clicks in.' } }, alt: [['power', { look: 'Both fuses in.' }]] },
        { id: 'lights', e: '🚨', n: 'Warning lights', x: 52, y: 22, look: 'Dark.', alt: [['power', { look: 'The warning lights replay the moment of impact: RED, BLUE, BLUE, YELLOW, GREEN.' }]] },
        { id: 'air', e: '🚪', n: 'Airlock control', x: 80, y: 50, s: 90, lock: { k: 'sym', col: 1, opts: ['red', 'blue', 'yellow', 'green'], a: ['red', 'blue', 'blue', 'yellow', 'green'], if: 'power', no: 'The airlock control is dead. No power.', p: 'Enter the override sequence.', then: { set: 'airok', say: 'The airlock cycles with a long hiss. The pod bay is open.' } } }] },
    { n: 'Pod bay', if: 'airok', o: [
        { id: 'locker', e: '🔐', n: 'Suit locker', x: 25, y: 50, look: 'Locked. A card reader blinks red.', use: { card: { set: 'lk', give: 'suit', say: 'Beep. The locker opens.' } }, alt: [['lk', { look: 'An empty locker.' }]] },
        { id: 'pod', e: '🛸', n: 'Escape pod', x: 68, y: 50, s: 110, use: { suit: { set: 'suited', say: 'You pull on the spacesuit and climb into the pod.' } }, lock: { k: 'letters', a: 'HOME', if: 'suited', no: 'You need a spacesuit before you climb into the pod.', p: 'LAUNCH PHRASE:', then: { win: true } } }] }],
  auto: [['fa fb', { set: 'power', say: 'Both fuses in. The lights flicker on. Power is back!' }]],
  h: [['toolbox_open', 'A sticky note in the bunks gives the toolbox code: planets, module, day. The numbers are around the station.'], ['vent', 'Use the screwdriver on the vent panel.'], ['g_pillow', 'There is another fuse somewhere in the bunks.'], ['power', 'Put both fuses in the breaker panel.'], ['airok', 'With the power on, look at the warning lights and copy the sequence on the airlock control.'], ['lk', "The suit locker needs a keycard. Commander Hale's jacket is in the bunks."], ['suited', 'Put on the spacesuit by using it on the pod.'], ['never', 'The launch phrase: the crew roster says it is their initials, in order.']] },

{ id: 'nursery', e: '👻', n: 'The Hollowell Nursery', c: ['#3b2f4a', '#120d18'], tag: 'A haunted nursery. The ghost just wants someone to finish his game.',
  story: "For a hundred years, nobody has spent a night in the nursery of Hollowell House. Tonight you dared to. The door slammed, the candles went out, and a small, sad giggle drifted through the dark. The ghost of little Edwin Hollowell doesn't want to scare you. He just wants someone to play with.",
  end: "\"Goodnight,\" you whisper. Edwin smiles, yawns, and fades like breath on a window. The door creaks open. Behind you, the music box plays one last little tune.",
  items: { scissors: ['✂️', 'Scissors', 'Small sewing scissors.'], wkey: ['🔑', 'Winding key', 'A tiny key for winding a toy.'], chalk: ['🖍️', 'Chalk', 'A stick of white chalk.'], candle: ['🕯️', 'Candle', 'It lit itself. Spooky.'] },
  walls: [
    { n: 'The cot', o: [
        { id: 'teddy', e: '🧸', n: 'Teddy bear', x: 30, y: 55, look: "Something hard is stitched inside the teddy's tummy.", use: { scissors: { keep: true, set: 'teddy', give: 'wkey', say: 'Sorry, teddy. Snip! Inside:' } }, alt: [['teddy', { look: 'A teddy with a neat little scar.' }]] },
        { id: 'basket', e: '🧺', n: 'Sewing basket', x: 70, y: 70, give: 'scissors' },
        { id: 'bed', e: '🛏️', n: 'Under the bed', x: 52, y: 80, look: "You peer under the bed. Scratched into the floorboards in a child's hand: T H G I N D O O G" }] },
    { n: 'The toys', o: [
        { id: 'mbox', e: '🎶', n: 'Music box', x: 30, y: 50, look: 'A music box with a tiny keyhole in its side.', use: { wkey: { set: 'music', say: 'You wind the music box. A sweet tune tinkles out, and a pale little boy fades into view. "Will you put my toys to bed?" whispers Edwin. "They sleep in the order of the song."' } }, alt: [['music', { read: "Engraved on the lid of the music box:\n\nFirst the horse goes clip-clop home,\nThen the doll in her lace gown,\nThe soldier marches after,\nAnd the bear comes tumbling down." }]] },
        { id: 'toychest', e: '🎁', n: 'Toy chest', x: 70, y: 62, lock: { k: 'sym', opts: ['💂', '🪆', '🐴', '🧸'], a: ['🐴', '🪆', '💂', '🧸'], if: 'music', no: "The lid won't budge. A cold little hand is resting on it.", p: 'Put the toys to bed in the right order.', then: { give: 'chalk', say: 'The lid opens. Edwin giggles.' } } },
        { id: 'edwin', e: '👦', n: 'Edwin', x: 50, y: 30, if: 'music', look: '"Mama always said goodnight to me. Nobody has for so long."' }] },
    { n: 'The schoolroom', o: [
        { id: 'board', e: '⬛', n: 'Blackboard', x: 35, y: 40, s: 100, look: 'A blackboard, wiped clean.', use: { chalk: { set: 'sums', say: "You rub chalk over the board and old writing shows through: Edwin's homework." } }, alt: [['sums', { read: "Edwin's sums\n\n6 + 3 = ?\n4 × 2 = ?\n7 − 5 = ?\n\n(The answers open my dollhouse.)" }]] },
        { id: 'doll', e: '🏠', n: 'Dollhouse', x: 72, y: 62, lock: { k: 'digits', a: '982', p: 'The tiny front door has three number dials.', then: { give: 'candle', say: 'The dollhouse door pops open. Inside, a tiny candle flickers to life by itself.' } } }] },
    { n: 'The fireplace', o: [
        { id: 'fire', e: '🧱', n: 'Cold fireplace', x: 30, y: 60, s: 100, if: '!portrait', look: 'Pitch dark. You feel a frame hanging on the wall above it.', use: { candle: { keep: true, set: 'portrait', say: 'Candlelight reveals a portrait above the fireplace.' } } },
        { id: 'portrait', e: '🖼️', n: 'Portrait', x: 30, y: 40, s: 90, if: 'portrait', read: "EDWIN HOLLOWELL, aged 8, 1824\n\nOn a little brass plate:\n\"Edwin wrote everything like a mirror, back to front.\nAll he ever wanted was for someone to say it to him at bedtime.\"" },
        { id: 'ndoor', e: '🚪', n: 'Nursery door', x: 72, y: 50, s: 100, lock: { k: 'letters', a: 'GOODNIGHT', p: 'Nine letter wheels. Edwin floats beside you, waiting.', then: { win: true } } }] }],
  h: [['g_basket', 'The teddy has something inside. Find something to cut it with.'], ['teddy', 'Use the scissors on the teddy.'], ['music', 'Wind the music box with the tiny key.'], ['toychest_open', 'Read the song on the music box lid. Put the toys away in the order of the song.'], ['sums', 'Rub the chalk on the blackboard.'], ['doll_open', "Do Edwin's sums. The answers open the dollhouse."], ['portrait', 'Use the candle on the dark fireplace.'], ['never', 'Edwin wrote backwards. Look under the bed, then say it to him on the door.']] },

{ id: 'sub', e: '🤿', n: 'The Deep Diver', c: ['#0c4a6e', '#020b14'], tag: 'A research submarine, 300 metres down, with a leak.',
  story: "You're the cook aboard the research submarine Deep Diver. A rogue wave washed the captain off the deck at the surface (a rescue boat picked her up, she's fine), and then the sub dived on autopilot. Now you're alone, 300 metres down, with a leak in the galley. Bring her up.",
  end: "Air roars into the ballast tanks. The Deep Diver rises, and rises, and bursts into sunlight next to the rescue boat. The captain waves from its deck. \"Who drove?\" \"The cook!\"",
  items: { tape: ['🩹', 'Tape', 'Very strong tape.'], wheel: ['☸️', 'Valve wheel', 'A heavy metal wheel.'] },
  walls: [
    { n: 'Galley', o: [
        { id: 'gdrawer', e: '🗄️', n: 'Galley drawer', x: 20, y: 65, give: 'tape', say: 'Among the spoons:' },
        { id: 'apron', e: '👕', n: "Cook's apron", x: 45, y: 35, look: 'Your apron, with five little fish printed on it.' },
        { id: 'leak', e: '💧', n: 'Leaking pipe', x: 75, y: 45, look: 'Water sprays from a crack in the pipe!', use: { tape: { set: 'leak', say: 'You wrap the pipe tight. The spray stops.' } }, alt: [['leak', { e: '🔧', look: 'Taped up. Not pretty, but it holds.' }]] }] },
    { n: 'Crew quarters', o: [
        { id: 'bunk', e: '🛏️', n: 'Bunk', x: 20, y: 65, look: 'A tag on the bunk: BUNK 4.' },
        { id: 'ports', e: '🫧', n: 'Portholes', x: 50, y: 30, look: 'Three round portholes. Outside, only black water.' },
        { id: 'locker', e: '🔐', n: 'Crew locker', x: 78, y: 55, lock: { k: 'digits', a: '835', p: 'A note taped to it: "Bunk number times two, then the portholes, then the fish on the cook\'s apron. - Capt."', then: { give: 'wheel' } } }] },
    { n: 'Control room', o: [
        { id: 'ballast', e: '🎛️', n: 'Ballast panel', x: 16, y: 50, look: 'The ballast valve has no wheel. Someone took it off.', use: { wheel: { set: 'valve', say: 'The wheel fits. You spin it until the valve is ready.' } }, alt: [['valve', { look: 'The valve is ready.' }]] },
        { id: 'clog', e: '📓', n: "Captain's log", x: 36, y: 70, read: "CAPTAIN'S LOG\n\nThe trench is right below us. When we surface, steer clear of it: UP, LEFT, LEFT, UP, RIGHT.\n\nPower switches for surfacing, from the left: ON, OFF, ON, ON.\n\nNEVER blow the ballast with a leak aboard!" },
        { id: 'helm', e: '🧭', n: 'Helm', x: 50, y: 40, lock: { k: 'sym', opts: ['⬆️', '➡️', '⬇️', '⬅️'], a: ['⬆️', '⬅️', '⬅️', '⬆️', '➡️'], p: 'Steer the sub.', then: { set: 'helm', say: 'The sub tilts away from the trench.' } } },
        { id: 'sw', e: '🎚️', n: 'Power switches', x: 68, y: 40, lock: { k: 'bits', a: '1011', p: 'Four big switches.', then: { set: 'pwr', say: 'The control room hums with power.' } } },
        { id: 'btn', e: '🔴', n: 'BLOW BALLAST', x: 85, y: 65, act: { if: 'leak valve helm pwr', no: 'A red light blinks: NOT READY. Check the leak, the valve, the helm and the power switches.', win: true } }] }],
  h: [['leak', 'Water is spraying in the galley. Something in a drawer can fix it.'], ['locker_open', 'The crew locker note: bunk number times two, portholes, fish on the apron.'], ['valve', 'Put the valve wheel on the ballast panel.'], ['helm', "The captain's log has the steering directions for the helm."], ['pwr', "The captain's log has the pattern for the power switches."], ['never', 'Press the big red button.']] },

{ id: 'tower', e: '🧙', n: "The Alchemist's Tower", c: ['#312e81', '#0e0b2a'], tag: 'Your master turned himself into a teapot. Brew the cure.',
  story: "You are the apprentice of Old Quillon, the alchemist. This morning he tried a new spell, sneezed, and turned himself into a teapot. The tower locks itself whenever the master is 'away'. Brew the Reversal Draught and pour it over him, and he'll let you out.",
  end: "POOF! Old Quillon stands there, dripping and furious. \"Who added that much pepper?!\" Then he grins. \"Well brewed, apprentice. Here's the key. And clean up that cauldron.\"",
  items: { vial: ['🧪', 'Empty vial', 'A glass vial.'], moon: ['🌙', 'Moonwater', 'It glows softly.'], pepper: ['🌶️', 'Dragon pepper', 'Hot to the touch.'], biscuit: ['🍪', 'Biscuit', "Quillon's favourite."], feather: ['🪶', 'Phoenix feather', 'Warm and glowing.'], potion: ['⚗️', 'Reversal Draught', 'Shimmering and silver.'], tkey: ['🗝️', 'Tower key', 'A big iron key.'] },
  walls: [
    { n: 'The study', o: [
        { id: 'teapot', e: '🫖', n: 'Master Quillon (a teapot)', x: 30, y: 55, look: 'The teapot rattles its lid at you crossly. It has your master\'s bushy eyebrows.', use: { potion: { set: 'saved', give: 'tkey', say: 'You pour the draught over the teapot. POOF! Old Quillon is back, and hands you the tower key.' } }, alt: [['saved', { e: '🧙', n: 'Master Quillon', look: '"Go on, then. Off you go."' }]] },
        { id: 'book', e: '📕', n: 'Spellbook', x: 55, y: 66, read: "REVERSAL DRAUGHT\n\nInto a bubbling cauldron add:\n  • Moonwater (fill a vial at the moon bowl)\n  • Dragon pepper\n  • A phoenix feather\n\nThen stir as the moon turns: LEFT, LEFT, RIGHT.\n\nPour over whatever needs un-doing." },
        { id: 'tray', e: '🍽️', n: 'Tea tray', x: 55, y: 40, give: 'biscuit' },
        { id: 'tdoor', e: '🚪', n: 'Tower door', x: 85, y: 50, s: 100, look: 'Locked with a heavy iron lock.', use: { tkey: { win: true } } }] },
    { n: 'The window', o: [
        { id: 'bowl', e: '🌕', n: 'Moon bowl', x: 30, y: 40, look: 'A silver bowl on the sill, full of water that glows like the moon.', use: { vial: { give: 'moon', say: 'You fill the vial.' } } },
        { id: 'glass', e: '🧪', n: 'Glass shelf', x: 55, y: 65, give: 'vial' },
        { id: 'owl', e: '🦉', n: 'Hoot the owl', x: 78, y: 35, look: 'Quillon\'s owl eyes you hungrily. One tail feather glows like fire.', use: { biscuit: { set: 'owl', give: 'feather', say: 'Hoot gobbles the biscuit and drops a glowing feather.' } }, alt: [['owl', { look: 'Hoot looks pleased with itself.' }]] }] },
    { n: 'The shelves', o: [
        { id: 'jar', e: '🏺', n: 'Pepper jar', x: 20, y: 40, lock: { k: 'letters', a: 'FYRE', p: 'Four letter rings. A label: "Opens only to its own name in the Old Tongue."', then: { give: 'pepper', say: 'The jar opens with a puff of smoke.' } } },
        { id: 'scroll', e: '📜', n: 'Scroll', x: 40, y: 70, read: "OLD TONGUE WORDS\n\nwater - AQUA\nstone - LITH\npepper - FYRE\nmoon - LUNE\nfeather - PLUM" },
        { id: 'pot', e: '🫕', n: 'Cauldron', x: 66, y: 62, s: 90, look: 'The cauldron bubbles, waiting.', use: { moon: { set: 'c1', say: 'Moonwater in. The brew turns silver.' }, pepper: { set: 'c2', say: 'Dragon pepper in. Sparks fly!' }, feather: { set: 'c3', say: 'The phoenix feather melts in a flash of gold.' } } },
        { id: 'spoon', e: '🥄', n: 'Big spoon', x: 86, y: 45, lock: { k: 'sym', opts: ['⬅️', '➡️'], a: ['⬅️', '⬅️', '➡️'], if: 'c1 c2 c3', no: 'Nothing worth stirring in the cauldron yet.', p: 'Stir the cauldron.', then: { give: 'potion', say: 'The brew settles into a shimmering draught. You ladle it into a flask.' } } }] }],
  auto: [['c1 c2 c3', { set: 'ready', say: 'The brew is ready to stir.' }]],
  h: [['g_glass', 'Read the spellbook. For moonwater you need something to carry it in.'], ['c1', 'Fill the vial at the moon bowl and add it to the cauldron.'], ['c2', 'The pepper jar opens to a word in the Old Tongue. There is a scroll on the shelves.'], ['owl', 'The owl has a phoenix feather. Owls like biscuits.'], ['c3', 'Put the feather in the cauldron.'], ['spoon_open', 'Stir the cauldron the way the spellbook says.'], ['saved', 'Pour the draught over the teapot.'], ['never', 'Use the tower key on the door.']] },

{ id: 'noir', e: '🕵️', n: 'Ditch & Co. Investigations', c: ['#3f3f46', '#09090b'], tag: '1947. Your boss was framed. The cops arrive at midnight.',
  story: "1947. You're the secretary at Ditch & Co. Investigations. Your boss, Sam Ditch, has been framed for stealing the Velvet Diamond, and the cops are on their way up the stairs. The proof of who really did it is somewhere in this office. Find it and get out before midnight.",
  end: "You climb onto the fire escape with the ledger under your arm just as the cops burst in below. By morning the Chief has the proof, Ivy Chen is in custody, and Sam Ditch owes you a very big raise.",
  items: { oil: ['🛢️', 'Oil can', 'Typewriter oil.'], torch: ['🔦', 'Flashlight', 'A heavy metal flashlight.'], file: ['📁', 'Velvet case file', "The boss's case file.", "CASE: The Velvet Diamond\n\nStolen from the safe at Club Velvet, Thursday night. Witnesses agree the thief was LEFT-HANDED, SMOKED, and wore RED.\n\nI hid the proof in my wall safe. The safe opens to the thief's first name.\n- S.D."], ledger: ['📒', 'Club ledger', 'Proof of who really took the diamond.'] },
  walls: [
    { n: 'The desk', o: [
        { id: 'drawer', e: '🗄️', n: 'Desk drawer', x: 20, y: 66, give: ['oil', 'torch'] },
        { id: 'type', e: '⌨️', n: 'Typewriter', x: 45, y: 58, read: "SUSPECTS - the Velvet Diamond job\n\n• Lola Vance, singer\n• Rex Marlow, club owner\n• Ivy Chen, bookkeeper" },
        { id: 'photo', e: '🖼️', n: 'Photo from Club Velvet', x: 70, y: 32, look: 'The night of the theft. Lola sings in a blue dress, microphone in her right hand, no cigarette. Rex smokes a cigar, his red tie loose, a drink in his right hand. Ivy, in a red dress, writes in her ledger with her left hand, a cigarette smouldering beside her.' },
        { id: 'cal', e: '📅', n: 'Desk calendar', x: 82, y: 62, look: 'Thursday: "Club Velvet, booth 3." Friday: "COPS?!"' }] },
    { n: 'Filing cabinets', o: [
        { id: 'cab', e: '🗃️', n: 'Filing cabinet', x: 25, y: 55, s: 80, lock: { k: 'digits', a: '0612', p: 'Four dials. A card on top in the boss\'s handwriting: "Combination is on my hat."', then: { give: 'file', say: 'The top drawer slides out.' } } },
        { id: 'closet', e: '⬛', n: 'Dark closet', x: 62, y: 50, s: 100, if: '!closet', look: "Too dark to see what's hanging in there.", use: { torch: { keep: true, set: 'closet', say: "The flashlight shows the boss's hat and coat inside." } } },
        { id: 'hat', e: '🎩', n: "Boss's hat", x: 62, y: 45, if: 'closet', look: 'Written inside the hat band: 0612.' },
        { id: 'clock', e: '🕛', n: 'Clock', x: 86, y: 25, look: 'Ten to midnight. Footsteps on the stairs!' }] },
    { n: 'The window', o: [
        { id: 'paint', e: '🖼️', n: 'Painting of a harbour', x: 30, y: 40, if: '!moved', act: { set: 'moved', say: 'You swing the painting aside. Behind it: a wall safe.' } },
        { id: 'safe', e: '🔐', n: 'Wall safe', x: 30, y: 40, if: 'moved', lock: { k: 'text', a: 'IVY', p: "Type the thief's first name.", then: { give: 'ledger', say: "The safe opens. Inside: Club Velvet's ledger, the proof!" } } },
        { id: 'win', e: '🪟', n: 'Window to the fire escape', x: 72, y: 45, s: 96, look: 'The latch is rusted solid.', use: { oil: { set: 'latch', say: 'A few drops of oil and the latch squeaks free.' } }, alt: [['latch', { look: 'The window opens onto the fire escape.', act: { if: 'has:ledger', no: "You can't leave without the proof!", win: true } }]] }] }],
  h: [['g_drawer', 'Search the desk drawer.'], ['closet', 'The closet is too dark. Use the flashlight.'], ['cab_open', 'The boss wrote the cabinet combination on his hat band.'], ['moved', 'The case file says the proof is in a wall safe. Wall safes hide behind paintings.'], ['safe_open', 'Who was left-handed, smoked and wore red? Study the photo on the desk.'], ['latch', 'The window latch is rusty. Oil it.'], ['never', 'Climb out the window with the ledger.']] },

{ id: 'polar', e: '🧊', n: 'Station Polaris', c: ['#164e63', '#03161c'], tag: 'A research hut buried in a blizzard. A plane lands in one hour.',
  story: "A whiteout has buried Station Polaris. The radio is dead, the generator is cold, and the door is frozen shut. The rescue plane will land at the flare site in one hour, but only if the pilot can see a flare. Get the power on and get outside.",
  end: "The flare blazes red against the white. Minutes later you hear the drone of engines, and a little plane on skis bumps to a stop beside you. \"Need a lift?\" grins the pilot.",
  items: { can: ['⛽', 'Fuel can', 'Full of diesel.'], plug: ['🔩', 'Spark plug', 'For a generator.'], heat: ['🌬️', 'Heat gun', 'Blows very hot air.'], flare: ['🧨', 'Signal flare', 'Burns bright red.'] },
  walls: [
    { n: 'Bunk room', o: [
        { id: 'therm', e: '🌡️', n: 'Thermometer', x: 15, y: 35, look: 'The outside thermometer reads −38°C.' },
        { id: 'sticky', e: '📝', n: 'Sticky note', x: 35, y: 55, read: "Toolbox code = today's temperature, without the minus sign. Three digits, so put a zero first.\n- Dr. Lund" },
        { id: 'radio', e: '📻', n: 'Radio', x: 60, y: 60, look: 'Dead. No power.', alt: [['power', { read: "The radio crackles. Over the static, a pilot is tapping Morse code, over and over:\n\n.... --- .--. .\n\n...and a voice: \"Landing at the flare site in one hour. Light the flare!\"" }]] },
        { id: 'morse', e: '📃', n: 'Morse chart', x: 85, y: 35, read: "MORSE CODE (part of it)\n\nA .-        E .         H ....\nL .-..      N -.        O ---\nP .--.      R .-.       S ...\nT -         U ..-       W .--" }] },
    { n: 'Storage', o: [
        { id: 'toolbox', e: '🧰', n: 'Toolbox', x: 25, y: 65, lock: { k: 'digits', a: '038', p: 'Three number dials.', then: { give: 'plug', say: 'Under a lot of rust:' } } },
        { id: 'jerry', e: '⛽', n: 'Jerrycan', x: 52, y: 66, give: 'can' },
        { id: 'fbox', e: '📦', n: 'Flare box', x: 78, y: 55, lock: { k: 'letters', a: 'HOPE', p: 'The flare box has a four-letter lock.', then: { give: 'flare' } } }] },
    { n: 'Generator room', o: [
        { id: 'gen', e: '⚙️', n: 'Generator', x: 30, y: 55, s: 90, look: 'Cold and silent. It needs a spark plug and fuel.', use: { plug: { set: 'g1', say: 'Spark plug in.' }, can: { set: 'g2', say: 'You pour in the fuel.' } }, alt: [['power', { look: 'Roaring away happily.' }]] },
        { id: 'cord', e: '🎗️', n: 'Pull cord', x: 55, y: 60, act: { if: 'g1 g2', no: 'You pull the cord. Nothing. The generator is missing something.', set: 'power', say: 'You yank the cord. The generator coughs, then roars. The lights come on!' } },
        { id: 'bench', e: '🛠️', n: 'Workbench', x: 80, y: 62, give: 'heat', if2: 'power', no: "A heat gun is plugged in here, but there's no power." }] },
    { n: 'Front door', o: [
        { id: 'fdoor', e: '🚪', n: 'Front door', x: 50, y: 48, s: 110, look: 'Frozen solid. Ice seals every edge.', use: { heat: { set: 'thaw', say: 'You blast the ice with the heat gun. It cracks and slides away.' } }, alt: [['thaw', { look: 'The door is free.', act: { if: 'has:flare', no: 'No point going out there without the flare.', set: 'outside', say: 'You shoulder the door open and stagger out into the snow.' } }]] }] },
    { n: 'Flare site', if: 'outside', c: '#e0f2fe', o: [
        { id: 'stand', e: '🏁', n: 'Flare stand', x: 50, y: 55, s: 90, look: 'A metal stand, half buried in snow.', use: { flare: { win: true } } }] }],
  h: [['toolbox_open', 'A sticky note in the bunk room gives the toolbox code. Check the thermometer.'], ['g1', 'Put the spark plug in the generator.'], ['g2', 'Fill the generator with fuel from storage.'], ['power', 'Pull the cord to start the generator.'], ['fbox_open', 'With the power on, the radio plays Morse code. Decode it with the chart.'], ['thaw', 'The front door is frozen. The workbench has a heat gun (it needs power).'], ['outside', 'Open the thawed door while carrying the flare.'], ['never', 'Put the flare on the stand.']] },

{ id: 'pirate', e: '🏴‍☠️', n: "Captain Greyfin's Cabin", c: ['#713f12', '#1a0f04'], tag: 'Mutiny! The captain is in the brig, and you have her cabin.',
  story: "You stowed away on the Salty Gull, and last night the crew mutinied and threw Captain Greyfin in the brig. As they dragged her past, she whispered to you: \"My cabin holds the brig key. Free me before they come back!\" The mutineers are celebrating on deck. You don't have long.",
  end: "You creep below decks, unlock the brig, and Captain Greyfin strides out roaring. The mutiny is over by breakfast. \"Stowaway, eh?\" she says. \"Not any more. You're crew now.\"",
  items: { spyglass: ['🔭', 'Spyglass', 'A fine brass spyglass.'], cracker: ['🍘', "Ship's biscuit", 'Hard as a rock.'], bkey: ['🗝️', 'Brig key', 'Heavy and rusty.'] },
  walls: [
    { n: 'Chart table', o: [
        { id: 'map', e: '🗺️', n: "Greyfin's map", x: 30, y: 50, s: 80, read: "A compass rose is drawn in the corner of the map, with a number on each point:\n\nNorth 4\nEast 2\nSouth 7\nWest 1" },
        { id: 'chest', e: '🧰', n: 'Sea chest', x: 70, y: 66, lock: { k: 'digits', a: '4271', p: 'Carved on the lid: "Read the rose the way the clock hands turn, starting at the top."', then: { give: 'spyglass' } } }] },
    { n: 'Porthole', o: [
        { id: 'port', e: '⭕', n: 'Porthole', x: 40, y: 40, s: 90, look: 'Just grey sea. Far off, an island.', use: { spyglass: { keep: true, set: 'spied', say: 'Through the spyglass: huge letters carved into the island cliff: "THE PARROT KNOWS".' } } },
        { id: 'barrel', e: '🛢️', n: 'Biscuit barrel', x: 75, y: 68, give: 'cracker' }] },
    { n: 'Captain\'s corner', o: [
        { id: 'polly', e: '🦜', n: 'Polly the parrot', x: 25, y: 40, look: '"SQUAWK! Pieces of eight! Pieces of eight!"', use: { cracker: { set: 'polly', say: 'Polly crunches the biscuit. "SQUAWK! Captain\'s word! ANCHOR! ANCHOR!"' } }, alt: [['polly', { look: '"ANCHOR! SQUAWK!"' }]] },
        { id: 'desk', e: '🪑', n: "Captain's desk", x: 55, y: 64, lock: { k: 'letters', a: 'ANCHOR', p: 'A drawer with six letter wheels.', then: { give: 'bkey', say: 'The drawer opens.' } } },
        { id: 'cdoor', e: '🚪', n: 'Cabin door', x: 85, y: 50, s: 100, act: { if: 'has:bkey', no: 'You could slip out, but you promised to free the captain. Find the brig key first.', win: true } }] }],
  h: [['chest_open', 'The map has numbers on the compass rose. The chest says read them clockwise from the top.'], ['spied', 'Look through the porthole with the spyglass.'], ['polly', 'Parrots love biscuits. Check the barrel.'], ['desk_open', "Polly told you the captain's word. Try it on the desk."], ['never', 'Take the brig key and go through the cabin door.']] },

{ id: 'toys', e: '🧸', n: 'Jingleworks Toy Factory', c: ['#14532d', '#04150b'], tag: 'Christmas Eve. The toy line broke, and you\'re locked in.',
  story: "It's Christmas Eve at the Jingleworks Toy Factory. You're the night cleaner, and just as you mopped past the assembly line it ground to a halt, with a thousand toys unfinished. The safety system locked every door. Fix the line and restart it, and the doors open by themselves.",
  end: "The line whirs to life. Toys roll past, painted and perfect, and the workshop doors slide open. In the morning, a thousand children get exactly what they wished for, and nobody ever knows it was you.",
  items: { batt: ['🔋', 'Batteries', 'Two AA batteries.'], gear: ['⚙️', 'Big gear', 'From the drive.'] },
  walls: [
    { n: 'Assembly line', o: [
        { id: 'belt', e: '🛤️', n: 'Conveyor belt', x: 30, y: 62, s: 90, look: 'Stopped dead. A big gear is missing from its drive.', use: { gear: { set: 'gear', say: 'The gear slots in with a satisfying clunk.' } }, alt: [['gear', { look: 'Ready to roll.' }]] },
        { id: 'clip', e: '📋', n: 'Clipboard', x: 55, y: 40, read: "SUPERVISOR'S NOTES\n\nIf the line stops: the restart code is the number of teddy bears, rocking horses and yo-yos on the sample shelf, in that order.\n\nPaint line: rainbow order, but SKIP any colour we've run out of!" },
        { id: 'lever', e: '🕹️', n: 'Restart lever', x: 80, y: 60, lock: { k: 'digits', a: '529', if: 'gear paint', no: 'The lever won\'t move. A screen says: CHECK DRIVE GEAR · CHECK PAINT LINE.', p: 'Three number dials.', then: { win: true } } }] },
    { n: 'Paint line', o: [
        { id: 'cans', e: '🪣', n: 'Paint cans', x: 30, y: 62, look: 'Six cans in a row: red (EMPTY), orange, yellow, green, blue (EMPTY), purple.' },
        { id: 'paint', e: '🎨', n: 'Paint panel', x: 66, y: 45, lock: { k: 'sym', col: 1, opts: ['red', 'orange', 'yellow', 'green', 'blue', 'purple'], a: ['orange', 'yellow', 'green', 'purple'], p: 'Set the paint order.', then: { set: 'paint', say: 'The paint nozzles hiss and line up.' } } }] },
    { n: 'Sample shelf', o: [
        { id: 'shelf', e: '🧸', n: 'Sample shelf', x: 25, y: 45, s: 80, look: 'Five teddy bears, two rocking horses and nine yo-yos, all labelled SAMPLE.' },
        { id: 'remote', e: '🎮', n: 'Remote control', x: 52, y: 68, give: 'batt', say: 'You pop the batteries out of the remote.' },
        { id: 'robot', e: '🤖', n: 'Toy robot', x: 78, y: 55, s: 80, look: 'A big toy robot. Its battery slot is empty.', use: { batt: { set: 'robot', give: 'gear', say: 'The robot whirs, marches three steps, and a big gear falls out of its back. Oops.' } }, alt: [['robot', { look: 'The robot waves at you.' }]] }] }],
  h: [['robot', 'The toy robot has no batteries. Something on the shelf has some.'], ['gear', 'Put the gear in the conveyor belt.'], ['paint', 'Read the clipboard, then look at the paint cans.'], ['never', 'The clipboard has the restart code. Count the samples on the shelf.']] },

{ id: 'museum', e: '🦖', n: 'The Hall of Bones', c: ['#44403c', '#0c0a09'], tag: 'Asleep on a school trip. Now the museum is locked.',
  story: "On the school trip to the Natural History Museum, you sat down behind the T. rex for one minute... and woke up in the dark. Everyone's gone. The doors are locked, the night guard is snoring, and the alarm switches on at midnight. Find a way out through the staff exit.",
  end: "The staff door clicks open and you tiptoe into the night air. You leave the guard's cookie on his desk with a note: \"Thanks, Hank.\" On Monday your teacher asks why you're grinning.",
  items: { dkey: ['🗝️', 'Drawer key', 'A small key.'], torch: ['🔦', 'Flashlight', "The guard's spare."], card: ['💳', 'Keycard', 'STAFF - H.'], cookie: ['🍪', 'Cookie', 'Chocolate chip.'] },
  walls: [
    { n: 'Dinosaur hall', o: [
        { id: 'plaque', e: '🪧', n: 'Plaque', x: 18, y: 55, read: "FOSSILS OF THE HALL\n\nStegosaurus - 150 million years old\nVelociraptor - 75 million years old\nTriceratops - 68 million years old\nT. rex - 66 million years old" },
        { id: 'trex', e: '🦖', n: 'T. rex skeleton', x: 48, y: 42, s: 110, look: 'It looms over you. This is where you fell asleep.' },
        { id: 'case', e: '🦴', n: 'Fossil case', x: 80, y: 62, lock: { k: 'sym', opts: ['Trike', 'T. rex', 'Stego', 'Raptor'], a: ['Stego', 'Raptor', 'Trike', 'T. rex'], p: 'Four buttons with dinosaur names. A label: OLDEST FIRST.', then: { give: 'dkey', say: 'The case clicks open. Tucked behind a bone:' } } }] },
    { n: 'Gift shop', o: [
        { id: 'till', e: '💵', n: 'Till', x: 35, y: 60, look: 'The till drawer is locked.', use: { dkey: { set: 'till', give: 'torch', say: 'The drawer slides out.' } }, alt: [['till', { look: 'Empty.' }]] },
        { id: 'plush', e: '🧸', n: 'Plush dinosaurs', x: 70, y: 55, look: 'You really want one. Focus!' }] },
    { n: 'Dark corridor', o: [
        { id: 'dark', e: '⬛', n: 'Dark corridor', x: 50, y: 50, s: 120, if: '!seen', look: 'Pitch black.', use: { torch: { keep: true, set: 'seen', say: 'Your flashlight sweeps the corridor: a minerals case, and a staff noticeboard.' } } },
        { id: 'notice', e: '📌', n: 'Staff noticeboard', x: 35, y: 45, if: 'seen', read: "STAFF NOTICES\n\n• Night guard this month: HANK.\n• Hank, please stop leaving your lunchbox lying around. At least put your NAME on the lock!\n- Management" },
        { id: 'meteor', e: '☄️', n: 'Meteorite', x: 70, y: 60, if: 'seen', look: 'A meteorite. Label: "Fell to Earth in 1908."' }] },
    { n: 'Guard post', o: [
        { id: 'guard', e: '💂', n: 'Sleeping guard', x: 20, y: 52, s: 80, look: '"Zzzz... nnngh... my lunch... zzz."' },
        { id: 'lunch', e: '🍱', n: 'Lunchbox', x: 42, y: 70, lock: { k: 'letters', a: 'HANK', p: 'Four letter wheels.', then: { give: ['card', 'cookie'], say: 'Inside: a sandwich, a cookie and a keycard.' } } },
        { id: 'exit', e: '🚪', n: 'Staff exit', x: 70, y: 48, s: 100, look: 'A card reader and a keypad.', use: { card: { set: 'carded', say: 'Beep. The reader turns green. The keypad lights up.' } } },
        { id: 'pad', e: '🔢', n: 'Keypad', x: 88, y: 40, if: 'carded', lock: { k: 'digits', a: '1908', p: 'A sticker: "PIN = the year the space rock fell."', then: { win: true } } }] }],
  h: [['case_open', "The plaque lists the dinosaurs' ages. The fossil case wants them oldest first."], ['till', 'The drawer key fits the till in the gift shop.'], ['seen', 'Light up the dark corridor.'], ['lunch_open', "The guard's name is on the staff noticeboard."], ['carded', 'Use the keycard on the staff exit.'], ['never', 'The PIN is the year the meteorite fell.']] },

{ id: 'jungle', e: '🐆', n: 'Temple of the Jaguar', c: ['#166534', '#03140a'], tag: 'Vines, statues, and a door that only opens for the wise.',
  story: "Your expedition guide ran ahead into the old jungle temple, and the moment you stepped in after her, a vine-covered stone rolled across the entrance. Three stone beasts watch you from the walls. The builders left a way out, but only for those who understand the temple.",
  end: "The rings align, the great round door rolls aside, and daylight pours in. Your guide is sitting outside, eating a mango. \"What took you so long?\" she asks. \"The front door was open the whole time.\"",
  start: ['machete', 'skin'],
  items: { machete: ['🔪', 'Machete', 'Your trusty machete.'], skin: ['🫗', 'Waterskin', 'Empty.'], water: ['💧', 'Full waterskin', 'Cool, clear water.'], scarf: ['🧣', 'Scarf', 'A faded explorer\'s scarf.'], stone: ['🌞', 'Sun stone', 'A carved stone disk, warm to the touch.'] },
  walls: [
    { n: 'The vine wall', o: [
        { id: 'vines', e: '🌿', n: 'Thick vines', x: 50, y: 48, s: 120, if: '!cut', look: 'Vines cover the whole wall. There is carving underneath.', use: { machete: { keep: true, set: 'cut', say: 'You hack the vines away and reveal a mural.' } } },
        { id: 'mural', e: '🖼️', n: 'Mural', x: 50, y: 48, s: 100, if: 'cut', read: "THE MURAL\n\nThree beasts guard the door:\nthe JAGUAR must drink,\nthe EAGLE must look to the sky,\nand the SERPENT must sleep.\n\nThen the altar will give up the sun.\n\nCount the jaguar's spots, the eagle's feathers, the serpent's rings, and the door will turn." }] },
    { n: 'The beasts', o: [
        { id: 'jag', e: '🐆', n: 'Jaguar statue', x: 20, y: 52, s: 80, look: 'A stone jaguar with a dry bowl at its feet. Nine spots are carved on its back.', use: { water: { set: 'b1', say: 'You pour the water into the bowl. The jaguar\'s eyes glint green.' } }, alt: [['b1', { look: 'The jaguar\'s bowl is full. Nine spots on its back.' }]] },
        { id: 'eagle', e: '🦅', n: 'Eagle statue', x: 50, y: 40, s: 80, lock: { k: 'sym', opts: ['⬆️', '➡️', '⬇️', '⬅️'], a: ['⬆️', '⬆️'], p: 'The eagle\'s head turns on a pivot, two clicks at a time. It has three tail feathers.', then: { set: 'b2', say: 'The eagle\'s head locks, gazing at the sky.' } }, alt: [['b2', { look: 'The eagle gazes at the sky. Three tail feathers.' }]] },
        { id: 'snake', e: '🐍', n: 'Serpent statue', x: 80, y: 58, s: 80, look: 'A coiled stone serpent with two rings around its body. Its eyes are wide open.', use: { scarf: { set: 'b3', say: 'You lay the scarf over the serpent\'s eyes. Now it looks asleep.' } }, alt: [['b3', { look: 'The serpent sleeps. Two rings around its body.' }]] }] },
    { n: 'The fountain', o: [
        { id: 'fount', e: '⛲', n: 'Fountain', x: 35, y: 52, s: 90, look: 'Clear water trickles from a stone mouth.', use: { skin: { give: 'water', say: 'You fill the waterskin.' } } },
        { id: 'pack', e: '🎒', n: "Old explorer's pack", x: 72, y: 70, give: 'scarf', say: 'An abandoned pack. You borrow a scarf.' }] },
    { n: 'The altar and door', o: [
        { id: 'altar', e: '🗿', n: 'Altar', x: 25, y: 55, s: 90, stay: 1, look: 'A closed stone altar.', alt: [['g_altar', { look: 'An open, empty altar.' }], ['b1 b2 b3', { give: 'stone', say: 'The altar grinds open. Inside rests the sun stone.' }]] },
        { id: 'tdoor', e: '🚪', n: 'Temple door', x: 65, y: 48, s: 110, look: 'A great round door with an empty socket.', use: { stone: { set: 'socket', say: 'The sun stone fits. Three number rings unlock.' } } },
        { id: 'rings', e: '🎡', n: 'Number rings', x: 86, y: 35, if: 'socket', lock: { k: 'digits', a: '932', p: 'Three carved number rings.', then: { win: true } } }] }],
  h: [['cut', 'The vines hide something. You have a machete.'], ['b1', 'Fill the waterskin at the fountain and let the jaguar drink.'], ['b2', 'The eagle must look to the sky. Turn its head up.'], ['b3', 'The serpent must sleep. Cover its eyes with something from the old pack.'], ['g_altar', 'All three beasts are done. Open the altar.'], ['socket', 'Put the sun stone in the door.'], ['never', 'Count the jaguar\'s spots, the eagle\'s feathers and the serpent\'s rings.']] },

{ id: 'train', e: '🚂', n: 'The Midnight Sleeper', c: ['#4c1d95', '#12062a'], tag: 'A night train racing towards a broken bridge.',
  story: "Aboard the Midnight Sleeper to Valtova, you woke to find your compartment locked from the outside. Then the conductor's whistle blew twice: the signal that the bridge ahead is out. Nobody else seems to have heard. Find the emergency brake key before the train reaches the gorge.",
  end: "Screeeech! The train grinds to a stop a hundred metres short of the broken bridge. The conductor unlocks your door, pale as a sheet. \"You... you stopped it? Free tickets for life.\"",
  items: { iron: ['🔧', 'Tyre iron', 'Why did you pack this?'], hanky: ['🧻', 'Handkerchief', 'Clean, mostly.'], book: ['📓', "Conductor's notebook", 'Hidden in the vent.', "CONDUCTOR'S NOTEBOOK\n\n• The emergency brake key is hidden in the compartment lamp. The lamp opens with the first word printed on every ticket.\n• Brake procedure: key in, then pull the handle DOWN, DOWN, UP.\n• Bridge inspection overdue!!"], bkey: ['🗝️', 'Brake key', 'A small red key.'] },
  walls: [
    { n: 'Compartment', o: [
        { id: 'ticket', e: '🎫', n: 'Ticket', x: 25, y: 60, read: "MIDNIGHT SLEEPER - ADMIT ONE\n\nCarriage 7 · Berth 4\nDeparts 9:00 pm\nTo: Valtova, via Gorge Bridge" },
        { id: 'case', e: '🧳', n: 'Your suitcase', x: 55, y: 25, lock: { k: 'digits', a: '749', p: 'Your luggage tag says: "My carriage, my berth, my hour." You forgot the code. Again.', then: { give: ['iron', 'hanky'] } } },
        { id: 'window', e: '🪟', n: 'Fogged window', x: 80, y: 45, s: 90, look: 'Fogged up completely.', use: { hanky: { keep: true, set: 'wiped', say: 'You wipe the glass. A sign flashes past: GORGE BRIDGE 2 KM.' } } }] },
    { n: 'Door side', o: [
        { id: 'door', e: '🚪', n: 'Compartment door', x: 20, y: 50, s: 100, look: 'Locked from outside. No handle on this side.' },
        { id: 'vent', e: '🔲', n: 'Air vent', x: 52, y: 22, look: "The vent cover is loose, but you can't get a grip on it.", use: { iron: { set: 'vent', give: 'book', say: 'You pry the vent open. Someone hid a notebook in there!' } }, alt: [['vent', { look: 'An open vent.' }]] },
        { id: 'lamp', e: '🏮', n: 'Brass lamp', x: 78, y: 45, lock: { k: 'letters', a: 'ADMIT', p: 'The lamp base has five letter rings.', then: { give: 'bkey', say: 'The base twists open.' } } }] },
    { n: 'Emergency brake', o: [
        { id: 'brake', e: '🚨', n: 'Emergency brake', x: 40, y: 45, s: 80, look: 'A red handle behind glass, with a keyhole below.', use: { bkey: { set: 'keyed', say: 'The key turns. The glass slides away.' } } },
        { id: 'handle', e: '🔴', n: 'Brake handle', x: 65, y: 55, if: 'keyed', lock: { k: 'sym', opts: ['⬆️', '⬇️'], a: ['⬇️', '⬇️', '⬆️'], p: 'Pull the handle.', then: { win: true } } }] }],
  h: [['case_open', 'Your suitcase code is on your ticket: carriage, berth, hour.'], ['vent', 'The vent cover is loose. The tyre iron can pry it open.'], ['lamp_open', "Read the conductor's notebook (click it twice in your bag). The lamp word is on the ticket."], ['keyed', 'Use the brake key on the emergency brake.'], ['never', 'The notebook says how to pull the brake handle.']] },

{ id: 'lab', e: '🧪', n: "Dr. Fizzwick's Lab", c: ['#065f46', '#02130e'], tag: 'The door handle has been shrunk to the size of an ant.',
  story: "You're house-sitting for Dr. Fizzwick, inventor. Before leaving for her holiday, she tested her Shrink Ray on a fly... and missed. The door handle is now the size of an ant, and you're locked in. Luckily, she was also halfway through building an Embiggening Ray.",
  end: "You turn the normal-sized handle and step out. A postcard taped to the outside reads: \"Back Monday! Don't touch anything. - Dr. F\" Oops.",
  items: { lens: ['🔍', 'Lens', 'A big glass lens.'], batt: ['🔋', 'Mega battery', 'Crackling with power.'], coil: ['🌀', 'Copper coil', 'Springy.'], focus: ['🔦', 'Lens and coil', 'Half a ray.'], ray: ['🔫', 'Embiggening Ray', 'It hums.'] },
  walls: [
    { n: 'Workbench', o: [
        { id: 'notes', e: '📝', n: "Dr. F's notes", x: 22, y: 55, read: "EMBIGGENING RAY\n\nLens + coil, then add the battery.\nCalibrate before use: GREEN, GREEN, PURPLE.\nDO NOT embiggen the hamster again." },
        { id: 'scope', e: '🔬', n: 'Microscope', x: 50, y: 55, give: 'lens', stay: 1, say: 'You unscrew the big lens.', alt: [['g_scope', { look: 'A microscope with no lens.' }]] },
        { id: 'ham', e: '🐹', n: 'Hamster', x: 80, y: 60, s: 90, look: 'A hamster the size of a dog stares at you. It seems friendly.' }] },
    { n: 'Cold storage', o: [
        { id: 'fridge', e: '🧊', n: 'Specimen fridge', x: 30, y: 52, s: 90, lock: { k: 'digits', a: '687', p: 'A sticky note: "Fridge = atomic numbers of C, O, N"', then: { give: 'batt', say: 'Behind a jar of something green:' } } },
        { id: 'ptable', e: '📊', n: 'Periodic table poster', x: 70, y: 35, look: 'H 1 · He 2 · Li 3 · Be 4 · B 5 · C 6 · N 7 · O 8 · F 9 · Ne 10' }] },
    { n: 'Robot arm', o: [
        { id: 'arm', e: '🦾', n: 'Robot arm', x: 35, y: 50, s: 90, lock: { k: 'sym', opts: ['⬆️', '➡️', '⬇️', '⬅️'], a: ['⬆️', '➡️', '⬇️', '⬅️'], p: 'The arm holds a copper coil tight. Its panel has four arrows.', then: { give: 'coil', say: 'The arm waves hello and lets go.' } } },
        { id: 'manual', e: '📘', n: 'Robot manual', x: 72, y: 66, read: "ROBO-ARM MANUAL\n\nTo make it wave hello: UP, RIGHT, DOWN, LEFT.\nTo make it make toast: (page torn out)" }] },
    { n: 'The door', o: [
        { id: 'handle', e: '🚪', n: 'Door', x: 35, y: 50, s: 110, look: "The handle has been shrunk to the size of an ant. You can't turn it.", use: { ray: { keep: true, if: 'cal', no: 'The ray sputters. It needs calibrating first.', set: 'big', say: 'ZZZAP! The handle grows back to normal size.' } }, alt: [['big', { act: { win: true } }]] },
        { id: 'calib', e: '🎛️', n: 'Ray calibrator', x: 75, y: 55, lock: { k: 'sym', col: 1, opts: ['green', 'purple', 'red', 'blue'], a: ['green', 'green', 'purple'], if: 'has:ray', no: 'A calibrator stand, for some kind of ray.', p: 'Set the calibration.', then: { set: 'cal', say: 'The ray hums at the perfect pitch.' } } }] }],
  mix: [['lens', 'coil', { set: 'f1', give: 'focus', say: 'You fit the coil around the lens.' }], ['focus', 'batt', { set: 'f2', give: 'ray', say: 'Battery in. The Embiggening Ray is complete!' }]],
  h: [['g_scope', 'Read the notes. A lens is in the microscope.'], ['fridge_open', 'The fridge code is atomic numbers. There is a poster.'], ['arm_open', 'The robot arm manual says how to make it wave.'], ['f1', 'Combine the lens and the coil (click one, then the other).'], ['f2', 'Add the battery to finish the ray.'], ['cal', 'Calibrate the ray at the calibrator by the door.'], ['big', 'Zap the tiny door handle with the ray.'], ['never', 'Open the door!']] },

{ id: 'dungeon', e: '🏰', n: 'Grimhold Dungeon', c: ['#292524', '#0a0908'], tag: 'Accused of stealing the king\'s pie. You didn\'t do it.',
  story: "Somebody stole the King of Grimhold's birthday pie, and the guards found you nearby with crumbs on your shirt (they were from your own sandwich). Now you're in the dungeon, and the trial is at dawn. Escape, and find the real pie thief.",
  end: "\"Crust,\" you say. The gate guard waves you through, and you march straight to the king holding Sergeant Bunt's gravy-written napkin. The sergeant confesses at once. The king gives you a slice of the next pie.",
  items: { bone: ['🦴', 'Bone', 'An old bone. Eww.'], keys: ['🔑', 'Keyring', 'Three keys: a moon, a sun and a star.'], napkin: ['🥧', 'Crumby napkin', 'Pie crumbs wrapped in a napkin, with writing on it.', "Written on the napkin in gravy:\n\n\"Guards' gate password this week: CRUST.\nAlso, the pie was delicious.\n- Sergeant Bunt\""] },
  walls: [
    { n: 'Your cell', o: [
        { id: 'straw', e: '🌾', n: 'Pile of straw', x: 25, y: 72, give: 'bone', say: 'You dig through the straw...' },
        { id: 'scratch', e: '🧱', n: 'Scratched wall', x: 50, y: 35, s: 80, read: "Scratched by a hundred prisoners:\n\n\"The cell door has three locks: MOON, SUN, STAR.\nMoon before Sun. Star always last.\"\n\n\"I didn't steal the pie either. - Tom\"" },
        { id: 'cdoor', e: '🚪', n: 'Cell door', x: 80, y: 50, s: 100, lock: { k: 'sym', opts: ['⭐', '🌙', '☀️'], a: ['🌙', '☀️', '⭐'], if: 'has:keys', no: 'Three keyholes, shaped like a moon, a sun and a star. You need keys.', p: 'Turn the keys in order.', then: { set: 'out', say: 'Clunk, clunk, clunk. The cell door swings open.' } } }] },
    { n: 'The bars', o: [
        { id: 'dog', e: '🐕', n: 'Guard dog', x: 50, y: 60, s: 90, look: 'A big, drooly guard dog lies just outside the bars. A keyring hangs from its collar.', use: { bone: { set: 'dog', give: 'keys', say: 'The dog flops down with the bone. You gently unhook the keyring from its collar.' } }, alt: [['dog', { look: 'The dog chews happily.' }]] }] },
    { n: 'Guard room', if: 'out', o: [
        { id: 'dice', e: '🎲', n: 'Dice game', x: 25, y: 55, look: 'Three dice left mid-game: ⚀ ⚄ ⚂' },
        { id: 'tdrawer', e: '🗄️', n: 'Table drawer', x: 45, y: 70, lock: { k: 'digits', a: '153', p: 'Three number dials. Scratched beside it: "Same as the dice, lads."', then: { give: 'napkin', say: 'Inside: a napkin full of pie crumbs!' } } },
        { id: 'torch', e: '🔥', n: 'Wall torch', x: 62, y: 30, look: 'A torch flickers on the wall.' },
        { id: 'gate', e: '🚪', n: 'Dungeon gate', x: 84, y: 50, s: 100, lock: { k: 'text', a: 'CRUST', p: 'A slot in the gate. A gruff voice: "Password?"', then: { win: true } } }] }],
  h: [['g_straw', 'Search the straw in your cell.'], ['dog', 'The guard dog has keys on its collar. Dogs love bones.'], ['out', 'The scratched wall explains the key order for the cell door.'], ['tdrawer_open', 'The drawer code is on the dice.'], ['never', 'Read the napkin (click it twice in your bag) for the gate password.']] },

{ id: 'radio', e: '📻', n: 'Radio KRKT', c: ['#7f1d1d', '#1a0505'], tag: '1962. A storm, a dead studio, and a mystery caller.',
  story: "1962. You're the late-night DJ at Radio KRKT, \"The Rocket\". A storm knocked out the power, and the studio's brand-new electric door locked itself. Then the phone line went dead too. The only way to call for help is the station's own transmitter.",
  end: "Dot dot dot, dash dash dash, dot dot dot. Within minutes, headlights sweep the car park and the doors click open. You finish your show from the diner across the road, and it's the most listened-to broadcast in KRKT history.",
  items: { fuse: ['🔌', 'Fuse', 'A spare fuse.'], tkey: ['🗝️', 'Transmitter key', 'Labelled TX.'] },
  walls: [
    { n: 'The studio', o: [
        { id: 'crate', e: '📦', n: 'Record crate', x: 20, y: 66, give: 'fuse', say: 'Flipping through the records... the sleeve of "Blue Moon" is lumpy.' },
        { id: 'fbox', e: '🔲', n: 'Fuse box', x: 45, y: 35, look: 'One fuse is blown. Everything is dark.', use: { fuse: { set: 'power', say: 'You swap the fuse. The studio lights flicker on, and the phone rings!' } }, alt: [['power', { look: 'All fuses good.' }]] },
        { id: 'phone', e: '☎️', n: 'Studio phone', x: 68, y: 62, look: 'Dead.', alt: [['power', { read: "A crackly voice: \"Hey, DJ! Big fan. Listen, the night man left the transmitter key in the jukebox. To get it out, play songs 3, then 1, then 4. Then get on the air and call for help the oldest way there is!\" Click." }]] },
        { id: 'mic', e: '🎙️', n: 'Microphone', x: 86, y: 45, look: 'ON AIR... if only the transmitter were running.' }] },
    { n: 'The lounge', o: [
        { id: 'juke', e: '🎵', n: 'Jukebox', x: 35, y: 50, s: 90, lock: { k: 'digits', a: '314', if: 'power', no: 'The jukebox is dark without power.', p: 'Pick three songs by number.', then: { give: 'tkey', say: 'The jukebox plays three songs... then drops a key into the coin tray.' } } },
        { id: 'neon', e: '🪧', n: 'Neon sign', x: 72, y: 30, look: 'KRKT 98.7 FM - "The Rocket!"' }] },
    { n: 'Transmitter room', o: [
        { id: 'tdoor', e: '🚪', n: 'Transmitter room door', x: 20, y: 50, s: 100, look: 'Locked.', use: { tkey: { set: 'tr', say: 'The transmitter room is open.' } }, alt: [['tr', { look: 'Open.' }]] },
        { id: 'dial', e: '📡', n: 'Frequency dial', x: 55, y: 40, if: 'tr', lock: { k: 'digits', a: '987', p: 'Set the station frequency (three digits).', then: { set: 'freq', say: "The transmitter warms up on the station's own frequency." } } },
        { id: 'mkey', e: '📟', n: 'Morse key', x: 80, y: 62, if: 'freq', lock: { k: 'text', a: 'SOS', p: 'Tap out the oldest call for help there is.', then: { win: true } } }] }],
  h: [['power', 'The fuse box needs a fuse. DJs keep all sorts in their record sleeves.'], ['juke_open', 'Answer the phone. The caller tells you which songs to play.'], ['tr', 'Use the key on the transmitter room door.'], ['freq', 'Set the transmitter to the frequency on the neon sign.'], ['never', 'The oldest call for help in Morse code has three letters.']] },

{ id: 'tree', e: '🌳', n: 'The Oak Street Treehouse', c: ['#365314', '#0d1604'], tag: 'The ladder only comes down for the secret password.',
  story: "You've just joined the Oak Street Detectives, and they left you alone in the treehouse as your first test. The rope ladder only drops with today's secret password, and it's nearly dinner time. Prove you're a real detective.",
  end: "The rope ladder unrolls to the grass, and three grinning detectives pop out from behind the hedge. \"You passed! Welcome to the club, Detective.\" You're home just in time for dinner.",
  items: { ring: ['💍', 'Decoder ring', 'The official club decoder ring.', "DECODER RING\n\nTurn each letter BACK by one:\nB → A, C → B, D → C ...\nZ → Y"], torch: ['🔦', 'Flashlight', 'A club flashlight.'] },
  walls: [
    { n: 'Club wall', o: [
        { id: 'rules', e: '📜', n: 'Club rules', x: 22, y: 45, read: "OAK STREET DETECTIVES - RULES\n\n1. No grown-ups.\n2. The ladder only comes down with today's password.\n3. Today's password is hidden in the treehouse, in code.\n4. Real detectives use the decoder ring." },
        { id: 'photo', e: '📷', n: 'Club photo', x: 52, y: 30, look: 'Four kids in deerstalker hats, grinning.' },
        { id: 'comics', e: '📚', n: 'Comic stack', x: 78, y: 68, give: 'ring', say: 'Between two comics:' }] },
    { n: 'Snack corner', o: [
        { id: 'jar', e: '🫙', n: 'Snack jar', x: 25, y: 60, lock: { k: 'digits', a: '463', p: 'Jar lock note: "Members in the photo, stickers on the trapdoor, marbles in the cup."', then: { give: 'torch', say: 'Under the gummy bears:' } } },
        { id: 'trap', e: '🚪', n: 'Trapdoor', x: 55, y: 75, look: 'Six stickers on the trapdoor: a dog, a star, a rocket, a pizza, a cat and a moon.' },
        { id: 'cup', e: '🥤', n: 'Cup of marbles', x: 80, y: 55, look: 'Three marbles rattle in the cup.' }] },
    { n: 'Under the roof', o: [
        { id: 'dark', e: '⬛', n: 'Dark corner', x: 35, y: 35, s: 100, if: '!lit', look: 'Too dark to see.', use: { torch: { keep: true, set: 'lit', say: 'Your flashlight finds chalk letters on a beam.' } } },
        { id: 'beam', e: '🪵', n: 'Chalked beam', x: 35, y: 35, if: 'lit', look: 'Chalked on the beam: M B E E F S' },
        { id: 'lever', e: '🎚️', n: 'Ladder lever', x: 75, y: 55, lock: { k: 'letters', a: 'LADDER', p: 'Six letter wheels. Then the rope ladder drops.', then: { win: true } } }] }],
  h: [['g_comics', 'Read the club rules. You need the decoder ring. Look through the comics.'], ['jar_open', 'Count the members in the photo, the stickers on the trapdoor and the marbles in the cup.'], ['lit', 'The corner under the roof is dark. Use the flashlight.'], ['never', 'Decode the chalked letters with the decoder ring (click it twice to read it).']] },

{ id: 'gallery', e: '🖼️', n: 'The Marlowe Gallery', c: ['#1e1b4b', '#07061a'], tag: 'A forger swapped a painting and locked the doors.',
  story: "You're an art restorer who stayed late at the Marlowe Gallery. At ten o'clock every door locked, and a note appeared on your workbench: \"One of these paintings is mine now. Find it if you can. - V.\" A forger has swapped a painting, and the doors won't open until 8 am... unless you find the security override.",
  end: "The doors unlock. You hand the guards the forger's code and point at the lady's left hand. By noon, the real painting is found in a van outside town, and V. is in handcuffs. Showing off never pays.",
  items: { uv: ['🔦', 'UV lamp', 'Shows hidden paint and ink.'] },
  walls: [
    { n: 'East hall', o: [
        { id: 'cat', e: '📖', n: 'Catalogue', x: 18, y: 60, read: "MARLOWE GALLERY - CATALOGUE\n\n1. Sunflowers at Noon - twelve sunflowers in a blue jug.\n2. The Red Boat - a fishing boat with a single sail.\n3. Lady with a Fan - she holds her fan in her RIGHT hand.\n4. Harbour Night - three stars over the harbour." },
        { id: 'p1', e: '🌻', n: 'Sunflowers at Noon', x: 45, y: 38, s: 80, look: 'You count twelve sunflowers in a blue jug.', use: { uv: { keep: true, say: 'Nothing glows. This one is real.' } } },
        { id: 'p2', e: '⛵', n: 'The Red Boat', x: 75, y: 38, s: 80, look: 'A red fishing boat with one sail.', use: { uv: { keep: true, say: 'Nothing glows. This one is real.' } } }] },
    { n: 'West hall', o: [
        { id: 'p3', e: '👒', n: 'Lady with a Fan', x: 30, y: 38, s: 80, look: 'An elegant lady in a sun hat holds a fan in her left hand.', use: { uv: { keep: true, set: 'fake', say: 'Under the UV light, glowing letters appear in the corner: "FORGED BY V. OVERRIDE CODE 7251." The forger was showing off.' } } },
        { id: 'p4', e: '🌃', n: 'Harbour Night', x: 70, y: 38, s: 80, look: 'Three stars shine over a dark harbour.', use: { uv: { keep: true, say: 'Nothing glows. This one is real.' } } }] },
    { n: 'Workshop', o: [
        { id: 'kit', e: '🧰', n: "Your restorer's kit", x: 25, y: 64, lock: { k: 'digits', a: '1888', p: 'Your own kit. You set the code to the year on the gallery plaque, of course.', then: { give: 'uv' } } },
        { id: 'plaque', e: '🪧', n: 'Gallery plaque', x: 52, y: 30, look: 'MARLOWE GALLERY · FOUNDED 1888' },
        { id: 'panel', e: '🔢', n: 'Security panel', x: 80, y: 50, lock: { k: 'digits', a: '7251', if: 'fake', no: 'DOORS LOCKED UNTIL 8:00 AM. OVERRIDE CODE REQUIRED. (You have no idea what it is.)', p: 'Enter the override code.', then: { win: true } } }] }],
  h: [['kit_open', 'Your kit code is the year on the gallery plaque.'], ['fake', "The catalogue describes each painting. One doesn't match. Check it with the UV lamp."], ['never', 'Enter the code the forger left, on the security panel.']] },

{ id: 'arch', e: '🗝️', n: "The Architect's Study", c: ['#3f3f46', '#0b0b0d'], tag: 'The last room. Built by the one who built them all.',
  story: "Every room you have escaped was designed by the same reclusive puzzle architect: Mx. Keystone. Tonight, an invitation arrived: \"Come and see my study.\" The door locked behind you, of course. On the desk, a letter waits.",
  end: "The plain door opens onto sunlight. On the step, a note: \"Told you. You can find your way out of anything. - K.\" Somewhere, a new room is already being built.",
  items: { blue: ['📐', 'Blueprint', 'A blueprint of this study.', "BLUEPRINT - THE ARCHITECT'S STUDY\n\nThe globe opens to the word written above every way out you have ever found.\nThe door asks one last question. Answer it honestly."], key: ['🗝️', 'Old key', 'Plain and well worn.'] },
  walls: [
    { n: 'The models', o: [
        { id: 'models', e: '🏛️', n: 'Shelf of tiny rooms', x: 35, y: 45, s: 90, lock: { k: 'sym', opts: ['Nursery', 'Tomb', 'Lighthouse', 'Station', 'Bakery'], a: ['Lighthouse', 'Bakery', 'Tomb', 'Station', 'Nursery'], p: 'Five tiny models of rooms you know. A card: "Put them in the order you escaped them."', then: { give: 'blue', say: 'A drawer opens under the shelf.' } } },
        { id: 'letter', e: '✉️', n: 'Letter', x: 75, y: 60, read: "Dear escaper,\n\nI built every room you have walked out of: the lighthouse, the bakery, the tomb, the station, the nursery, and all the rest.\n\nI built them because I was once stuck somewhere for a very long time, and I wanted the world to be full of rooms that let you out.\n\nThis is the last one. Use everything you have learned.\n\n- Mx. Keystone" }] },
    { n: 'The desk', o: [
        { id: 'globe', e: '🌍', n: 'Globe', x: 35, y: 48, s: 90, lock: { k: 'letters', a: 'EXIT', if: 'has:blue', no: "A globe on a stand. It doesn't spin. There are letter dials hidden in its base.", p: 'Four letter dials in the base.', then: { give: 'key', say: 'The globe splits open like an orange.' } } },
        { id: 'clock', e: '🕰️', n: 'Clock', x: 72, y: 35, look: 'The hands point to twenty past. Twenty rooms, perhaps.' }] },
    { n: 'The door', o: [
        { id: 'door', e: '🚪', n: 'Plain door', x: 40, y: 48, s: 110, look: 'A plain wooden door with a keyhole.', use: { key: { set: 'keyed', say: 'The key turns. Two number dials glow beside the door.' } } },
        { id: 'dials', e: '🔢', n: 'Number dials', x: 72, y: 45, if: 'keyed', lock: { k: 'digits', a: '19', p: '"How many rooms did you escape to reach this one?"', then: { win: true } } }] }],
  h: [['models_open', 'Put the models in the order of the first five rooms.'], ['globe_open', 'Read the blueprint (click it twice in your bag). What sign hangs above every way out?'], ['keyed', 'Use the old key on the door.'], ['never', 'You escaped nineteen rooms to get here.']] }
];
