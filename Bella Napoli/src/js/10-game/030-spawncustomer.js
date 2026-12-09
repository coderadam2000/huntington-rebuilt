    };
  }

  function spawnCustomer() {
    const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const order = generateOrder();
    const appearance = {
      skin: rand(SKIN_TONES),
      shirt: rand(SHIRT_COLORS),
      hair: rand(HAIR_COLORS),
      hasHat: Math.random() > 0.65,
      hasGlasses: Math.random() > 0.68
    };

    const basePatience = save.upgrades.espressoTipJar ? 190 : 140;
    state.customer = {
      name: rand(FIRST_NAMES),
      appearance,
      order,
      status: 'ordering',
      patience: 100,
      maxPatience: basePatience
    };

    sfx.playDoorbell();
    renderCustomerUI();
    updateStationBadges();
  }

  function renderCustomerUI() {
    const entity = document.getElementById('customer-entity');
    const primaryBtn = document.getElementById('btn-counter-primary');
    const doorText = document.getElementById('door-status-text');

    if (!state.customer) {
      entity.className = 'waiting-empty';
      primaryBtn.style.display = 'none';
      doorText.textContent = 'Next guest arriving soon...';
      return;
    }

    const c = state.customer;
    entity.className = c.status === 'leaving' ? 'walking-out' : '';
    document.getElementById('customer-name').textContent = c.name;
    document.getElementById('customer-speech').textContent =
      c.status === 'ordering'
        ? c.order.dialogue
        : c.status === 'waiting'
        ? `Waiting on Order #${c.order.orderNumber}... Smells wonderful!`
        : c.leaveQuote || 'Grazie mille!';

    const mood = c.patience > 50 ? 'happy' : c.patience > 22 ? 'neutral' : 'sad';
    document.getElementById('customer-avatar-wrap').innerHTML = generateCustomerSVG(c.appearance, mood);
    document.getElementById('customer-patience-bar').style.width = `${Math.max(0, c.patience)}%`;

    if (c.status === 'ordering') {
      primaryBtn.style.display = 'inline-flex';
      primaryBtn.className = 'counter-action-btn';
      document.getElementById('ico-counter-btn').innerHTML = getUiIconSVG('notepad');
      document.getElementById('counter-btn-text').textContent = 'Take Order';
      doorText.textContent = `${c.name} is ready to order!`;
    } else if (c.status === 'waiting') {
      if (state.holdingBoxedPizza) {
        primaryBtn.style.display = 'inline-flex';
        primaryBtn.className = 'counter-action-btn serve-mode';
        document.getElementById('ico-counter-btn').innerHTML = getUiIconSVG('box');
        document.getElementById('counter-btn-text').textContent = 'Serve Order';
        doorText.textContent = `Deliver Order #${c.order.orderNumber}!`;
      } else {
        primaryBtn.style.display = 'none';
        doorText.textContent = `Preparing Order #${c.order.orderNumber}...`;
      }
    } else {
      primaryBtn.style.display = 'none';
      doorText.textContent = 'Customer departing...';
    }
  }

  function pinOrderTicket(customer) {
    const order = customer.order;
    const ticket = document.getElementById('pinned-ticket');
    ticket.classList.remove('hidden', 'collapsed');
    document.getElementById('ticket-toggle-label').textContent = 'Hide';
    document.getElementById('ticket-order-id').textContent = `#${order.orderNumber} • ${customer.name}`;

    const sauceObj = CATALOG.sauces.find(s => s.id === order.sauceId);
    const cheeseObj = CATALOG.cheeses.find(c => c.id === order.cheeseId);

    const listEl = document.getElementById('ticket-items-list');
    listEl.innerHTML = `
      <li><span class="ticket-mini-svg">${getIngredientSVG(sauceObj.id)}</span><span>${sauceObj.short}</span></li>
      <li><span class="ticket-mini-svg">${getIngredientSVG(cheeseObj.id)}</span><span>${cheeseObj.short}</span></li>
      ${order.toppings.map(tid => {
        const t = CATALOG.toppings.find(x => x.id === tid);
        return `<li><span class="ticket-mini-svg">${getIngredientSVG(tid)}</span><span>${t.name}</span></li>`;
      }).join('')}
    `;

    document.getElementById('ticket-bake-req').textContent = `Bake: ${order.bake.label}`;
    document.getElementById('ticket-cut-req').textContent = `Cut: ${order.cut.label}`;
    document.getElementById('stat-target-slices').textContent = order.cut.label;
  }

  document.getElementById('ticket-header-toggle').addEventListener('click', () => {
    const ticket = document.getElementById('pinned-ticket');
    ticket.classList.toggle('collapsed');
    document.getElementById('ticket-toggle-label').textContent =
      ticket.classList.contains('collapsed') ? 'Show' : 'Hide';
  });

  document.getElementById('btn-counter-primary').addEventListener('click', () => {
    if (!state.customer) return;
    if (state.customer.status === 'ordering') {
      sfx.playClick();
      state.customer.status = 'waiting';
      pinOrderTicket(state.customer);
      renderCustomerUI();
      showToast(`Order #${state.customer.order.orderNumber} pinned! Moving to Prep Station.`);
      setTimeout(() => setStation(1), 320);
    } else if (state.customer.status === 'waiting' && state.holdingBoxedPizza) {
      evaluateAndServeOrder();
    }
  });

  function evaluateAndServeOrder() {
    const order = state.customer.order;
    const p = state.pizza;

    // 1. Sauce & Cheese Score (25 pts)
    let baseScore = 0;
    if (p.sauceId === order.sauceId) baseScore += 12 * Math.min(1, p.sauceCoverage / 0.72);
    if (p.cheeseId === order.cheeseId) baseScore += 13 * Math.min(1, p.cheeseCoverage / 0.72);

    // 2. Topping Accuracy (35 pts)
    let toppingScore = 0;
    const placedCounts = {};
    p.toppings.forEach(t => { placedCounts[t.id] = (placedCounts[t.id] || 0) + 1; });

    const perReqWeight = 35 / Math.max(1, order.toppings.length);
    order.toppings.forEach(reqId => {
      const cnt = placedCounts[reqId] || 0;
      const ratio = Math.min(1, cnt / 6);
      toppingScore += perReqWeight * ratio;
    });
    Object.keys(placedCounts).forEach(placedId => {
      if (!order.toppings.includes(placedId)) {
        toppingScore -= Math.min(10, placedCounts[placedId] * 1.5);
      }
    });
    toppingScore = Math.max(0, toppingScore);

    // 3. Bake Quality (25 pts)
    const bakeDiff = Math.abs(p.bakeProgress - order.bake.target);
    const tolerance = save.upgrades.turboOven ? 0.42 : 0.34;
    const bakeScore = Math.max(0, 25 * (1 - bakeDiff / tolerance));

    // 4. Slice Accuracy (15 pts)
    const actualSlices = p.cuts.length === 0 ? 1 : p.cuts.length * 2;
    const sliceDiff = Math.abs(actualSlices - order.cut.slices);
    const sliceScore = sliceDiff === 0 ? 15 : sliceDiff <= 2 ? 8 : 2;

    const totalPct = Math.round(Math.min(100, Math.max(15, baseScore + toppingScore + bakeScore + sliceScore)));
    const stars = totalPct >= 90 ? 5 : totalPct >= 76 ? 4 : totalPct >= 60 ? 3 : totalPct >= 42 ? 2 : 1;

    const accuracyMult = 0.55 + (totalPct / 100) * 0.55;
    const baseEarned = Math.round(order.basePrice * accuracyMult * 100) / 100;
    const speedFactor = Math.max(0.25, state.customer.patience / 100);
    let tipEarned = Math.round(order.basePrice * 0.30 * (totalPct / 100) * speedFactor * 100) / 100;
    if (save.upgrades.espressoTipJar) tipEarned = Math.round(tipEarned * 1.35 * 100) / 100;
    const totalEarned = Math.round((baseEarned + tipEarned) * 100) / 100;

    save.cash = Math.round((save.cash + totalEarned) * 100) / 100;
    save.ratingSum += stars;
    save.ratingCount += 1;
    save.servedCount += 1;
    save.dayCustomersServed += 1;
    save.dayCashEarned = Math.round((save.dayCashEarned + totalEarned) * 100) / 100;
    persistSave();
    sfx.playCashRegister();

    // Render SVG Stars in Receipt
    const starsContainer = document.getElementById('receipt-stars');
    starsContainer.innerHTML = Array.from({ length: 5 }, (_, idx) =>
      getUiIconSVG(idx < stars ? 'star' : 'starEmpty')
    ).join('');

    const quotes = {
      5: `"Mamma mia! ${totalPct}% perfection! Best wood-fired pizza in Napoli!"`,
      4: `"Delizioso! Crispy crust and generous toppings—I'll be back!"`,
      3: `"Solid slice! Hit the spot, grazie chef."`,
      2: `"A little off from my order, though still warm."`,
      1: `"Oh no... this isn't quite what I asked for!"`
    };
    document.getElementById('receipt-quote').textContent = quotes[stars];
    document.getElementById('receipt-breakdown').innerHTML = `
      <div class="receipt-row"><span>Base Price:</span><span>$${baseEarned.toFixed(2)}</span></div>
      <div class="receipt-row"><span>Topping Accuracy:</span><span>${Math.round((toppingScore / 35) * 100)}%</span></div>
      <div class="receipt-row"><span>Bake Quality:</span><span>${Math.round((bakeScore / 25) * 100)}%</span></div>
      <div class="receipt-row"><span>Slice Accuracy (${actualSlices === 1 ? 'Uncut' : actualSlices + ' slices'}):</span><span>${Math.round((sliceScore / 15) * 100)}%</span></div>
      <div class="receipt-row" style="color:#b45309; margin-top:4px;"><span>Customer Tip ${save.upgrades.espressoTipJar ? '(+35%)' : ''}:</span><span>+$${tipEarned.toFixed(2)}</span></div>
    `;
    document.getElementById('receipt-total-cash').textContent = `+$${totalEarned.toFixed(2)}`;

    state.holdingBoxedPizza = false;
    state.pizza = createEmptyPizza();
    document.getElementById('pinned-ticket').classList.add('hidden');
    state.customer.status = 'leaving';
    state.customer.leaveQuote = stars >= 4 ? 'Grazie mille! Ciao!' : 'Arrivederci!';
    renderCustomerUI();
    updateCursorTool();
    updateHUD();
    syncPrepUI();
    syncCutUI();

    if (stars >= 4) triggerCelebrationParticles();

    const cashPill = document.getElementById('pill-cash');
    cashPill.classList.add('bump');
    setTimeout(() => cashPill.classList.remove('bump'), 300);

    document.getElementById('receipt-modal').classList.add('open');
  }

  document.getElementById('btn-receipt-continue').addEventListener('click', () => {
    sfx.playClick();
    document.getElementById('receipt-modal').classList.remove('open');
    state.customer = null;

    // Check End of Day Shift (every 3 customers served)
    if (save.dayCustomersServed >= 3) {
      openDaySummaryModal();
    } else {
      state.nextCustomerTimer = 1.2;
      renderCustomerUI();
    }
  });

  function openDaySummaryModal() {
    document.getElementById('day-modal-heading').textContent = `Day ${save.day} Complete!`;
    const avgStar = save.ratingCount > 0 ? (save.ratingSum / save.ratingCount).toFixed(1) : '5.0';
    document.getElementById('day-modal-stats').innerHTML = `
      <div class="receipt-row"><span>Customers Served Today:</span><span>${save.dayCustomersServed}</span></div>
      <div class="receipt-row" style="color:#15803d;"><span>Today's Earnings:</span><span>+$${save.dayCashEarned.toFixed(2)}</span></div>
      <div class="receipt-row"><span>Total Register Cash:</span><span>$${save.cash.toFixed(2)}</span></div>
      <div class="receipt-row"><span>Pizzeria Rating:</span><span>${avgStar} / 5.0</span></div>
    `;
    document.getElementById('day-modal').classList.add('open');
  }

  function advanceToNextDay() {
    save.day += 1;
    save.dayCustomersServed = 0;
    save.dayCashEarned = 0;
    persistSave();
    updateHUD();
    document.getElementById('day-modal').classList.remove('open');
    state.nextCustomerTimer = 1.0;
    renderCustomerUI();
    showToast(`Day ${save.day} has begun! Open for business.`);
  }

  document.getElementById('btn-day-shop').addEventListener('click', () => {
    sfx.playClick();
    openShopModal();
  });

  document.getElementById('btn-day-next').addEventListener('click', () => {
    sfx.playClick();
    advanceToNextDay();
  });

  /* ==========================================================================
     9. STATION 2: PREP BINS & HIGH-DPI PIZZA CRAFTING CANVAS
  ========================================================================== */
  function buildIngredientRail() {
    const baseRow = document.getElementById('rail-row-base');
    const topRow = document.getElementById('rail-row-toppings');

    let baseHTML = `
      <div class="ing-bin ${state.selectedTool.type === 'dough' ? 'active' : ''}" data-type="dough" data-id="dough">
        <div class="ing-swatch">${getIngredientSVG('dough')}</div>
        <span class="ing-label">Dough</span>
      </div>
    `;

    CATALOG.sauces.forEach(s => {
      const unlocked = save.unlockedSauces.includes(s.id);
      const active = state.selectedTool.type === 'sauce' && state.selectedTool.id === s.id;
      baseHTML += `
        <div class="ing-bin ${active ? 'active' : ''} ${!unlocked ? 'locked' : ''}" data-type="sauce" data-id="${s.id}">
          ${!unlocked ? `<span class="lock-tag">${getUiIconSVG('lock')}</span>` : ''}
          <div class="ing-swatch">${getIngredientSVG(s.id)}</div>
          <span class="ing-label">${s.short}</span>
        </div>
      `;
    });

    CATALOG.cheeses.forEach(c => {
      const unlocked = save.unlockedCheeses.includes(c.id);
      const active = state.selectedTool.type === 'cheese' && state.selectedTool.id === c.id;
      baseHTML += `
        <div class="ing-bin ${active ? 'active' : ''} ${!unlocked ? 'locked' : ''}" data-type="cheese" data-id="${c.id}">
          ${!unlocked ? `<span class="lock-tag">${getUiIconSVG('lock')}</span>` : ''}
          <div class="ing-swatch">${getIngredientSVG(c.id)}</div>
          <span class="ing-label">${c.short}</span>
        </div>
      `;
    });

    baseHTML += `
      <div class="ing-bin trash-bin" data-type="trash" data-id="trash" title="Discard current pizza & start over">
        <div class="ing-swatch">${getUiIconSVG('trash')}</div>
        <span class="ing-label">Trash Pie</span>
      </div>
    `;
    baseRow.innerHTML = baseHTML;

    let topHTML = '';
    CATALOG.toppings.forEach(t => {
      const unlocked = save.unlockedToppings.includes(t.id);
      const active = state.selectedTool.type === 'topping' && state.selectedTool.id === t.id;
      topHTML += `
        <div class="ing-bin ${active ? 'active' : ''} ${!unlocked ? 'locked' : ''}" data-type="topping" data-id="${t.id}">
          ${!unlocked ? `<span class="lock-tag">${getUiIconSVG('lock')}</span>` : ''}
          <div class="ing-swatch">${getIngredientSVG(t.id)}</div>
          <span class="ing-label">${t.name.replace('Cremini ', '').replace('Green ', '').replace('Sweet ', '').replace('Spicy ', '').replace('Parma ', '')}</span>
        </div>
      `;
    });
    topRow.innerHTML = topHTML;

    document.querySelectorAll('.ing-bin').forEach(bin => {
      bin.addEventListener('click', () => {
        const type = bin.dataset.type;
        const id = bin.dataset.id;

        if (bin.classList.contains('locked')) {
          sfx.playClick();
          showToast('Locked ingredient! Unlock it in the Supply Shop.');
          openShopModal();
          return;
        }

        if (type === 'trash') {
          if (state.pizza.location === 'prep' && state.pizza.hasDough) {
            sfx.playBoxFold();
            state.pizza = createEmptyPizza();
            state.selectedTool = { type: 'dough', id: 'dough' };
            buildIngredientRail();
            syncPrepUI();
            updateCursorTool();
            showToast('Pizza tossed in trash. Ready for fresh dough!');
          } else {
            showToast('Prep board is already clean!');
          }
          return;
        }

        if (type === 'dough') {
          state.selectedTool = { type: 'dough', id: 'dough' };
          if (!state.pizza.hasDough && !state.holdingBoxedPizza && state.pizza.location !== 'oven' && state.pizza.location !== 'cut') {
            placeFreshDough();
          }
        } else {
          state.selectedTool = { type, id };
        }

        sfx.playClick();
        buildIngredientRail();
        updateCursorTool();
      });
    });
  }

  function placeFreshDough() {
    state.pizza = createEmptyPizza();
    state.pizza.location = 'prep';
    state.pizza.hasDough = true;
    state.pizza.stretch = save.upgrades.doughRoller ? 1.0 : 0.18;
    sfx.playDoughPat();
    spawnPrepParticles(210, 210, '#fffaf0', 14);
    if (save.upgrades.doughRoller) {
      state.selectedTool = { type: 'sauce', id: save.unlockedSauces[0] };
      buildIngredientRail();
      updateCursorTool();
      showToast('Master Dough Roller pressed a perfect crust!');
    }
    syncPrepUI();
  }

  const prepCanvas = document.getElementById('prep-canvas');
  const prepCtx = prepCanvas.getContext('2d');
  let prepParticles = [];
  let isPreppingPointerDown = false;
  let lastPrepPos = null;
  let lastToppingDropPos = null;

  function resizePrepCanvas() {
    const rect = prepCanvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    prepCanvas.width = rect.width * dpr;
    prepCanvas.height = rect.height * dpr;
  }
  window.addEventListener('resize', resizePrepCanvas);

  function spawnPrepParticles(lx, ly, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 15 + Math.random() * 45;
      prepParticles.push({
        x: lx,
        y: ly,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        color,
        size: 2 + Math.random() * 2.5
      });
    }
  }

  function getLogicalPrepCoords(e) {
    const rect = prepCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 420,
      y: ((e.clientY - rect.top) / rect.height) * 420
    };
  }

  function computeLayerCoverage(layerCanvas, maxRadius) {
    const ctx = layerCanvas.getContext('2d');
    const img = ctx.getImageData(0, 0, 420, 420).data;
    let totalInside = 0;
    let paintedInside = 0;
    for (let y = 40; y < 380; y += 6) {
      for (let x = 40; x < 380; x += 6) {
        const dx = x - 210;
        const dy = y - 210;
        if (dx * dx + dy * dy <= maxRadius * maxRadius) {
          totalInside++;
          const alpha = img[(y * 420 + x) * 4 + 3];
          if (alpha > 40) paintedInside++;
        }
      }
    }
    return totalInside > 0 ? Math.min(1, paintedInside / (totalInside * 0.85)) : 0;
  }

  function handlePrepAction(pos, isClick) {
    const p = state.pizza;

    if (state.holdingBoxedPizza || p.location === 'oven' || p.location === 'cut') {
      if (isClick) showToast('Finish or serve your current pizza first!');
      return;
    }

    if (!p.hasDough) {
      if (isClick) placeFreshDough();
      return;
    }

    const dx = pos.x - 210;
    const dy = pos.y - 210;
    const dist = Math.hypot(dx, dy);
    const currentCrustRadius = 62 + p.stretch * 108;

    if (state.selectedTool.type === 'dough') {
      if (dist <= currentCrustRadius + 24 && p.stretch < 1) {
        const step = save.upgrades.doughRoller ? 1.0 : (isClick ? 0.28 : 0.05);
        p.stretch = Math.min(1, p.stretch + step);
        if (isClick || Math.random() < 0.25) {
          sfx.playDoughPat();
          spawnPrepParticles(pos.x, pos.y, '#fffbeb', 6);
        }
        if (p.stretch >= 1 && !p.sauceId) {
          state.selectedTool = { type: 'sauce', id: save.unlockedSauces[0] };
          buildIngredientRail();
          updateCursorTool();
        }
        syncPrepUI();
      }
      return;
    }

    if (p.stretch < 0.85) {
      if (isClick) showToast('Stretch the dough out first!');
      return;
    }

    const innerRadius = currentCrustRadius - 18;

    if (state.selectedTool.type === 'sauce') {
      if (dist <= innerRadius + 8) {
        const sObj = CATALOG.sauces.find(s => s.id === state.selectedTool.id) || CATALOG.sauces[0];
        if (p.sauceId && p.sauceId !== sObj.id) {
          p.sauceLayer.getContext('2d').clearRect(0, 0, 420, 420);
        }
        p.sauceId = sObj.id;
        const sctx = p.sauceLayer.getContext('2d');
