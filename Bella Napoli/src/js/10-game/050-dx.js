    if (state.pizza.location !== 'cut' || state.pizza.isBoxed) return;
    cutDragStart = getLogicalCutCoords(e);
    cutDragCurrent = cutDragStart;
  });

  cutCanvas.addEventListener('pointermove', (e) => {
    if (!cutDragStart) return;
    cutDragCurrent = getLogicalCutCoords(e);
  });

  window.addEventListener('pointerup', () => {
    if (!cutDragStart || !cutDragCurrent) return;
    const dx = cutDragCurrent.x - cutDragStart.x;
    const dy = cutDragCurrent.y - cutDragStart.y;
    const len = Math.hypot(dx, dy);

    if (len > 85 && state.pizza.cuts.length < 4) {
      let ang = Math.atan2(dy, dx);
      if (ang < 0) ang += Math.PI;
      const step = Math.PI / 8;
      ang = Math.round(ang / step) * step;

      const alreadyCut = state.pizza.cuts.some(existing => Math.abs(existing - ang) < 0.12);
      if (!alreadyCut) {
        state.pizza.cuts.push(ang);
        sfx.playCutterRoll();
        syncCutUI();
      } else {
        showToast('Already sliced along that line!');
      }
    }
    cutDragStart = null;
    cutDragCurrent = null;
  });

  function syncCutUI() {
    const p = state.pizza;
    const packBtn = document.getElementById('btn-pack-box');
    const resetBtn = document.getElementById('btn-reset-cuts');
    const slices = p.cuts.length === 0 ? 1 : p.cuts.length * 2;

    document.getElementById('stat-slices').textContent = slices === 1 ? '1 (Uncut)' : `${slices} Slices`;
    document.getElementById('stat-target-slices').textContent = state.customer ? state.customer.order.cut.label : '--';

    if (p.location !== 'cut' || p.isBoxed) {
      packBtn.disabled = true;
      resetBtn.disabled = true;
    } else {
      packBtn.disabled = false;
      resetBtn.disabled = p.cuts.length === 0;
    }
  }

  document.getElementById('btn-reset-cuts').addEventListener('click', () => {
    if (state.pizza.location === 'cut' && !state.pizza.isBoxed) {
      state.pizza.cuts = [];
      sfx.playClick();
      syncCutUI();
    }
  });

  document.getElementById('btn-pack-box').addEventListener('click', () => {
    if (state.pizza.location !== 'cut' || state.pizza.isBoxed) return;
    state.pizza.isBoxed = true;
    state.pizza.boxAnimProgress = 0;
    sfx.playBoxFold();
    syncCutUI();

    setTimeout(() => {
      state.pizza.location = 'boxed';
      state.holdingBoxedPizza = true;
      renderCustomerUI();
      updateCursorTool();
      setStation(0);
      showToast('Pizza boxed! Click Serve Order at the Order Counter.');
    }, 620);
  });

  function drawCutFrame(now) {
    const w = cutCanvas.width;
    const h = cutCanvas.height;
    if (!w || !h) return;
    const scale = w / 420;
    cutCtx.save();
    cutCtx.scale(scale, scale);
    cutCtx.clearRect(0, 0, 420, 420);

    cutCtx.fillStyle = '#d6a874';
    cutCtx.beginPath();
    cutCtx.roundRect(18, 18, 384, 384, 14);
    cutCtx.fill();
    cutCtx.strokeStyle = '#9c6b3b';
    cutCtx.lineWidth = 4;
    cutCtx.stroke();

    cutCtx.strokeStyle = 'rgba(120, 75, 32, 0.35)';
    cutCtx.lineWidth = 2;
    cutCtx.strokeRect(32, 32, 356, 356);

    if (state.pizza.location === 'cut') {
      renderPizzaComposite(cutCtx, state.pizza, 210, 210, 165, now);

      state.pizza.cuts.forEach(ang => {
        cutCtx.save();
        cutCtx.strokeStyle = '#3b1e0d';
        cutCtx.lineWidth = 4.5;
        cutCtx.beginPath();
        cutCtx.moveTo(210 - Math.cos(ang) * 166, 210 - Math.sin(ang) * 166);
        cutCtx.lineTo(210 + Math.cos(ang) * 166, 210 + Math.sin(ang) * 166);
        cutCtx.stroke();

        cutCtx.strokeStyle = 'rgba(255, 245, 225, 0.5)';
        cutCtx.lineWidth = 1.5;
        cutCtx.beginPath();
        cutCtx.moveTo(210 - Math.cos(ang) * 164 + 1.5, 210 - Math.sin(ang) * 164 + 1.5);
        cutCtx.lineTo(210 + Math.cos(ang) * 164 + 1.5, 210 + Math.sin(ang) * 164 + 1.5);
        cutCtx.stroke();
        cutCtx.restore();
      });

      if (cutDragStart && cutDragCurrent) {
        cutCtx.save();
        cutCtx.strokeStyle = '#ffffff';
        cutCtx.lineWidth = 3;
        cutCtx.setLineDash([6, 4]);
        cutCtx.beginPath();
        cutCtx.moveTo(cutDragStart.x, cutDragStart.y);
        cutCtx.lineTo(cutDragCurrent.x, cutDragCurrent.y);
        cutCtx.stroke();
        cutCtx.restore();
      }

      if (state.pizza.isBoxed) {
        const prog = Math.min(1, state.pizza.boxAnimProgress);
        cutCtx.save();
        cutCtx.fillStyle = '#e0b480';
        cutCtx.strokeStyle = '#8c5828';
        cutCtx.lineWidth = 4;
        const lidH = 384 * prog;
        cutCtx.beginPath();
        cutCtx.roundRect(18, 18, 384, lidH, 14);
        cutCtx.fill();
        cutCtx.stroke();

        if (prog > 0.75) {
          cutCtx.fillStyle = '#b91c1c';
          cutCtx.font = '700 26px Georgia, serif';
          cutCtx.textAlign = 'center';
          cutCtx.fillText('BELLA NAPOLI', 210, 195);
          cutCtx.font = '800 13px system-ui, sans-serif';
          cutCtx.fillText('HOT & FRESH • WOOD-FIRED', 210, 222);
        }
        cutCtx.restore();
      }
    }

    cutCtx.restore();
  }

  /* ==========================================================================
     12. CELEBRATION PARTICLE BURST ON HIGH RATINGS
  ========================================================================== */
  const celebCanvas = document.getElementById('celebration-canvas');
  const celebCtx = celebCanvas.getContext('2d');
  let celebParticles = [];

  function resizeCelebCanvas() {
    celebCanvas.width = window.innerWidth;
    celebCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeCelebCanvas);

  function triggerCelebrationParticles() {
    const colors = ['#f59e0b', '#22c55e', '#ef4444', '#fde047', '#ffffff'];
    for (let i = 0; i < 65; i++) {
      celebParticles.push({
        x: window.innerWidth * 0.5,
        y: window.innerHeight * 0.45,
        vx: (Math.random() - 0.5) * 520,
        vy: -180 - Math.random() * 340,
        size: 5 + Math.random() * 6,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        life: 1.5
      });
    }
  }

  /* ==========================================================================
     13. SUPPLY SHOP MODAL
  ========================================================================== */
  function openShopModal() {
    renderShopItems();
    document.getElementById('shop-modal').classList.add('open');
  }

  function renderShopItems() {
    const body = document.getElementById('shop-modal-body');

    const renderSection = (title, items, isUnlockedFn, onBuyType) => {
      return `
        <div>
          <div class="shop-section-title">${title}</div>
          <div class="shop-grid">
            ${items.map(item => {
              const owned = isUnlockedFn(item.id);
              const canAfford = save.cash >= item.price;
              return `
                <div class="shop-item-card ${owned ? 'unlocked' : ''}">
                  <div class="shop-item-top">
                    <div class="shop-item-svg">${getIngredientSVG(item.id)}</div>
                    <div>
                      <div class="shop-item-name">${item.name}</div>
                      <div class="shop-item-desc">${item.desc}</div>
                    </div>
                  </div>
                  <button
                    class="shop-buy-btn ${owned ? 'owned' : ''}"
                    data-buy-type="${onBuyType}"
                    data-buy-id="${item.id}"
                    data-buy-price="${item.price}"
                    ${owned || !canAfford ? 'disabled' : ''}
                  >
                    ${owned ? 'OWNED' : `BUY • $${item.price}`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    };

    const unlockableToppingsAndSauces = [
      ...CATALOG.toppings.filter(t => t.price > 0),
      ...CATALOG.sauces.filter(s => s.price > 0)
    ].sort((a, b) => a.price - b.price);

    body.innerHTML =
      renderSection(
        'Unlockable Toppings & Sauces',
        unlockableToppingsAndSauces,
        (id) => save.unlockedToppings.includes(id) || save.unlockedSauces.includes(id),
        'ingredient'
      ) +
      renderSection(
        'Kitchen Upgrades',
        CATALOG.upgrades,
        (id) => !!save.upgrades[id],
        'upgrade'
      );

    body.querySelectorAll('.shop-buy-btn:not(.owned)').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.dataset.buyType;
        const id = btn.dataset.buyId;
        const price = Number(btn.dataset.buyPrice);
        if (save.cash < price) return;

        save.cash = Math.round((save.cash - price) * 100) / 100;
        if (type === 'ingredient') {
          if (CATALOG.sauces.some(s => s.id === id)) save.unlockedSauces.push(id);
          else save.unlockedToppings.push(id);
        } else if (type === 'upgrade') {
          save.upgrades[id] = true;
        }

        persistSave();
        sfx.playCashRegister();
        updateHUD();
        buildIngredientRail();
        renderShopItems();
        showToast('Purchased! Available now in your kitchen.');
      });
    });
  }

  document.getElementById('btn-open-shop').addEventListener('click', () => {
    sfx.playClick();
    openShopModal();
  });
  document.getElementById('btn-close-shop').addEventListener('click', () => {
    sfx.playClick();
    document.getElementById('shop-modal').classList.remove('open');
  });

  document.getElementById('btn-toggle-audio').addEventListener('click', () => {
    const muted = sfx.toggleMute();
    document.getElementById('ico-audio').innerHTML = getUiIconSVG(muted ? 'soundOff' : 'soundOn');
  });

  document.getElementById('btn-open-settings').addEventListener('click', () => {
    sfx.playClick();
    document.getElementById('reset-confirm-box').style.display = 'none';
    document.getElementById('settings-modal').classList.add('open');
  });
  document.getElementById('btn-close-settings').addEventListener('click', () => {
    sfx.playClick();
    document.getElementById('settings-modal').classList.remove('open');
  });
  document.getElementById('btn-reset-save').addEventListener('click', () => {
    document.getElementById('reset-confirm-box').style.display = 'block';
  });
  document.getElementById('btn-confirm-reset-no').addEventListener('click', () => {
    document.getElementById('reset-confirm-box').style.display = 'none';
  });
  document.getElementById('btn-confirm-reset-yes').addEventListener('click', () => {
    save = structuredClone(defaultSave);
    persistSave();
    state.pizza = createEmptyPizza();
    state.holdingBoxedPizza = false;
    state.customer = null;
    state.nextCustomerTimer = 1.0;
    state.selectedTool = { type: 'dough', id: 'dough' };
    document.getElementById('pinned-ticket').classList.add('hidden');
    document.getElementById('settings-modal').classList.remove('open');
    updateHUD();
    buildIngredientRail();
    renderCustomerUI();
    syncPrepUI();
    syncOvenUI();
    syncCutUI();
    updateCursorTool();
    setStation(0);
    showToast('Progress reset! Welcome back to Day 1.');
  });

  // Backdrop click to close non-blocking modals
  ['shop-modal', 'settings-modal'].forEach(modalId => {
    const el = document.getElementById(modalId);
    el.addEventListener('click', (e) => {
      if (e.target === el) el.classList.remove('open');
    });
  });

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.getElementById('shop-modal').classList.remove('open');
      document.getElementById('settings-modal').classList.remove('open');
      return;
    }
    if (e.key === 's' || e.key === 'S') {
      const shop = document.getElementById('shop-modal');
      if (shop.classList.contains('open')) shop.classList.remove('open');
      else openShopModal();
      return;
    }
    if (['1', '2', '3', '4'].includes(e.key)) {
      setStation(Number(e.key) - 1);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      setStation((state.station + 1) % 4);
    }
  });

  /* ==========================================================================
     14. MAIN ANIMATION & SIMULATION LOOP
  ========================================================================== */
  let lastFrameTime = performance.now();

  function gameLoop(now) {
    const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    // Customer arrival & patience countdown
    const isModalOpen = document.querySelector('.modal-backdrop.open') !== null;
    if (!state.customer && !isModalOpen) {
      state.nextCustomerTimer -= dt;
      if (state.nextCustomerTimer <= 0) {
        spawnCustomer();
      }
    } else if (state.customer && (state.customer.status === 'ordering' || state.customer.status === 'waiting') && !isModalOpen) {
      state.customer.patience = Math.max(15, state.customer.patience - (dt / state.customer.maxPatience) * 100);
      const barColor = state.customer.patience > 50 ? '#22c55e' : state.customer.patience > 25 ? '#f59e0b' : '#ef4444';
      const bar = document.getElementById('customer-patience-bar');
      bar.style.width = `${state.customer.patience}%`;
      bar.style.backgroundColor = barColor;

      const ticketBar = document.getElementById('ticket-patience-bar');
      if (ticketBar) {
        ticketBar.style.width = `${state.customer.patience}%`;
        ticketBar.style.backgroundColor = barColor;
      }
    }

    // Prep particles update
    prepParticles.forEach(pt => {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt * 2.4;
    });
    prepParticles = prepParticles.filter(pt => pt.life > 0);

    // Brick Oven real-time baking
    if (state.pizza.location === 'oven' && ovenBakingActive) {
      const bakeSpeed = save.upgrades.turboOven ? 0.088 : 0.064;
      const sweetStart = save.upgrades.turboOven ? 0.42 : 0.48;
      state.pizza.bakeProgress = Math.min(1, state.pizza.bakeProgress + bakeSpeed * dt);

      if (!state.pizza.ovenBellRung && state.pizza.bakeProgress >= sweetStart) {
        state.pizza.ovenBellRung = true;
        sfx.playOvenDing();
        showToast('Oven Bell! Pizza entered the Golden Crisp sweet spot!');
        updateStationBadges();
      }
      syncOvenUI();
    }

    // Oven embers & smoke
    emberParticles.forEach(ep => {
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      ep.life -= dt * 1.1;
    });
    emberParticles = emberParticles.filter(ep => ep.life > 0);

    smokeParticles.forEach(sp => {
      sp.y += sp.vy * dt;
      sp.r += 14 * dt;
      sp.alpha -= 0.35 * dt;
    });
    smokeParticles = smokeParticles.filter(sp => sp.alpha > 0);

    // Box folding animation
    if (state.pizza.location === 'cut' && state.pizza.isBoxed) {
      state.pizza.boxAnimProgress = Math.min(1, state.pizza.boxAnimProgress + dt * 2.2);
    }

    // Celebration confetti rendering
    if (celebParticles.length > 0) {
      celebCtx.clearRect(0, 0, celebCanvas.width, celebCanvas.height);
      celebParticles.forEach(cp => {
        cp.x += cp.vx * dt;
        cp.y += cp.vy * dt;
        cp.vy += 580 * dt;
        cp.rot += cp.vrot * dt;
        cp.life -= dt;
        celebCtx.save();
        celebCtx.translate(cp.x, cp.y);
        celebCtx.rotate(cp.rot);
        celebCtx.fillStyle = cp.color;
        celebCtx.globalAlpha = Math.max(0, Math.min(1, cp.life));
        celebCtx.fillRect(-cp.size * 0.5, -cp.size * 0.5, cp.size, cp.size * 0.6);
        celebCtx.restore();
      });
      celebParticles = celebParticles.filter(cp => cp.life > 0);
    } else if (celebCanvas.width > 0) {
      celebCtx.clearRect(0, 0, celebCanvas.width, celebCanvas.height);
    }

    drawPrepFrame(now);
    drawOvenFrame(now, dt);
    drawCutFrame(now);

    requestAnimationFrame(gameLoop);
  }

  window.addEventListener('load', () => {
    injectStaticIcons();
    resizePrepCanvas();
    resizeOvenCanvas();
    resizeCutCanvas();
    resizeCelebCanvas();
    updateHUD();
    buildIngredientRail();
    updateCursorTool();
    syncPrepUI();
    syncOvenUI();
    syncCutUI();
    requestAnimationFrame(gameLoop);
  });
})();
