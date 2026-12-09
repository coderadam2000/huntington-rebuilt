    /* ==========================================================================
       4. PARTICLES, SHOCKWAVES & FLOATING POPUPS
       ========================================================================== */
    class Particle {
      constructor(x, y, vx, vy, color, size, life, drag = 0.96) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.size = size;
        this.life = life;
        this.maxLife = life;
        this.drag = drag;
      }

      update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        const damping = Math.pow(this.drag, dt * 60);
        this.vx *= damping;
        this.vy *= damping;
        this.life -= dt;
      }

      draw(ctx) {
        const ratio = Math.max(0, this.life / this.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(this.x, this.y, Math.max(0.6, this.size * ratio), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    class Shockwave {
      constructor(x, y, maxRadius, color, duration = 0.45, lineWidth = 4) {
        this.x = x;
        this.y = y;
        this.maxRadius = maxRadius;
        this.color = color;
        this.duration = duration;
        this.elapsed = 0;
        this.lineWidth = lineWidth;
      }

      update(dt) {
        this.elapsed += dt;
      }

      get dead() {
        return this.elapsed >= this.duration;
      }

      draw(ctx) {
        const t = Math.min(1, this.elapsed / this.duration);
        const ease = 1 - Math.pow(1 - t, 3);
        const radius = 8 + (this.maxRadius - 8) * ease;
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 14;
        ctx.lineWidth = Math.max(1, this.lineWidth * (1 - t));
        ctx.beginPath();
        ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    class FloatingText {
      constructor(x, y, text, color = '#ffffff', size = 15) {
        this.x = x;
        this.y = y;
        this.vy = -52;
        this.text = text;
        this.color = color;
        this.size = size;
        this.life = 0.85;
        this.maxLife = 0.85;
      }

      update(dt) {
        this.y += this.vy * dt;
        this.vy *= Math.pow(0.95, dt * 60);
        this.life -= dt;
      }

      draw(ctx) {
        const alpha = Math.max(0, Math.min(1, (this.life / this.maxLife) * 1.4));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${this.size}px 'Orbitron', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
      }
    }

    /* ==========================================================================
       5. GAME ENTITIES (PLAYER, PROJECTILES, ENEMIES, BOSS, POWERUPS)
       ========================================================================== */
    class Player {
      constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.radius = 16;
        this.angle = -Math.PI / 2;

        // Vitals
        this.maxHp = 100;
        this.hp = 100;
        this.maxShield = 100;
        this.shield = 0;

        // Movement & Dash
        this.accel = 2400;
        this.friction = 0.89;
        this.dashCooldown = 2.1;
        this.dashTimer = 0;
        this.dashDuration = 0.18;
        this.dashActiveTimer = 0;
        this.dashDirX = 0;
        this.dashDirY = -1;
        this.invulnTimer = 0;
        this.afterimages = [];

        // Weapons & Powerup Durations
        this.fireCooldown = 0;
        this.tripleTimer = 0;
        this.rapidTimer = 0;
      }

      get isDashing() {
        return this.dashActiveTimer > 0;
      }

      get isInvulnerable() {
        return this.invulnTimer > 0 || this.dashActiveTimer > 0;
      }

      triggerDash(moveX, moveY, sound) {
        if (this.dashTimer > 0 || this.isDashing) return false;
        let dx = moveX;
        let dy = moveY;
        const len = Math.hypot(dx, dy);
        if (len > 0.05) {
          dx /= len;
          dy /= len;
        } else {
          dx = Math.cos(this.angle);
          dy = Math.sin(this.angle);
        }
        this.dashDirX = dx;
        this.dashDirY = dy;
        this.dashActiveTimer = this.dashDuration;
        this.dashTimer = this.dashCooldown;
        this.invulnTimer = Math.max(this.invulnTimer, this.dashDuration + 0.12);
        sound.playDash();
        return true;
      }

      update(dt, input, width, height, game) {
        // Timers
        if (this.dashTimer > 0) this.dashTimer = Math.max(0, this.dashTimer - dt);
        if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
        if (this.tripleTimer > 0) this.tripleTimer = Math.max(0, this.tripleTimer - dt);
        if (this.rapidTimer > 0) this.rapidTimer = Math.max(0, this.rapidTimer - dt);

        // Aiming
        if (input.hasAimTarget) {
          const targetAngle = Math.atan2(input.aimY - this.y, input.aimX - this.x);
          this.angle = targetAngle;
        } else if (Math.hypot(input.moveX, input.moveY) > 0.1) {
          this.angle = Math.atan2(input.moveY, input.moveX);
        }

        // Movement physics
        if (this.isDashing) {
          this.dashActiveTimer -= dt;
          const dashSpeed = 1080;
          this.vx = this.dashDirX * dashSpeed;
          this.vy = this.dashDirY * dashSpeed;

          // Record neon silhouette afterimage
          this.afterimages.push({
            x: this.x,
            y: this.y,
            angle: this.angle,
            life: 0.22
          });
        } else {
          this.vx += input.moveX * this.accel * dt;
          this.vy += input.moveY * this.accel * dt;
          const damp = Math.pow(this.friction, dt * 60);
          this.vx *= damp;
          this.vy *= damp;
        }

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Arena Boundary Clamping
        const pad = this.radius + 8;
        if (this.x < pad) { this.x = pad; this.vx = Math.max(0, this.vx); }
        if (this.x > width - pad) { this.x = width - pad; this.vx = Math.min(0, this.vx); }
        if (this.y < pad) { this.y = pad; this.vy = Math.max(0, this.vy); }
        if (this.y > height - pad) { this.y = height - pad; this.vy = Math.min(0, this.vy); }

        // Update dash afterimages
        for (let i = this.afterimages.length - 1; i >= 0; i--) {
          this.afterimages[i].life -= dt;
          if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
        }

        // Engine thruster exhaust particles
        const speed = Math.hypot(this.vx, this.vy);
        if (speed > 45 && Math.random() < 0.75) {
          const backX = this.x - Math.cos(this.angle) * 16;
          const backY = this.y - Math.sin(this.angle) * 16;
          const spread = (Math.random() - 0.5) * 0.5;
          const pAngle = this.angle + Math.PI + spread;
          const pSpeed = 90 + Math.random() * 110;
          game.spawnParticle(
            backX, backY,
            Math.cos(pAngle) * pSpeed,
            Math.sin(pAngle) * pSpeed,
            this.isDashing ? '#05ffa1' : '#00f5ff',
            this.isDashing ? 3.5 : 2.3,
            0.22
          );
        }

        // Firing logic
        const wantsFire = input.firing || input.autoFire;
        if (wantsFire && this.fireCooldown <= 0) {
          this.shoot(game);
        }
      }

      shoot(game) {
        const isRapid = this.rapidTimer > 0;
        const isTriple = this.tripleTimer > 0;
        this.fireCooldown = isRapid ? 0.085 : 0.155;

        const bulletSpeed = isRapid ? 960 : 820;
        const noseX = this.x + Math.cos(this.angle) * 18;
        const noseY = this.y + Math.sin(this.angle) * 18;

        const angles = isTriple
          ? [this.angle - 0.14, this.angle, this.angle + 0.14]
          : [this.angle];

        angles.forEach(a => {
          game.bullets.push(new Bullet(
            noseX,
            noseY,
            Math.cos(a) * bulletSpeed,
            Math.sin(a) * bulletSpeed,
            true,
            isTriple ? '#05ffa1' : '#00f5ff',
            isRapid ? 16 : 18
          ));
        });

        game.sound.playLaser(isTriple, isRapid);
      }

      draw(ctx) {
        // Draw dash afterimages
        this.afterimages.forEach(img => {
          ctx.save();
          ctx.translate(img.x, img.y);
          ctx.rotate(img.angle);
          ctx.globalAlpha = (img.life / 0.22) * 0.45;
          ctx.strokeStyle = '#05ffa1';
          ctx.lineWidth = 2;
          this._traceShipPath(ctx);
          ctx.stroke();
          ctx.restore();
        });

        ctx.save();
        ctx.translate(this.x, this.y);

        // Active Aegis Shield aura
        if (this.shield > 0) {
          ctx.save();
          const pulse = 0.75 + 0.25 * Math.sin(performance.now() * 0.008);
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + 0.35 * (this.shield / this.maxShield)})`;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 14;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, this.radius + 8 + pulse * 1.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Invulnerability blink after taking damage
        if (this.invulnTimer > 0 && !this.isDashing && Math.floor(this.invulnTimer * 20) % 2 === 0) {
          ctx.globalAlpha = 0.45;
        }

        ctx.rotate(this.angle);

        // Neon Vector Fighter Hull
        const primaryColor = this.isDashing ? '#05ffa1' : '#00f5ff';
        ctx.shadowColor = primaryColor;
        ctx.shadowBlur = 18;
        ctx.fillStyle = 'rgba(0, 245, 255, 0.16)';
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = 2.4;

        this._traceShipPath(ctx);
        ctx.fill();
        ctx.stroke();

        // Bright white cockpit core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-3, -4);
        ctx.lineTo(-1, 0);
        ctx.lineTo(-3, 4);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }

      _traceShipPath(ctx) {
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(-14, -13);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-14, 13);
        ctx.closePath();
      }
    }

