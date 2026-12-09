      return {
        ...structuredClone(defaultSave),
        ...parsed,
        upgrades: { ...defaultSave.upgrades, ...(parsed.upgrades || {}) }
      };
    } catch {
      return structuredClone(defaultSave);
    }
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {}
  }

  const state = {
    station: 0,
    selectedTool: { type: 'dough', id: 'dough' },
    customer: null,
    nextCustomerTimer: 1.2,
    pizza: createEmptyPizza(),
    holdingBoxedPizza: false
  };

  function createEmptyPizza() {
    const sauceLayer = document.createElement('canvas');
    sauceLayer.width = 420;
    sauceLayer.height = 420;
    const cheeseLayer = document.createElement('canvas');
    cheeseLayer.width = 420;
    cheeseLayer.height = 420;

    return {
      location: 'none', // 'none' | 'prep' | 'oven' | 'cut' | 'boxed'
      hasDough: false,
      stretch: 0,
      sauceId: null,
      sauceCoverage: 0,
      sauceLayer,
      cheeseId: null,
      cheeseCoverage: 0,
      cheeseLayer,
      toppings: [],
      bakeProgress: 0,
      ovenBellRung: false,
      cuts: [],
      isBoxed: false,
      boxAnimProgress: 0
    };
  }

  /* ==========================================================================
     5. CANVAS 2D VECTOR DRAWING FOR ALL 15 PIZZA TOPPINGS
  ========================================================================== */
  function drawToppingVector(ctx, id, x, y, angle = 0, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    // Subtle drop shadow for depth on pizza
    ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 1.5;
    ctx.shadowOffsetY = 2;

    switch (id) {
      case 'pepperoni': {
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fca5a5';
        [[-5, -4], [4, -6], [6, 3], [-4, 6], [0, 0]].forEach(([fx, fy]) => {
          ctx.beginPath();
          ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case 'mushroom': {
        ctx.fillStyle = '#d6ccc2';
        ctx.fillRect(-4, 0, 8, 12);
        ctx.fillStyle = '#a89f91';
        ctx.beginPath();
        ctx.arc(0, 1, 14, Math.PI, 0);
        ctx.quadraticCurveTo(14, 5, 6, 4);
        ctx.lineTo(-6, 4);
        ctx.quadraticCurveTo(-14, 5, -14, 1);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#6b5e50';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        break;
      }
      case 'pepper': {
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 4.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 11, -0.4, Math.PI + 0.5);
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 11, -0.3, Math.PI + 0.4);
        ctx.stroke();
        break;
      }
      case 'olive': {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'sausage': {
        ctx.fillStyle = '#854d0e';
        ctx.beginPath();
        ctx.moveTo(-9, -4);
        ctx.quadraticCurveTo(-2, -11, 7, -6);
        ctx.quadraticCurveTo(13, 1, 8, 8);
        ctx.quadraticCurveTo(-1, 11, -8, 5);
        ctx.closePath();
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#ca8a04';
        ctx.beginPath();
        ctx.arc(-2, -2, 2, 0, Math.PI * 2);
        ctx.arc(4, 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'onion': {
        ctx.strokeStyle = '#7e22ce';
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0.2, Math.PI * 1.45);
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#e9d5ff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0.25, Math.PI * 1.4);
        ctx.stroke();
        break;
      }
      case 'bacon': {
        ctx.fillStyle = '#9a3412';
        ctx.beginPath();
        ctx.roundRect(-15, -5, 30, 10, 4);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#fed7aa';
        ctx.fillRect(-13, -2, 26, 2.5);
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(-13, 1.5, 26, 2);
        break;
      }
      case 'pineapple': {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(-11, 8);
        ctx.lineTo(0, -11);
        ctx.lineTo(11, 8);
        ctx.closePath();
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        break;
      }
      case 'jalapeno': {
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = '#bef264';
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        [[-2, -2], [2, 1], [-1, 3]].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case 'basil': {
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.quadraticCurveTo(12, -4, 0, 14);
        ctx.quadraticCurveTo(-12, -4, 0, -14);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(0, 11);
        ctx.stroke();
        break;
      }
      case 'garlic': {
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.quadraticCurveTo(10, -3, 7, 7);
        ctx.quadraticCurveTo(0, 11, -7, 7);
        ctx.quadraticCurveTo(-10, -3, 0, -11);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        break;
      }
      case 'prosciutto': {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(-14, 3);
        ctx.quadraticCurveTo(-8, -9, 3, -5);
        ctx.quadraticCurveTo(11, -2, 14, -7);
        ctx.quadraticCurveTo(15, 5, 5, 7);
        ctx.quadraticCurveTo(-5, 6, -14, 3);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#ffe4e6';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-9, 1);
        ctx.quadraticCurveTo(0, -3, 10, 0);
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  /* ==========================================================================
     6. CAMERA NAVIGATION, UI ICON INJECTION & HUD UPDATES
  ========================================================================== */
  const cameraTrack = document.getElementById('camera-track');
  const navBtns = document.querySelectorAll('.nav-station-btn');

  function injectStaticIcons() {
    document.getElementById('ico-day').innerHTML = getUiIconSVG('day');
    document.getElementById('ico-cash').innerHTML = getUiIconSVG('cash');
    document.getElementById('ico-star').innerHTML = getUiIconSVG('star');
    document.getElementById('ico-shop').innerHTML = getUiIconSVG('shop');
    document.getElementById('ico-audio').innerHTML = getUiIconSVG('soundOn');
    document.getElementById('ico-settings').innerHTML = getUiIconSVG('settings');
    document.getElementById('ico-tipjar').innerHTML = getIngredientSVG('espressoTipJar');
    document.getElementById('ico-to-oven').innerHTML = getUiIconSVG('flame');
    document.getElementById('ico-oven-btn').innerHTML = getUiIconSVG('flame');
    document.getElementById('ico-pack-box').innerHTML = getUiIconSVG('box');
    document.getElementById('modal-shop-ico').innerHTML = getUiIconSVG('shop');

    document.getElementById('nav-ico-0').innerHTML = getUiIconSVG('bell');
    document.getElementById('nav-ico-1').innerHTML = getUiIconSVG('pizzaSlice');
    document.getElementById('nav-ico-2').innerHTML = getUiIconSVG('flame');
    document.getElementById('nav-ico-3').innerHTML = getUiIconSVG('cutter');
  }

  function setStation(index) {
    const next = Math.max(0, Math.min(3, index));
    if (next !== state.station) {
      cameraTrack.classList.remove('pov-walking');
      void cameraTrack.offsetWidth;
      cameraTrack.classList.add('pov-walking');
    }
    state.station = next;
    cameraTrack.style.transform = `translate3d(-${state.station * 100}vw, 0, 0)`;
    navBtns.forEach((btn, idx) => {
      btn.classList.toggle('active', idx === state.station);
    });
    sfx.playClick();
    updateCursorTool();
    updateStationBadges();
  }

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      setStation(Number(btn.dataset.station));
    });
  });

  function showToast(msg) {
    const el = document.getElementById('toast-banner');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function updateHUD() {
    document.getElementById('hud-day').textContent = `Day ${save.day}`;
    document.getElementById('hud-cash').textContent = `$${save.cash.toFixed(2)}`;
    const avgStar = save.ratingCount > 0 ? (save.ratingSum / save.ratingCount).toFixed(1) : '5.0';
    document.getElementById('hud-stars').textContent = avgStar;

    const lockedItems = [
      ...CATALOG.sauces.filter(s => !save.unlockedSauces.includes(s.id)),
      ...CATALOG.toppings.filter(t => !save.unlockedToppings.includes(t.id)),
      ...CATALOG.upgrades.filter(u => !save.upgrades[u.id])
    ];
    const canAffordSomething = lockedItems.some(item => save.cash >= item.price);
    document.getElementById('shop-affordable-badge').style.display = canAffordSomething ? 'inline-block' : 'none';

    const tipJar = document.getElementById('tip-jar-display');
    const tipLabel = document.getElementById('tip-bonus-label');
    if (save.upgrades.espressoTipJar) {
      tipJar.classList.add('fancy');
      tipLabel.textContent = '+35% Tips & Patience';
    } else {
      tipJar.classList.remove('fancy');
      tipLabel.textContent = 'Standard';
    }

    // Update radial gauge sweet spot arc if Turbo Oven owned
    const sweetArc = document.getElementById('gauge-sweet-arc');
    if (sweetArc) {
      if (save.upgrades.turboOven) {
        sweetArc.setAttribute('d', 'M 36 23 A 46 46 0 0 1 88 26');
      } else {
        sweetArc.setAttribute('d', 'M 42 19 A 46 46 0 0 1 82 22');
      }
    }

    updateStationBadges();
  }

  function updateStationBadges() {
    const b0 = document.getElementById('badge-station-0');
    const b1 = document.getElementById('badge-station-1');
    const b2 = document.getElementById('badge-station-2');
    const b3 = document.getElementById('badge-station-3');

    const needsCounter = (state.customer && state.customer.status === 'ordering') || state.holdingBoxedPizza;
    b0.classList.toggle('visible', !!needsCounter && state.station !== 0);

    const needsPrep = state.customer && state.customer.status === 'waiting' && state.pizza.location === 'none' && !state.holdingBoxedPizza;
    b1.classList.toggle('visible', !!needsPrep && state.station !== 1);

    const sweetStart = save.upgrades.turboOven ? 0.42 : 0.48;
    const ovenReady = state.pizza.location === 'oven' && state.pizza.bakeProgress >= sweetStart;
    b2.classList.toggle('visible', ovenReady && state.station !== 2);

    const cutReady = state.pizza.location === 'cut' && !state.pizza.isBoxed;
    b3.classList.toggle('visible', cutReady && state.station !== 3);
  }

  /* ==========================================================================
     7. FIRST-PERSON CURSOR FOLLOWER
  ========================================================================== */
  const fpCursor = document.getElementById('fp-cursor');
  const fpSvg = document.getElementById('fp-tool-svg');
  const fpLabel = document.getElementById('fp-tool-label');

  window.addEventListener('pointermove', (e) => {
    fpCursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
  }, { passive: true });

  function updateCursorTool() {
    if (state.holdingBoxedPizza) {
      fpLabel.textContent = 'Hot Pizza Box';
      fpSvg.innerHTML = `<svg viewBox="0 0 48 48"><rect x="6" y="14" width="36" height="22" rx="4" fill="#d97706" stroke="#78350f" stroke-width="2.5"/><path d="M6 18 L24 25 L42 18" fill="none" stroke="#fef3c7" stroke-width="2"/><circle cx="24" cy="21" r="4" fill="#dc2626"/></svg>`;
      return;
    }

    if (state.station === 0) {
      fpLabel.textContent = 'Chef Hand';
      fpSvg.innerHTML = `<svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="11" fill="#f5cba7" stroke="#8d5524" stroke-width="2"/><rect x="15" y="10" width="4" height="12" rx="2" fill="#f5cba7" stroke="#8d5524" stroke-width="1.5"/><rect x="20" y="8" width="4" height="14" rx="2" fill="#f5cba7" stroke="#8d5524" stroke-width="1.5"/><rect x="25" y="9" width="4" height="13" rx="2" fill="#f5cba7" stroke="#8d5524" stroke-width="1.5"/><rect x="30" y="12" width="4" height="11" rx="2" fill="#f5cba7" stroke="#8d5524" stroke-width="1.5"/></svg>`;
      return;
    }

    if (state.station === 1) {
      const t = state.selectedTool;
      if (t.type === 'dough') {
        fpLabel.textContent = save.upgrades.doughRoller ? 'Dough Roller' : 'Stretch Dough';
        fpSvg.innerHTML = getIngredientSVG('doughRoller');
      } else if (t.type === 'sauce') {
        const sObj = CATALOG.sauces.find(s => s.id === t.id) || CATALOG.sauces[0];
        fpLabel.textContent = sObj.short;
        fpSvg.innerHTML = getIngredientSVG(sObj.id);
      } else if (t.type === 'cheese') {
        fpLabel.textContent = 'Mozzarella';
        fpSvg.innerHTML = getIngredientSVG('mozzarella');
      } else if (t.type === 'topping') {
        const topObj = CATALOG.toppings.find(x => x.id === t.id);
        fpLabel.textContent = topObj ? topObj.name : 'Topping';
        fpSvg.innerHTML = getIngredientSVG(t.id);
      }
      return;
    }

    if (state.station === 2) {
      fpLabel.textContent = 'Wooden Peel';
      fpSvg.innerHTML = `<svg viewBox="0 0 48 48"><rect x="14" y="8" width="20" height="22" rx="6" fill="#d4a373" stroke="#7c2d12" stroke-width="2"/><rect x="22" y="30" width="4" height="15" rx="2" fill="#8d5524"/></svg>`;
      return;
    }

    if (state.station === 3) {
      fpLabel.textContent = 'Rotary Cutter';
      fpSvg.innerHTML = `<svg viewBox="0 0 48 48"><circle cx="28" cy="18" r="11" fill="#e2e8f0" stroke="#475569" stroke-width="2.5"/><circle cx="28" cy="18" r="3" fill="#64748b"/><path d="M21 25 L10 38" stroke="#dc2626" stroke-width="6" stroke-linecap="round"/></svg>`;
    }
  }

  /* ==========================================================================
     8. STATION 1: CUSTOMER GENERATOR, ORDERING & ITEMIZED RECEIPT
  ========================================================================== */
  const FIRST_NAMES = ['Marco', 'Lucia', 'Sofia', 'Matteo', 'Elena', 'Giovanni', 'Chiara', 'Luca', 'Aria', 'Lorenzo', 'Giulia', 'Nico'];
  const SKIN_TONES = ['#f9d5b8', '#eab892', '#c98e63', '#8d5524', '#f3c6a5'];
  const SHIRT_COLORS = ['#dc2626', '#2563eb', '#16a34a', '#7c3aed', '#ea580c', '#0d9488', '#db2777'];
  const HAIR_COLORS = ['#1e1b18', '#4a2c18', '#92400e', '#d97706', '#64748b'];

  function generateCustomerSVG(appearance, mood = 'happy') {
    const { skin, shirt, hair, hasHat, hasGlasses } = appearance;
    const mouthPath = mood === 'happy'
      ? 'M 42 54 Q 50 62 58 54'
      : mood === 'neutral'
      ? 'M 43 56 L 57 56'
      : 'M 42 59 Q 50 52 58 59';

    return `
      <svg width="145" height="165" viewBox="0 0 100 115" style="filter: drop-shadow(0 8px 14px rgba(0,0,0,0.35));">
        <path d="M 16 115 C 16 84, 84 84, 84 115 Z" fill="${shirt}" stroke="#1e293b" stroke-width="2.5"/>
        <rect x="43" y="68" width="14" height="16" rx="5" fill="${skin}"/>
        <ellipse cx="50" cy="46" rx="22" ry="25" fill="${skin}" stroke="#1e293b" stroke-width="2.2"/>
        <path d="M 28 42 C 26 20, 74 20, 72 42 C 68 30, 32 30, 28 42 Z" fill="${hair}"/>
        ${hasHat ? `<path d="M 26 30 L 74 30 L 68 14 L 32 14 Z" fill="#334155" stroke="#0f172a" stroke-width="2"/><rect x="20" y="29" width="60" height="5" rx="2.5" fill="#1e293b"/>` : ''}
        <circle cx="42" cy="44" r="2.8" fill="#0f172a"/>
        <circle cx="58" cy="44" r="2.8" fill="#0f172a"/>
        ${hasGlasses ? `<circle cx="42" cy="44" r="6.5" fill="none" stroke="#1e293b" stroke-width="1.8"/><circle cx="58" cy="44" r="6.5" fill="none" stroke="#1e293b" stroke-width="1.8"/><line x1="48.5" y1="44" x2="51.5" y2="44" stroke="#1e293b" stroke-width="1.8"/>` : ''}
        <path d="${mouthPath}" fill="none" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round"/>
      </svg>
    `;
  }

  function generateOrder() {
    const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];

    const sauceId = rand(save.unlockedSauces);
    const cheeseId = 'mozzarella';

    const pool = [...save.unlockedToppings];
    const maxToppings = Math.min(pool.length, save.servedCount < 2 ? 2 : save.servedCount < 5 ? 3 : 4);
    const count = 1 + Math.floor(Math.random() * maxToppings);
    const chosenToppings = [];
    while (chosenToppings.length < count && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      chosenToppings.push(pool.splice(idx, 1)[0]);
    }

    const cutOptions = [
      { slices: 4, label: '4 Slices' },
      { slices: 6, label: '6 Slices' },
      { slices: 8, label: '8 Slices' }
    ];
    const cut = save.servedCount < 2 ? cutOptions[1] : rand(cutOptions);

    let basePrice = 11.5;
    if (sauceId !== 'marinara') basePrice += 2.5;
    if (save.upgrades.doughRoller) basePrice += 2.5;
    chosenToppings.forEach(tid => {
      const tObj = CATALOG.toppings.find(x => x.id === tid);
      basePrice += tObj ? tObj.baseValue : 2.5;
    });

    const sauceName = CATALOG.sauces.find(s => s.id === sauceId).short;
    const topNames = chosenToppings.map(tid => CATALOG.toppings.find(x => x.id === tid).name);

    const dialogue = `Ciao! Can I get a ${sauceName} & Mozzarella pizza with ${topNames.join(', ')}, baked Golden Crisp and cut into ${cut.label.toLowerCase()}?`;

    return {
      orderNumber: save.orderCounter++,
      sauceId,
      cheeseId,
      toppings: chosenToppings,
      bake: { label: 'Golden Crisp', target: 0.60 },
      cut,
      basePrice: Math.round(basePrice * 100) / 100,
      dialogue
