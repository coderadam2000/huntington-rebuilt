        }
      }

      _spawnEnemyFromQueue() {
        if (this.enemiesToSpawn.length === 0) return;
        const next = this.enemiesToSpawn.shift();

        // Choose spawn position along outer viewport perimeter away from player
        let x, y;
        for (let attempt = 0; attempt < 8; attempt++) {
          const edge = Math.floor(Math.random() * 4);
          const pad = 28;
          if (edge === 0) { x = Math.random() * this.width; y = pad; }
          else if (edge === 1) { x = this.width - pad; y = Math.random() * this.height; }
          else if (edge === 2) { x = Math.random() * this.width; y = this.height - pad; }
          else { x = pad; y = Math.random() * this.height; }

          if (Math.hypot(x - this.player.x, y - this.player.y) > 210) break;
        }

        this.enemies.push(new Enemy(x, y, next.type, next.scale));
      }

      addShake(magnitude, duration) {
        this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
        this.shakeDuration = Math.max(this.shakeDuration, duration);
      }

      spawnParticle(x, y, vx, vy, color, size, life) {
        if (this.particles.length > 340) return;
        this.particles.push(new Particle(x, y, vx, vy, color, size, life));
      }

      spawnExplosion(x, y, color, count = 18, scale = 1) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const speed = (60 + Math.random() * 260) * scale;
          this.spawnParticle(
            x, y,
            Math.cos(a) * speed,
            Math.sin(a) * speed,
            i % 3 === 0 ? '#ffffff' : color,
            (2 + Math.random() * 3) * Math.min(1.5, scale),
            0.35 + Math.random() * 0.35
          );
        }
        this.shockwaves.push(new Shockwave(x, y, 48 * scale, color, 0.38, 3 * scale));
      }

      triggerNovaBomb(x, y) {
        this.sound.playPowerUp(true);
        this.sound.playExplosion(2.2);
        this.addShake(16, 0.45);
        this.shockwaves.push(new Shockwave(x, y, Math.max(this.width, this.height) * 0.65, '#ff2a6d', 0.65, 8));
        this.shockwaves.push(new Shockwave(x, y, 360, '#00f5ff', 0.5, 5));

        // Clear all enemy projectiles
        this.bullets = this.bullets.filter(b => b.isPlayer);

        // Obliterate standard enemies & deal massive damage to boss
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (e.type === 'boss') {
            this.damageEnemy(e, 450);
          } else {
            this.damageEnemy(e, 9999);
          }
        }
      }

      damageEnemy(enemy, amount) {
        if (enemy.dead) return;
        enemy.hp -= amount;
        enemy.hitFlash = 0.07;

        if (enemy.hp <= 0) {
          enemy.dead = true;
          this.kills++;

          // Increment Combo
          this.combo = Math.min(25, this.combo + 1);
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = this.comboMaxTime;

          const points = enemy.scoreValue * this.combo;
          this.score += points;
          if (this.score > this.highScore) {
            this.highScore = this.score;
            StorageHelper.setHighScore(this.highScore);
          }

          const expScale = enemy.type === 'boss' ? 2.6 : enemy.type === 'splitter' ? 1.4 : 1.0;
          this.spawnExplosion(enemy.x, enemy.y, enemy.color, enemy.type === 'boss' ? 55 : 18, expScale);
          this.sound.playExplosion(expScale);
          this.addShake(enemy.type === 'boss' ? 18 : 5, enemy.type === 'boss' ? 0.5 : 0.14);

          this.floatingTexts.push(new FloatingText(
            enemy.x,
            enemy.y - 10,
            `+${points}`,
            enemy.color,
            enemy.type === 'boss' ? 22 : 14
          ));

          // Splitter fractures into 2 fast mini-chasers
          if (enemy.type === 'splitter') {
            const waveScale = 1 + (this.wave - 1) * 0.14;
            for (let k = 0; k < 2; k++) {
              const offset = (k === 0 ? -1 : 1) * 18;
              const mini = new Enemy(enemy.x + offset, enemy.y + offset * 0.5, 'mini', waveScale);
              mini.vx = (Math.random() - 0.5) * 260;
              mini.vy = (Math.random() - 0.5) * 260;
              this.enemies.push(mini);
            }
          }

          // Boss defeat bonus
          if (enemy.type === 'boss') {
            this.activeBoss = null;
            this.dom.bossHud.style.display = 'none';
            // Drop guaranteed powerups
            this.powerups.push(new PowerUp(enemy.x - 30, enemy.y, 'shield'));
            this.powerups.push(new PowerUp(enemy.x + 30, enemy.y, 'triple'));
          } else if (Math.random() < 0.15) {
            // 15% chance to drop a random Power Core
            const pool = ['triple', 'rapid', 'shield', 'nova'];
            const pick = pool[Math.floor(Math.random() * pool.length)];
            this.powerups.push(new PowerUp(enemy.x, enemy.y, pick));
          }
        } else {
          this.sound.playHit();
        }
      }

      damagePlayer(amount) {
        if (this.player.isInvulnerable || this.state !== 'PLAYING') return;

        this.player.invulnTimer = 0.75;
        this.sound.playPlayerDamage();
        this.addShake(11, 0.28);

        // Reset combo on hit
        this.combo = 1;
        this.comboTimer = 0;

        if (this.player.shield > 0) {
          const absorbed = Math.min(this.player.shield, amount);
          this.player.shield -= absorbed;
          const remainder = amount - absorbed;
          this.player.hp = Math.max(0, this.player.hp - remainder);
          this.shockwaves.push(new Shockwave(this.player.x, this.player.y, 75, '#38bdf8', 0.35, 4));
          this.floatingTexts.push(new FloatingText(this.player.x, this.player.y - 20, 'SHIELD HIT!', '#38bdf8', 14));
        } else {
          this.player.hp = Math.max(0, this.player.hp - amount);
          this.spawnExplosion(this.player.x, this.player.y, '#ff2a6d', 14, 0.9);
          this.floatingTexts.push(new FloatingText(this.player.x, this.player.y - 20, `-${amount}`, '#ff2a6d', 15));
        }

        if (this.player.hp <= 0) {
          this.triggerGameOver();
        }
      }

      triggerGameOver() {
        this.state = 'GAMEOVER';
        this.spawnExplosion(this.player.x, this.player.y, '#00f5ff', 48, 2.0);
        this.sound.playExplosion(2.0);
        this.addShake(16, 0.5);

        const isNewRecord = this.score > 0 && this.score >= this.highScore;
        this.dom.newRecordBadge.style.display = isNewRecord ? 'inline-block' : 'none';
        this.dom.finalScore.textContent = this.score.toLocaleString();
        this.dom.finalBest.textContent = this.highScore.toLocaleString();
        this.dom.finalWave.textContent = this.wave;
        this.dom.finalKills.textContent = this.kills;

        setTimeout(() => {
          if (this.state === 'GAMEOVER') {
            this.dom.gameoverScreen.classList.remove('hidden');
          }
        }, 650);
      }

      update(dt) {
        // Update background stars even on Start / Game Over screens for living atmosphere
        const pVx = this.state === 'PLAYING' ? this.player.vx : 25;
        const pVy = this.state === 'PLAYING' ? this.player.vy : -15;
        this.starfield.update(dt, pVx, pVy);

        // Update particles, shockwaves & floating texts
        for (let i = this.particles.length - 1; i >= 0; i--) {
          this.particles[i].update(dt);
          if (this.particles[i].life <= 0) this.particles.splice(i, 1);
        }
        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
          this.shockwaves[i].update(dt);
          if (this.shockwaves[i].dead) this.shockwaves.splice(i, 1);
        }
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
          this.floatingTexts[i].update(dt);
          if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
        }

        // Screen shake decay
        if (this.shakeDuration > 0) {
          this.shakeDuration -= dt;
          if (this.shakeDuration <= 0) this.shakeMagnitude = 0;
        }

        if (this.state !== 'PLAYING') return;

        // Combo decay
        if (this.combo > 1) {
          this.comboTimer -= dt;
          if (this.comboTimer <= 0) {
            this.combo = 1;
            this.comboTimer = 0;
          }
        }

        // Update touch aim projection & Player
        this.input.updateTouchAim(this.player.x, this.player.y);
        this.player.update(dt, this.input, this.width, this.height, this);

        // Wave Spawner Queue
        if (this.enemiesToSpawn.length > 0) {
          this.spawnCooldown -= dt;
          if (this.spawnCooldown <= 0) {
            this._spawnEnemyFromQueue();
            this.spawnCooldown = Math.max(0.28, 0.85 - this.wave * 0.035);
          }
        } else if (this.enemies.length === 0) {
          this.waveClearDelay += dt;
          if (this.waveClearDelay === dt) {
            this.sound.playWaveClear();
            // Small hull regeneration between waves
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12);
          }
          if (this.waveClearDelay >= 1.35) {
            this.waveClearDelay = 0;
            this.startWave(this.wave + 1);
          }
        }

        // Update Bullets & Check Collisions
        for (let i = this.bullets.length - 1; i >= 0; i--) {
          const b = this.bullets[i];
          b.update(dt, this.width, this.height);

          if (b.isPlayer) {
            for (let j = 0; j < this.enemies.length; j++) {
              const e = this.enemies[j];
              if (e.dead) continue;
              const hitDist = b.radius + e.radius;
              if (Math.hypot(b.x - e.x, b.y - e.y) <= hitDist) {
                b.dead = true;
                this.damageEnemy(e, b.damage);
                // Spark impact
                for (let s = 0; s < 4; s++) {
                  const a = Math.random() * Math.PI * 2;
                  this.spawnParticle(b.x, b.y, Math.cos(a) * 140, Math.sin(a) * 140, b.color, 2, 0.18);
                }
                break;
              }
            }
          } else {
            // Enemy projectile vs Player
            const hitDist = b.radius + this.player.radius - 3;
            if (Math.hypot(b.x - this.player.x, b.y - this.player.y) <= hitDist) {
              b.dead = true;
              this.damagePlayer(b.damage);
            }
          }

          if (b.dead) this.bullets.splice(i, 1);
        }

        // Update Enemies & Check Player Collisions
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          e.update(dt, this.player, this);

          const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          if (dist < e.radius + this.player.radius - 2) {
            if (this.player.isDashing) {
              // Phase-Dashing through enemies slices them!
              this.damageEnemy(e, 45);
            } else if (e.spawnTimer <= 0.15) {
              this.damagePlayer(e.type === 'boss' ? 28 : 18);
              // Knock enemy back slightly
              const pushAngle = Math.atan2(e.y - this.player.y, e.x - this.player.x);
              e.vx += Math.cos(pushAngle) * 260;
              e.vy += Math.sin(pushAngle) * 260;
            }
          }

          if (e.dead) this.enemies.splice(i, 1);
        }

        // Update PowerUps & Check Collection
        for (let i = this.powerups.length - 1; i >= 0; i--) {
          const p = this.powerups[i];
          p.update(dt, this.player);

          if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < p.radius + this.player.radius + 6) {
            p.dead = true;
            this.floatingTexts.push(new FloatingText(p.x, p.y - 14, p.name, p.color, 15));
            this.shockwaves.push(new Shockwave(p.x, p.y, 60, p.color, 0.35, 3));

            if (p.type === 'triple') {
              this.player.tripleTimer = 9.0;
              this.sound.playPowerUp(false);
            } else if (p.type === 'rapid') {
              this.player.rapidTimer = 8.5;
              this.sound.playPowerUp(false);
            } else if (p.type === 'shield') {
              this.player.shield = Math.min(this.player.maxShield, this.player.shield + 60);
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + 20);
              this.sound.playPowerUp(false);
            } else if (p.type === 'nova') {
              this.triggerNovaBomb(p.x, p.y);
            }
          }

          if (p.dead) this.powerups.splice(i, 1);
        }

        this._syncHUD();
      }

      _syncHUD() {
        // Hull & Shield bars
        const hullPct = Math.round((this.player.hp / this.player.maxHp) * 100);
        this.dom.hullFill.style.width = `${hullPct}%`;
        this.dom.hullVal.textContent = `${hullPct}%`;

        const shieldPct = Math.round((this.player.shield / this.player.maxShield) * 100);
        this.dom.shieldFill.style.width = `${shieldPct}%`;
        this.dom.shieldVal.textContent = `${shieldPct}%`;

        // Phase Dash cooldown gauge
        const dashReadyRatio = 1 - (this.player.dashTimer / this.player.dashCooldown);
        this.dom.dashFill.style.width = `${Math.round(dashReadyRatio * 100)}%`;
        this.dom.dashVal.textContent = this.player.dashTimer <= 0 ? 'READY' : `${this.player.dashTimer.toFixed(1)}s`;
        this.dom.dashVal.style.color = this.player.dashTimer <= 0 ? '#05ffa1' : '#8ea4c8';

        // Boss health bar
        if (this.activeBoss && !this.activeBoss.dead) {
          const bPct = Math.max(0, (this.activeBoss.hp / this.activeBoss.maxHp) * 100);
          this.dom.bossFill.style.width = `${bPct}%`;
        }

        // Score & High Score
        this.dom.scoreVal.textContent = this.score.toLocaleString();
        this.dom.highscoreVal.textContent = this.highScore.toLocaleString();

        // Combo Badge
        if (this.combo > 1) {
          this.dom.comboBox.classList.add('active');
          this.dom.comboText.textContent = `x${this.combo}`;
          this.dom.comboTimerFill.style.width = `${(this.comboTimer / this.comboMaxTime) * 100}%`;
        } else {
          this.dom.comboBox.classList.remove('active');
        }

        // Active Buff Timers
        let buffsHTML = '';
        if (this.player.tripleTimer > 0) {
          const pct = (this.player.tripleTimer / 9.0) * 100;
          buffsHTML += `<div class="buff-pill" style="color:#05ffa1"><span>TRIPLE SHOT</span><div class="buff-bar"><div class="buff-bar-inner" style="width:${pct}%"></div></div></div>`;
        }
        if (this.player.rapidTimer > 0) {
          const pct = (this.player.rapidTimer / 8.5) * 100;
          buffsHTML += `<div class="buff-pill" style="color:#ffb703"><span>RAPID FIRE</span><div class="buff-bar"><div class="buff-bar-inner" style="width:${pct}%"></div></div></div>`;
        }
        this.dom.powerupTimers.innerHTML = buffsHTML;
      }

      render() {
        const ctx = this.ctx;
        ctx.save();

        // Apply subtle camera screen shake
        if (this.shakeMagnitude > 0 && this.shakeDuration > 0) {
          const sx = (Math.random() - 0.5) * this.shakeMagnitude * 2;
          const sy = (Math.random() - 0.5) * this.shakeMagnitude * 2;
          ctx.translate(sx, sy);
        }

        // 1. Background Starfield & Cyber Grid
        this.starfield.draw(ctx, this.player.x, this.player.y);

        // 2. Shockwaves & Particles
        this.shockwaves.forEach(sw => sw.draw(ctx));
        this.particles.forEach(p => p.draw(ctx));

        // 3. Power-Up Cores
        this.powerups.forEach(pu => pu.draw(ctx));

        // 4. Bullets
        this.bullets.forEach(b => b.draw(ctx));

        // 5. Enemies & Boss
        this.enemies.forEach(e => e.draw(ctx));

        // 6. Player Ship (if alive)
        if (this.state === 'PLAYING' || this.state === 'PAUSED') {
          this.player.draw(ctx);
        }

        // 7. Floating Damage / Score Popups
        this.floatingTexts.forEach(ft => ft.draw(ctx));

        // 8. Virtual Touch Sticks (if active on mobile/tablet)
        if (this.state === 'PLAYING') {
          this.input.drawTouchSticks(ctx);
        }

        ctx.restore();
      }
    }

    /* ==========================================================================
       BOOTSTRAP ON WINDOW LOAD
       ========================================================================== */
    window.onload = function () {
      const game = new GameEngine();
      let lastTime = performance.now();

      function gameLoop(now) {
        // Clamp delta time to prevent physics jumps after tab switching
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        game.update(dt);
        game.render();

        requestAnimationFrame(gameLoop);
      }

      requestAnimationFrame(gameLoop);
    };
  