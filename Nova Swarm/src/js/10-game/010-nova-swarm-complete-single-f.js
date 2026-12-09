
    /**
     * ==========================================================================
     * NOVA SWARM - COMPLETE SINGLE-FILE HTML5 ARCADE SHOOTER
     * ==========================================================================
     * Architecture:
     *  1. StorageHelper: Safe localStorage wrapper for High Score persistence.
     *  2. SoundEngine: Zero-asset procedural Web Audio API synthesizer.
     *  3. Starfield: Multi-layered parallax nebula & star backdrop.
     *  4. Particle & FloatingText: Visual juice, shockwaves, sparks & score popups.
     *  5. Entities: Player, Bullet, Enemy (Chaser, Orbiter, Splitter, Boss), PowerUp.
     *  6. InputManager: Unified Desktop (Keyboard/Mouse) & Mobile (Dual Virtual Sticks).
     *  7. GameEngine: Fixed-timestep loop, wave director, collision & renderer.
     */

    /* ==========================================================================
       1. SAFE STORAGE HELPER
       ========================================================================== */
    const StorageHelper = {
      getHighScore() {
        try {
          return parseInt(localStorage.getItem('taco.novaswarm.best') || localStorage.getItem('nova_swarm_highscore') || '0', 10) || 0;
        } catch (e) {
          return 0;
        }
      },
      setHighScore(val) {
        try {
          localStorage.setItem('taco.novaswarm.best', String(Math.floor(val)));
        } catch (e) {
          // Ignore storage restrictions in sandboxed environments
        }
      }
    };

    /* ==========================================================================
       2. PROCEDURAL WEB AUDIO API SOUND ENGINE
       ========================================================================== */
    class SoundEngine {
      constructor() {
        this.ctx = null;
        this.muted = false;
        this.noiseBuffer = null;
      }

      init() {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            this.ctx = new AudioCtx();
            this._createNoiseBuffer();
          }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      }

      _createNoiseBuffer() {
        if (!this.ctx) return;
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * 1.2;
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
      }

      toggleMute() {
        this.muted = !this.muted;
        return this.muted;
      }

      playLaser(isTriple = false, isRapid = false) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = isTriple ? 'sawtooth' : 'triangle';
        const baseFreq = isRapid ? 960 : 780;
        const jitter = (Math.random() - 0.5) * 90;
        osc.frequency.setValueAtTime(baseFreq + jitter, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.085);

        gain.gain.setValueAtTime(0.085, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
      }

      playEnemyShoot() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      }

      playHit() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240 + Math.random() * 80, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.05);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.055);
      }

      playExplosion(scale = 1.0) {
        if (this.muted || !this.ctx || !this.noiseBuffer) return;
        const now = this.ctx.currentTime;
        const duration = Math.min(0.85, 0.22 * scale);

        // Filtered white noise burst
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950 * Math.min(1.5, scale), now);
        filter.frequency.exponentialRampToValueAtTime(70, now + duration);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(Math.min(0.28, 0.14 * scale), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start(now);
        noise.stop(now + duration);

        // Sub-bass punch
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(125, now);
        sub.frequency.exponentialRampToValueAtTime(32, now + duration * 0.9);
        subGain.gain.setValueAtTime(Math.min(0.25, 0.14 * scale), now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.9);
        sub.connect(subGain);
        subGain.connect(this.ctx.destination);
        sub.start(now);
        sub.stop(now + duration);
      }

      playDash() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;

        // Swept sci-fi phase whoosh
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.22);

        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.23);
      }

      playPowerUp(isNova = false) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const notes = isNova ? [330, 440, 660, 880, 1320] : [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          const t = now + idx * 0.045;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.09, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 0.17);
        });
      }

      playPlayerDamage() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.linearRampToValueAtTime(55, now + 0.24);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      }

      playWaveClear() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const chord = [440, 554.37, 659.25, 880];
        chord.forEach((freq, i) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          const t = now + i * 0.06;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.075, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 0.36);
        });
      }

      playBossWarning() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        for (let i = 0; i < 2; i++) {
          const t = now + i * 0.28;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(140, t);
          osc.frequency.linearRampToValueAtTime(95, t + 0.22);
          gain.gain.setValueAtTime(0.14, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 0.25);
        }
      }
    }

    /* ==========================================================================
       3. PARALLAX STARFIELD & CYBER GRID BACKGROUND
       ========================================================================== */
    class Starfield {
      constructor(width, height) {
        this.width = width;
        this.height = height;
        this.layers = [
          { count: 75, speed: 0.08, size: 1.1, alpha: 0.38, color: '#8ea4c8', stars: [] },
          { count: 50, speed: 0.20, size: 1.7, alpha: 0.65, color: '#00f5ff', stars: [] },
          { count: 25, speed: 0.38, size: 2.3, alpha: 0.85, color: '#ffffff', stars: [] }
        ];
        this.init();
      }

      init() {
        this.layers.forEach(layer => {
          layer.stars = [];
          for (let i = 0; i < layer.count; i++) {
            layer.stars.push({
              x: Math.random() * this.width,
              y: Math.random() * this.height,
              twinkle: Math.random() * Math.PI * 2
            });
          }
        });
      }

      resize(width, height) {
        this.width = width;
        this.height = height;
        this.init();
      }

      update(dt, vx, vy) {
        this.layers.forEach(layer => {
          layer.stars.forEach(s => {
            s.twinkle += dt * 2.5;
            // Subtle drift + parallax response to player velocity
            s.x -= (vx * layer.speed + 8 * layer.speed) * dt;
            s.y -= (vy * layer.speed - 12 * layer.speed) * dt;

            if (s.x < 0) s.x += this.width;
            if (s.x > this.width) s.x -= this.width;
            if (s.y < 0) s.y += this.height;
            if (s.y > this.height) s.y -= this.height;
          });
        });
      }

      draw(ctx, playerX, playerY) {
        // Deep radial nebula gradient
        const grad = ctx.createRadialGradient(
          this.width * 0.5, this.height * 0.45, 40,
          this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.85
        );
        grad.addColorStop(0, '#0b1026');
        grad.addColorStop(0.55, '#050714');
        grad.addColorStop(1, '#020308');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);

        // Subtle tactical arena grid with gentle parallax
        const gridSize = 64;
        const offsetX = (-playerX * 0.06) % gridSize;
        const offsetY = (-playerY * 0.06) % gridSize;
        ctx.strokeStyle = 'rgba(0, 245, 255, 0.035)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = offsetX; x < this.width; x += gridSize) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, this.height);
        }
        for (let y = offsetY; y < this.height; y += gridSize) {
          ctx.moveTo(0, y);
          ctx.lineTo(this.width, y);
        }
        ctx.stroke();

        // Draw parallax stars
        this.layers.forEach(layer => {
          ctx.fillStyle = layer.color;
          layer.stars.forEach(s => {
            const pulse = 0.75 + 0.25 * Math.sin(s.twinkle);
            ctx.globalAlpha = layer.alpha * pulse;
            ctx.beginPath();
            ctx.arc(s.x, s.y, layer.size, 0, Math.PI * 2);
            ctx.fill();
          });
        });
        ctx.globalAlpha = 1;
      }
    }

