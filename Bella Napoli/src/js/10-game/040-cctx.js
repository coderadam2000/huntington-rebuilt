        sctx.save();
        sctx.beginPath();
        sctx.arc(210, 210, innerRadius, 0, Math.PI * 2);
        sctx.clip();

        sctx.fillStyle = sObj.color;
        sctx.beginPath();
        sctx.arc(pos.x, pos.y, 24, 0, Math.PI * 2);
        sctx.fill();

        if (lastPrepPos) {
          sctx.strokeStyle = sObj.color;
          sctx.lineWidth = 44;
          sctx.lineCap = 'round';
          sctx.beginPath();
          sctx.moveTo(lastPrepPos.x, lastPrepPos.y);
          sctx.lineTo(pos.x, pos.y);
          sctx.stroke();
        }
        sctx.restore();

        sfx.playSauceSpread();
        p.sauceCoverage = computeLayerCoverage(p.sauceLayer, innerRadius);
        syncPrepUI();
      }
      return;
    }

    if (state.selectedTool.type === 'cheese') {
      if (dist <= innerRadius + 6) {
        p.cheeseId = 'mozzarella';
        const cctx = p.cheeseLayer.getContext('2d');
        cctx.save();
        cctx.beginPath();
        cctx.arc(210, 210, innerRadius - 2, 0, Math.PI * 2);
        cctx.clip();

        for (let i = 0; i < 16; i++) {
          const r = Math.random() * 24;
          const a = Math.random() * Math.PI * 2;
          const sx = pos.x + Math.cos(a) * r;
          const sy = pos.y + Math.sin(a) * r;
          const rot = Math.random() * Math.PI;
          cctx.save();
          cctx.translate(sx, sy);
          cctx.rotate(rot);
          cctx.fillStyle = Math.random() < 0.35 ? '#fef9c3' : '#fff8dc';
          cctx.fillRect(-5, -1.5, 10, 3);
          cctx.restore();
        }
        cctx.restore();

        sfx.playCheeseSprinkle();
        p.cheeseCoverage = computeLayerCoverage(p.cheeseLayer, innerRadius - 2);
        syncPrepUI();
      }
      return;
    }

    if (state.selectedTool.type === 'topping') {
      if (dist <= innerRadius - 6) {
        if (!isClick && lastToppingDropPos) {
          const moveDist = Math.hypot(pos.x - lastToppingDropPos.x, pos.y - lastToppingDropPos.y);
          if (moveDist < 32) return; // Prevents clumping when dragging toppings
        }
        p.toppings.push({
          id: state.selectedTool.id,
          x: pos.x,
          y: pos.y,
          angle: Math.random() * Math.PI * 2,
          born: performance.now()
        });
        lastToppingDropPos = { x: pos.x, y: pos.y };
        sfx.playToppingPlop();
        syncPrepUI();
      } else if (isClick) {
        showToast('Place toppings inside the crust!');
      }
    }
  }

  prepCanvas.addEventListener('pointerdown', (e) => {
    isPreppingPointerDown = true;
    const pos = getLogicalPrepCoords(e);
    lastPrepPos = pos;
    lastToppingDropPos = null;
    handlePrepAction(pos, true);
  });

  prepCanvas.addEventListener('pointermove', (e) => {
    if (!isPreppingPointerDown) return;
    const pos = getLogicalPrepCoords(e);
    handlePrepAction(pos, false);
    lastPrepPos = pos;
  });

  window.addEventListener('pointerup', () => {
    isPreppingPointerDown = false;
    lastPrepPos = null;
    lastToppingDropPos = null;
  });

  function syncPrepUI() {
    const p = state.pizza;
    const stepBadge = document.getElementById('prep-step-badge');
    const inst = document.getElementById('prep-instruction');
    const toOvenBtn = document.getElementById('btn-to-oven');

    document.getElementById('stat-dough').textContent = `${Math.round(p.stretch * 100)}%`;
    document.getElementById('stat-sauce').textContent = p.sauceId ? `${Math.round(p.sauceCoverage * 100)}%` : 'None';
    document.getElementById('stat-cheese').textContent = p.cheeseId ? `${Math.round(p.cheeseCoverage * 100)}%` : 'None';
    document.getElementById('stat-toppings').textContent = `${p.toppings.length} pcs`;

    if (!p.hasDough || p.location !== 'prep') {
      stepBadge.textContent = 'Step 1 • Dough';
      inst.textContent = 'Click the wooden peel (or Dough bin) to place fresh pizza dough.';
      toOvenBtn.disabled = true;
      return;
    }

    if (p.stretch < 0.85) {
      stepBadge.textContent = 'Step 1 • Stretch Crust';
      inst.textContent = 'Click or rub across the dough ball to stretch it into a round crust!';
      toOvenBtn.disabled = true;
      return;
    }

    if (p.sauceCoverage < 0.5) {
      stepBadge.textContent = 'Step 2 • Ladle Sauce';
      inst.textContent = 'Select Marinara or Pesto and drag across the dough to coat it.';
      toOvenBtn.disabled = false;
      return;
    }

    if (p.cheeseCoverage < 0.5) {
      stepBadge.textContent = 'Step 3 • Mozzarella';
      inst.textContent = 'Select Mozzarella Cheese and scatter evenly over the sauce.';
      toOvenBtn.disabled = false;
      return;
    }

    stepBadge.textContent = 'Step 4 • Toppings & Bake';
    inst.textContent = 'Click or drag toppings onto the pie (6+ pcs per topping), then slide into the Brick Oven.';
    toOvenBtn.disabled = false;
  }

  document.getElementById('btn-to-oven').addEventListener('click', () => {
    if (state.pizza.location !== 'prep' || state.pizza.stretch < 0.85) return;
    state.pizza.location = 'oven';
    sfx.playClick();
    syncOvenUI();
    setStation(2);
    showToast('Pizza ready on peel! Slide it into the Brick Oven.');
  });

  function renderPizzaComposite(ctx, pizza, cx, cy, targetRadius, timeNow) {
    if (!pizza.hasDough) return;
    const scale = targetRadius / 170;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    const crustR = 62 + pizza.stretch * 108;
    const bake = pizza.bakeProgress;

    const crustColor = bake < 0.6
      ? lerpHex('#f3dfc1', '#d98a3c', bake / 0.6)
      : lerpHex('#d98a3c', '#29170e', (bake - 0.6) / 0.4);

    const rimHighlight = bake < 0.6
      ? lerpHex('#faebd7', '#e8a85a', bake / 0.6)
      : lerpHex('#e8a85a', '#1c0f09', (bake - 0.6) / 0.4);

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(4, 7, crustR, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(0, 0, crustR * 0.65, 0, 0, crustR);
    grad.addColorStop(0, crustColor);
    grad.addColorStop(0.85, rimHighlight);
    grad.addColorStop(1, crustColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, crustR, 0, Math.PI * 2);
    ctx.fill();

    if (bake > 0.35) {
      const spotAlpha = Math.min(0.85, (bake - 0.35) * 1.4);
      ctx.fillStyle = `rgba(38, 18, 8, ${spotAlpha})`;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.3;
        const r = crustR - 8 + Math.sin(i * 3) * 3;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, 5, 3, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.drawImage(pizza.sauceLayer, -210, -210);

    ctx.save();
    if (bake > 0.25) {
      ctx.filter = `blur(${Math.min(2.2, (bake - 0.25) * 3.5)}px)`;
    }
    ctx.drawImage(pizza.cheeseLayer, -210, -210);
    ctx.restore();

    if (bake > 0.45 && pizza.cheeseCoverage > 0.2) {
      const bubbleAlpha = Math.min(0.65, (bake - 0.45) * 1.5);
      ctx.fillStyle = `rgba(180, 95, 20, ${bubbleAlpha})`;
      for (let i = 0; i < 18; i++) {
        const a = i * 2.1;
        const r = (i * 19) % Math.max(20, crustR - 32);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    pizza.toppings.forEach(t => {
      const age = (timeNow - t.born) / 1000;
      const popScale = age < 0.18 ? 0.6 + (age / 0.18) * 0.48 : 1;
      drawToppingVector(ctx, t.id, t.x - 210, t.y - 210, t.angle, popScale);
    });

    if (bake > 0.78) {
      ctx.fillStyle = `rgba(18, 10, 6, ${Math.min(0.78, (bake - 0.78) * 3.4)})`;
      ctx.beginPath();
      ctx.arc(0, 0, crustR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function lerpHex(hexA, hexB, t) {
    t = Math.max(0, Math.min(1, t));
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
    const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
    const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
    return `rgb(${r},${g},${bl})`;
  }

  function drawPrepFrame(now) {
    const w = prepCanvas.width;
    const h = prepCanvas.height;
    if (!w || !h) return;
    const scale = w / 420;
    prepCtx.save();
    prepCtx.scale(scale, scale);
    prepCtx.clearRect(0, 0, 420, 420);

    prepCtx.fillStyle = '#d4a373';
    prepCtx.beginPath();
    prepCtx.arc(210, 210, 198, 0, Math.PI * 2);
    prepCtx.fill();
    prepCtx.strokeStyle = '#8c5828';
    prepCtx.lineWidth = 6;
    prepCtx.stroke();

    prepCtx.strokeStyle = 'rgba(120, 72, 28, 0.16)';
    prepCtx.lineWidth = 2;
    for (let x = 50; x <= 370; x += 32) {
      const chord = Math.sqrt(Math.max(0, 192 * 192 - (x - 210) * (x - 210)));
      prepCtx.beginPath();
      prepCtx.moveTo(x, 210 - chord);
      prepCtx.lineTo(x, 210 + chord);
      prepCtx.stroke();
    }

    prepCtx.fillStyle = 'rgba(255, 253, 245, 0.38)';
    [[140, 150, 26], [275, 165, 32], [190, 285, 28], [250, 250, 22]].forEach(([fx, fy, fr]) => {
      prepCtx.beginPath();
      prepCtx.arc(fx, fy, fr, 0, Math.PI * 2);
      prepCtx.fill();
    });

    if (state.pizza.location === 'prep' && state.pizza.hasDough) {
      renderPizzaComposite(prepCtx, state.pizza, 210, 210, 170, now);
    }

    prepParticles.forEach(pt => {
      prepCtx.fillStyle = pt.color;
      prepCtx.globalAlpha = pt.life;
      prepCtx.beginPath();
      prepCtx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      prepCtx.fill();
    });
    prepCtx.globalAlpha = 1;

    prepCtx.restore();
  }

  /* ==========================================================================
     10. STATION 3: BRICK OVEN SIMULATION & RADIAL BAKE GAUGE
  ========================================================================== */
  const ovenCanvas = document.getElementById('oven-canvas');
  const ovenCtx = ovenCanvas.getContext('2d');
  let ovenBakingActive = false;
  let smokeParticles = [];
  let emberParticles = [];

  function resizeOvenCanvas() {
    const rect = ovenCanvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ovenCanvas.width = rect.width * dpr;
    ovenCanvas.height = rect.height * dpr;
  }
  window.addEventListener('resize', resizeOvenCanvas);

  function syncOvenUI() {
    const btn = document.getElementById('btn-oven-action');
    const title = document.getElementById('oven-stage-title');
    const sub = document.getElementById('oven-stage-sub');
    const needle = document.getElementById('radial-needle');

    if (state.pizza.location !== 'oven') {
      ovenBakingActive = false;
      btn.disabled = true;
      document.getElementById('oven-btn-text').textContent = 'Slide Pizza In';
      title.textContent = 'Hearth Ready (850 F)';
      sub.textContent = 'Waiting for pizza from Prep Station';
      if (needle) needle.setAttribute('transform', 'rotate(-90 60 62)');
      return;
    }

    btn.disabled = false;
    const deg = -90 + state.pizza.bakeProgress * 180;
    if (needle) needle.setAttribute('transform', `rotate(${deg.toFixed(1)} 60 62)`);

    if (!ovenBakingActive) {
      document.getElementById('oven-btn-text').textContent = 'Slide into Hearth';
      title.textContent = 'Pizza on Wooden Peel';
      sub.textContent = 'Click to launch onto the hot volcanic stone';
    } else {
      document.getElementById('oven-btn-text').textContent = 'Pull Pizza Out';
      const pct = Math.round(state.pizza.bakeProgress * 100);
      const sweetStart = save.upgrades.turboOven ? 42 : 48;
      const sweetEnd = save.upgrades.turboOven ? 78 : 73;
      const stage = pct < sweetStart ? 'Undercooked' : pct <= sweetEnd ? 'Golden Crisp Sweet Spot!' : 'Overbaking / Burnt!';
      title.textContent = `${stage} (${pct}%)`;
      sub.textContent = pct >= sweetStart && pct <= sweetEnd
        ? 'Pull out now for maximum bake score!'
        : 'Watch the radial needle carefully';
    }
  }

  function triggerOvenAction() {
    if (state.pizza.location !== 'oven') return;
    if (!ovenBakingActive) {
      ovenBakingActive = true;
      sfx.playOvenWhoosh();
      syncOvenUI();
    } else {
      ovenBakingActive = false;
      state.pizza.location = 'cut';
      sfx.playOvenWhoosh();
      syncOvenUI();
      syncCutUI();
      setStation(3);
      showToast('Fresh out of the brick oven! Drag to slice.');
    }
  }

  document.getElementById('btn-oven-action').addEventListener('click', triggerOvenAction);
  ovenCanvas.addEventListener('click', triggerOvenAction);

  function drawOvenFrame(now, dt) {
    const w = ovenCanvas.width;
    const h = ovenCanvas.height;
    if (!w || !h) return;

    ovenCtx.clearRect(0, 0, w, h);

    const glow = ovenCtx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.5, w * 0.55);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.58)');
    glow.addColorStop(0.6, 'rgba(194, 65, 12, 0.25)');
    glow.addColorStop(1, 'rgba(15, 6, 2, 0.95)');
    ovenCtx.fillStyle = glow;
    ovenCtx.fillRect(0, 0, w, h);

    ovenCtx.fillStyle = '#57534e';
    ovenCtx.beginPath();
    ovenCtx.moveTo(w * 0.16, h * 0.56);
    ovenCtx.lineTo(w * 0.84, h * 0.56);
    ovenCtx.lineTo(w * 0.98, h);
    ovenCtx.lineTo(w * 0.02, h);
    ovenCtx.closePath();
    ovenCtx.fill();

    ovenCtx.strokeStyle = '#292524';
    ovenCtx.lineWidth = 2;
    ovenCtx.beginPath();
    ovenCtx.moveTo(w * 0.1, h * 0.76);
    ovenCtx.lineTo(w * 0.9, h * 0.76);
    ovenCtx.moveTo(w * 0.5, h * 0.56);
    ovenCtx.lineTo(w * 0.5, h);
    ovenCtx.stroke();

    const t = now * 0.006;
    [w * 0.17, w * 0.83].forEach((fx, side) => {
      ovenCtx.fillStyle = '#29150c';
      ovenCtx.fillRect(fx - 26, h * 0.52, 52, 12);
      ovenCtx.fillStyle = '#f97316';
      ovenCtx.fillRect(fx - 20, h * 0.54, 40, 4);

      for (let i = 0; i < 6; i++) {
        const flicker = Math.sin(t + i * 1.7 + side) * 10;
        const fh = 42 + Math.cos(t * 1.4 + i) * 14;
        ovenCtx.fillStyle = i % 2 === 0 ? 'rgba(249, 115, 22, 0.78)' : 'rgba(250, 204, 21, 0.85)';
        ovenCtx.beginPath();
        ovenCtx.moveTo(fx - 18 + i * 6, h * 0.54);
        ovenCtx.quadraticCurveTo(fx - 12 + i * 6 + flicker, h * 0.54 - fh * 0.6, fx - 14 + i * 6 + flicker * 0.5, h * 0.54 - fh);
        ovenCtx.quadraticCurveTo(fx - 4 + i * 6, h * 0.54 - fh * 0.4, fx - 8 + i * 6, h * 0.54);
        ovenCtx.fill();
      }

      if (Math.random() < 0.25) {
        emberParticles.push({
          x: fx + (Math.random() - 0.5) * 32,
          y: h * 0.48,
          vx: (Math.random() - 0.5) * 20,
          vy: -30 - Math.random() * 40,
          life: 1
        });
      }
    });

    emberParticles.forEach(ep => {
      ovenCtx.fillStyle = `rgba(253, 224, 71, ${ep.life})`;
      ovenCtx.beginPath();
      ovenCtx.arc(ep.x, ep.y, 2.2, 0, Math.PI * 2);
      ovenCtx.fill();
    });

    if (state.pizza.location === 'oven') {
      ovenCtx.save();
      const py = ovenBakingActive ? h * 0.74 : h * 0.88;
      ovenCtx.translate(w * 0.5, py);
      ovenCtx.scale(1, 0.56);

      if (!ovenBakingActive) {
        ovenCtx.fillStyle = '#d4a373';
        ovenCtx.beginPath();
        ovenCtx.arc(0, 0, Math.min(w, h) * 0.34, 0, Math.PI * 2);
        ovenCtx.fill();
      }

      renderPizzaComposite(ovenCtx, state.pizza, 0, 0, Math.min(w, h) * 0.29, now);
      ovenCtx.restore();

      if (ovenBakingActive && state.pizza.bakeProgress > 0.78 && Math.random() < 0.35) {
        smokeParticles.push({
          x: w * 0.5 + (Math.random() - 0.5) * 90,
          y: py - 10,
          vy: -35 - Math.random() * 30,
          r: 10 + Math.random() * 12,
          alpha: 0.55
        });
      }
    }

    smokeParticles.forEach(sp => {
      ovenCtx.fillStyle = `rgba(30, 30, 30, ${sp.alpha})`;
      ovenCtx.beginPath();
      ovenCtx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ovenCtx.fill();
    });
  }

  /* ==========================================================================
     11. STATION 4: CUTTING & BOX STATION
  ========================================================================== */
  const cutCanvas = document.getElementById('cut-canvas');
  const cutCtx = cutCanvas.getContext('2d');
  let cutDragStart = null;
  let cutDragCurrent = null;

  function resizeCutCanvas() {
    const rect = cutCanvas.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cutCanvas.width = rect.width * dpr;
    cutCanvas.height = rect.height * dpr;
  }
  window.addEventListener('resize', resizeCutCanvas);

  function getLogicalCutCoords(e) {
    const rect = cutCanvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 420,
      y: ((e.clientY - rect.top) / rect.height) * 420
    };
  }

  cutCanvas.addEventListener('pointerdown', (e) => {
