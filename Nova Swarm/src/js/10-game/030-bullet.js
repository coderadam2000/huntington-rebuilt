    class Bullet {
      constructor(x, y, vx, vy, isPlayer, color, damage = 15, radius = 4) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.isPlayer = isPlayer;
        this.color = color;
        this.damage = damage;
        this.radius = radius;
        this.dead = false;
      }

      update(dt, width, height) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        const margin = 60;
        if (
          this.x < -margin || this.x > width + margin ||
          this.y < -margin || this.y > height + margin
        ) {
          this.dead = true;
        }
      }

      draw(ctx) {
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 12;
        ctx.lineCap = 'round';

        if (this.isPlayer) {
          const angle = Math.atan2(this.vy, this.vx);
          const len = 16;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(this.x - Math.cos(angle) * len, this.y - Math.sin(angle) * len);
          ctx.lineTo(this.x, this.y);
          ctx.stroke();

          // White hot core
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = this.color;
          ctx.beginPath();
          ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(this.x, this.y, this.radius * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    class Enemy {
      /**
       * Types:
       *  - 'chaser': Fast crimson triangular dart
       *  - 'orbiter': Amber diamond sniper that orbits player and fires bolts
       *  - 'splitter': Emerald armored octagon that splits into 2 mini-chasers
       *  - 'mini': Fast green shard spawned from splitters
       *  - 'boss': Massive multi-phase Neon Dreadnought
       */
      constructor(x, y, type, waveScale = 1) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.type = type;
        this.angle = 0;
        this.spin = 0;
        this.hitFlash = 0;
        this.spawnTimer = 0.45; // Brief warp-in protection/animation
        this.dead = false;

        if (type === 'chaser') {
          this.radius = 14;
          this.hp = Math.round(24 * waveScale);
          this.maxHp = this.hp;
          this.speed = Math.min(340, 195 + waveScale * 14);
          this.color = '#ff2a6d';
          this.scoreValue = 100;
        } else if (type === 'orbiter') {
          this.radius = 17;
          this.hp = Math.round(42 * waveScale);
          this.maxHp = this.hp;
          this.speed = Math.min(240, 145 + waveScale * 10);
          this.color = '#ffb703';
          this.scoreValue = 180;
          this.orbitDir = Math.random() < 0.5 ? 1 : -1;
          this.shootTimer = 1.1 + Math.random() * 1.2;
        } else if (type === 'splitter') {
          this.radius = 25;
          this.hp = Math.round(95 * waveScale);
          this.maxHp = this.hp;
          this.speed = Math.min(165, 95 + waveScale * 7);
          this.color = '#05ffa1';
          this.scoreValue = 260;
        } else if (type === 'mini') {
          this.radius = 11;
          this.hp = Math.round(16 * waveScale);
          this.maxHp = this.hp;
          this.speed = Math.min(370, 235 + waveScale * 14);
          this.color = '#05ffa1';
          this.scoreValue = 65;
          this.spawnTimer = 0.1;
        } else if (type === 'boss') {
          this.radius = 52;
          this.hp = Math.round(1150 * waveScale);
          this.maxHp = this.hp;
          this.speed = 92;
          this.color = '#ff0055';
          this.scoreValue = 2500;
          this.attackTimer = 1.6;
          this.patternIndex = 0;
          this.chargeTimer = 0;
          this.chargeVx = 0;
          this.chargeVy = 0;
          this.telegraphTimer = 0;
        }
      }

      update(dt, player, game) {
        if (this.spawnTimer > 0) {
          this.spawnTimer = Math.max(0, this.spawnTimer - dt);
        }
        if (this.hitFlash > 0) {
          this.hitFlash = Math.max(0, this.hitFlash - dt);
        }

        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const dirX = dx / dist;
        const dirY = dy / dist;

        if (this.type === 'chaser' || this.type === 'mini') {
          this.angle = Math.atan2(dy, dx);
          this.vx += (dirX * this.speed - this.vx) * 4.5 * dt;
          this.vy += (dirY * this.speed - this.vy) * 4.5 * dt;
        } else if (this.type === 'orbiter') {
          this.angle = Math.atan2(dy, dx);
          this.spin += dt * 3;
          const preferredDist = 260;
          const radialFactor = (dist - preferredDist) / 140;
          const clampedRadial = Math.max(-1, Math.min(1, radialFactor));
          const tangentX = -dirY * this.orbitDir;
          const tangentY = dirX * this.orbitDir;

          const targetVx = (dirX * clampedRadial * 0.75 + tangentX * 0.95) * this.speed;
          const targetVy = (dirY * clampedRadial * 0.75 + tangentY * 0.95) * this.speed;
          this.vx += (targetVx - this.vx) * 3.5 * dt;
          this.vy += (targetVy - this.vy) * 3.5 * dt;

          // Ranged Plasma Shot
          this.shootTimer -= dt;
          if (this.shootTimer <= 0 && this.spawnTimer <= 0) {
            this.shootTimer = 2.0 + Math.random() * 0.7;
            const bSpeed = 330;
            game.bullets.push(new Bullet(
              this.x + dirX * 18,
              this.y + dirY * 18,
              dirX * bSpeed,
              dirY * bSpeed,
              false,
              '#ffb703',
              14,
              5
            ));
            game.sound.playEnemyShoot();
          }
        } else if (this.type === 'splitter') {
          this.spin += dt * 1.4;
          this.vx += (dirX * this.speed - this.vx) * 2.5 * dt;
          this.vy += (dirY * this.speed - this.vy) * 2.5 * dt;
        } else if (this.type === 'boss') {
          this.spin += dt * 1.2;
          this.angle = Math.atan2(dy, dx);

          if (this.chargeTimer > 0) {
            // Executing high-speed dreadnought dash
            this.chargeTimer -= dt;
            this.vx = this.chargeVx;
            this.vy = this.chargeVy;
          } else if (this.telegraphTimer > 0) {
            // Aiming laser before dash
            this.telegraphTimer -= dt;
            this.vx *= 0.88;
            this.vy *= 0.88;
            if (this.telegraphTimer <= 0) {
              this.chargeTimer = 0.55;
              this.chargeVx = dirX * 520;
              this.chargeVy = dirY * 520;
              game.sound.playDash();
            }
          } else {
            // Standard menacing hover toward medium distance
            const targetDist = 240;
            const pull = dist > targetDist ? 1 : -0.4;
            this.vx += (dirX * this.speed * pull - this.vx) * 2.0 * dt;
            this.vy += (dirY * this.speed * pull - this.vy) * 2.0 * dt;

            this.attackTimer -= dt;
            if (this.attackTimer <= 0) {
              this._executeBossAttack(dirX, dirY, game);
            }
          }
        }

        // Soft separation from neighboring enemies so swarms don't completely overlap
        for (let i = 0; i < game.enemies.length; i++) {
          const other = game.enemies[i];
          if (other === this || other.dead) continue;
          const sdx = this.x - other.x;
          const sdy = this.y - other.y;
          const sdist = Math.hypot(sdx, sdy);
          const minSep = this.radius + other.radius + 6;
          if (sdist > 0 && sdist < minSep) {
            const push = ((minSep - sdist) / minSep) * 220 * dt;
            this.vx += (sdx / sdist) * push;
            this.vy += (sdy / sdist) * push;
          }
        }

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Keep boss cleanly inside viewport bounds
        if (this.type === 'boss') {
          const pad = this.radius + 16;
          this.x = Math.max(pad, Math.min(game.width - pad, this.x));
          this.y = Math.max(pad, Math.min(game.height - pad, this.y));
        }
      }

      _executeBossAttack(dirX, dirY, game) {
        this.patternIndex = (this.patternIndex + 1) % 3;
        const baseAngle = Math.atan2(dirY, dirX);

        if (this.patternIndex === 0) {
          // 5-Way Aimed Plasma Spread
          for (let i = -2; i <= 2; i++) {
            const a = baseAngle + i * 0.22;
            game.bullets.push(new Bullet(
              this.x + Math.cos(a) * 48,
              this.y + Math.sin(a) * 48,
              Math.cos(a) * 340,
              Math.sin(a) * 340,
              false,
              '#ff0055',
              16,
              6
            ));
          }
          game.sound.playEnemyShoot();
          this.attackTimer = 1.65;
        } else if (this.patternIndex === 1) {
          // 14-Bolt Radial Nova Ring
          const count = 14;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + this.spin;
            game.bullets.push(new Bullet(
              this.x + Math.cos(a) * 48,
              this.y + Math.sin(a) * 48,
              Math.cos(a) * 255,
              Math.sin(a) * 255,
              false,
              '#b5179e',
              15,
              5.5
            ));
          }
          game.sound.playEnemyShoot();
          this.attackTimer = 1.85;
        } else {
          // Telegraphed Charge Dash
          this.telegraphTimer = 0.65;
          this.attackTimer = 2.1;
        }
      }

      draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        // Warp-in spawn ring animation
        if (this.spawnTimer > 0) {
          const t = this.spawnTimer / 0.45;
          ctx.globalAlpha = 1 - t * 0.6;
          ctx.strokeStyle = this.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, this.radius * (1 + t * 1.4), 0, Math.PI * 2);
          ctx.stroke();
        }

        const drawColor = this.hitFlash > 0 ? '#ffffff' : this.color;
        ctx.strokeStyle = drawColor;
        ctx.shadowColor = drawColor;
        ctx.shadowBlur = this.type === 'boss' ? 24 : 14;
        ctx.lineWidth = this.type === 'boss' ? 3.2 : 2.3;

        if (this.type === 'chaser' || this.type === 'mini') {
          ctx.rotate(this.angle);
          ctx.fillStyle = 'rgba(255, 42, 109, 0.18)';
          ctx.beginPath();
          ctx.moveTo(this.radius + 3, 0);
          ctx.lineTo(-this.radius, -this.radius * 0.85);
          ctx.lineTo(-this.radius * 0.45, 0);
          ctx.lineTo(-this.radius, this.radius * 0.85);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (this.type === 'orbiter') {
          // Outer rotating diamond + inner eye
          ctx.save();
          ctx.rotate(this.spin);
          ctx.fillStyle = 'rgba(255, 183, 3, 0.16)';
          ctx.beginPath();
          ctx.moveTo(0, -this.radius);
          ctx.lineTo(this.radius, 0);
          ctx.lineTo(0, this.radius);
          ctx.lineTo(-this.radius, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = drawColor;
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (this.type === 'splitter') {
          ctx.rotate(this.spin);
          ctx.fillStyle = 'rgba(5, 255, 161, 0.14)';
          const sides = 6;
          ctx.beginPath();
          for (let i = 0; i < sides; i++) {
            const a = (i / sides) * Math.PI * 2;
            const px = Math.cos(a) * this.radius;
            const py = Math.sin(a) * this.radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Inner twin-core indicator
          ctx.beginPath();
          ctx.arc(-6, 0, 4, 0, Math.PI * 2);
          ctx.arc(6, 0, 4, 0, Math.PI * 2);
          ctx.stroke();
        } else if (this.type === 'boss') {
          // Telegraphed charge laser sightline
          if (this.telegraphTimer > 0) {
            ctx.save();
            ctx.rotate(this.angle);
            ctx.strokeStyle = 'rgba(255, 0, 85, 0.55)';
            ctx.setLineDash([10, 8]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(this.radius, 0);
            ctx.lineTo(650, 0);
            ctx.stroke();
            ctx.restore();
          }

          // Outer Rotating Dreadnought Octagon
          ctx.save();
          ctx.rotate(this.spin);
          ctx.fillStyle = 'rgba(255, 0, 85, 0.14)';
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const r = i % 2 === 0 ? this.radius : this.radius * 0.82;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Counter-rotating inner reactor ring
          ctx.save();
          ctx.rotate(-this.spin * 1.8);
          ctx.strokeStyle = this.hitFlash > 0 ? '#ffffff' : '#ffb703';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
            ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32);
          }
          ctx.stroke();
          ctx.restore();

          // Central Reactor Core
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    class PowerUp {
      /**
       * Types:
       *  - 'triple': Triple Shot (cyan/emerald)
       *  - 'rapid': Rapid Fire (amber)
       *  - 'shield': Aegis Shield + Hull repair (sky blue)
       *  - 'nova': Instant EMP Nova Bomb (magenta/crimson)
       */
      constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.radius = 15;
        this.life = 11.0;
        this.pulse = Math.random() * Math.PI * 2;
        this.dead = false;

        const config = {
          triple: { color: '#05ffa1', label: 'T', name: 'TRIPLE SHOT' },
          rapid:  { color: '#ffb703', label: 'R', name: 'RAPID FIRE' },
          shield: { color: '#38bdf8', label: 'S', name: 'AEGIS SHIELD' },
          nova:   { color: '#ff2a6d', label: 'N', name: 'NOVA BOMB!' }
        };
        this.color = config[type].color;
        this.label = config[type].label;
        this.name = config[type].name;
      }

      update(dt, player) {
        this.life -= dt;
        this.pulse += dt * 5;
        if (this.life <= 0) {
          this.dead = true;
          return;
        }

        // Gentle magnetic pull toward player when nearby
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 175 && dist > 1) {
          const pull = ((175 - dist) / 175) * 360 * dt;
          this.x += (dx / dist) * pull;
          this.y += (dy / dist) * pull;
        }
      }

      draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        // Blink when about to expire
        if (this.life < 2.5 && Math.floor(this.life * 8) % 2 === 0) {
          ctx.globalAlpha = 0.4;
        }

        const scale = 1 + 0.12 * Math.sin(this.pulse);
        ctx.scale(scale, scale);

        ctx.strokeStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = 'rgba(6, 12, 28, 0.85)';
        ctx.lineWidth = 2.4;

        // Hexagon badge
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          const px = Math.cos(a) * this.radius;
          const py = Math.sin(a) * this.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = "900 13px 'Orbitron', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.label, 0, 1);

        ctx.restore();
      }
    }

