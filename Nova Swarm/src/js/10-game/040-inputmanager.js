    /* ==========================================================================
       6. UNIFIED INPUT MANAGER (DESKTOP KEYBOARD/MOUSE + DUAL TOUCH STICKS)
       ========================================================================== */
    class InputManager {
      constructor(canvas, onDash, onTogglePause, onToggleAutoFire, onToggleMute) {
        this.canvas = canvas;
        this.onDash = onDash;
        this.onTogglePause = onTogglePause;
        this.onToggleAutoFire = onToggleAutoFire;
        this.onToggleMute = onToggleMute;

        this.keys = {};
        this.mouseX = window.innerWidth / 2;
        this.mouseY = window.innerHeight / 2;
        this.mouseDown = false;
        this.hasMouseMoved = false;
        this.autoFire = false;

        // Touch virtual sticks state
        this.isTouchDevice = false;
        this.leftTouch = null;  // { id, startX, startY, currX, currY }
        this.rightTouch = null; // { id, startX, startY, currX, currY }

        this._bindEvents();
      }

      get moveX() {
        let x = 0;
        if (this.keys['KeyA'] || this.keys['ArrowLeft']) x -= 1;
        if (this.keys['KeyD'] || this.keys['ArrowRight']) x += 1;

        if (this.leftTouch) {
          const dx = this.leftTouch.currX - this.leftTouch.startX;
          const dy = this.leftTouch.currY - this.leftTouch.startY;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            x = dx / Math.max(45, dist);
          }
        }
        return Math.max(-1, Math.min(1, x));
      }

      get moveY() {
        let y = 0;
        if (this.keys['KeyW'] || this.keys['ArrowUp']) y -= 1;
        if (this.keys['KeyS'] || this.keys['ArrowDown']) y += 1;

        if (this.leftTouch) {
          const dx = this.leftTouch.currX - this.leftTouch.startX;
          const dy = this.leftTouch.currY - this.leftTouch.startY;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            y = dy / Math.max(45, dist);
          }
        }
        return Math.max(-1, Math.min(1, y));
      }

      get hasAimTarget() {
        if (this.rightTouch) {
          const dist = Math.hypot(
            this.rightTouch.currX - this.rightTouch.startX,
            this.rightTouch.currY - this.rightTouch.startY
          );
          return dist > 10;
        }
        return this.hasMouseMoved;
      }

      get aimX() {
        if (this.rightTouch) {
          return this.mouseX; // Updated dynamically relative to player
        }
        return this.mouseX;
      }

      get aimY() {
        return this.mouseY;
      }

      get firing() {
        if (this.rightTouch) {
          const dist = Math.hypot(
            this.rightTouch.currX - this.rightTouch.startX,
            this.rightTouch.currY - this.rightTouch.startY
          );
          return dist > 12;
        }
        return this.mouseDown;
      }

      updateTouchAim(playerX, playerY) {
        if (this.rightTouch) {
          const dx = this.rightTouch.currX - this.rightTouch.startX;
          const dy = this.rightTouch.currY - this.rightTouch.startY;
          if (Math.hypot(dx, dy) > 10) {
            this.mouseX = playerX + dx * 4;
            this.mouseY = playerY + dy * 4;
          }
        }
      }

      drawTouchSticks(ctx) {
        [this.leftTouch, this.rightTouch].forEach((stick, idx) => {
          if (!stick) return;
          const color = idx === 0 ? '#00f5ff' : '#ff2a6d';
          const maxR = 48;
          const dx = stick.currX - stick.startX;
          const dy = stick.currY - stick.startY;
          const dist = Math.hypot(dx, dy);
          const clamped = Math.min(maxR, dist);
          const angle = Math.atan2(dy, dx);
          const knobX = stick.startX + Math.cos(angle) * clamped;
          const knobY = stick.startY + Math.sin(angle) * clamped;

          ctx.save();
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(stick.startX, stick.startY, maxR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = color;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.arc(knobX, knobY, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }

      _bindEvents() {
        window.addEventListener('keydown', (e) => {
          this.keys[e.code] = true;
          if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
            e.preventDefault();
            this.onDash();
          } else if (e.code === 'KeyP' || e.code === 'Escape') {
            this.onTogglePause();
          } else if (e.code === 'KeyF') {
            this.onToggleAutoFire();
          } else if (e.code === 'KeyM') {
            this.onToggleMute();
          }
        });

        window.addEventListener('keyup', (e) => {
          this.keys[e.code] = false;
        });

        window.addEventListener('mousemove', (e) => {
          this.mouseX = e.clientX;
          this.mouseY = e.clientY;
          this.hasMouseMoved = true;
        });

        this.canvas.addEventListener('mousedown', (e) => {
          if (e.button === 0) {
            this.mouseDown = true;
            this.mouseX = e.clientX;
            this.mouseY = e.clientY;
            this.hasMouseMoved = true;
          } else if (e.button === 2) {
            e.preventDefault();
            this.onDash();
          }
        });

        window.addEventListener('mouseup', (e) => {
          if (e.button === 0) this.mouseDown = false;
        });

        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

        // Touch Events for Dual Virtual Joysticks
        this.canvas.addEventListener('touchstart', (e) => {
          e.preventDefault();
          if (!this.isTouchDevice) {
            this.isTouchDevice = true;
            const touchUi = document.getElementById('touch-ui');
            if (touchUi) touchUi.classList.add('visible');
          }

          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.clientX < window.innerWidth * 0.5 && !this.leftTouch) {
              this.leftTouch = {
                id: t.identifier,
                startX: t.clientX,
                startY: t.clientY,
                currX: t.clientX,
                currY: t.clientY
              };
            } else if (t.clientX >= window.innerWidth * 0.5 && !this.rightTouch) {
              this.rightTouch = {
                id: t.identifier,
                startX: t.clientX,
                startY: t.clientY,
                currX: t.clientX,
                currY: t.clientY
              };
            }
          }
        }, { passive: false });

        this.canvas.addEventListener('touchmove', (e) => {
          e.preventDefault();
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (this.leftTouch && t.identifier === this.leftTouch.id) {
              this.leftTouch.currX = t.clientX;
              this.leftTouch.currY = t.clientY;
            } else if (this.rightTouch && t.identifier === this.rightTouch.id) {
              this.rightTouch.currX = t.clientX;
              this.rightTouch.currY = t.clientY;
            }
          }
        }, { passive: false });

        const endTouch = (e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (this.leftTouch && t.identifier === this.leftTouch.id) {
              this.leftTouch = null;
            } else if (this.rightTouch && t.identifier === this.rightTouch.id) {
              this.rightTouch = null;
            }
          }
        };

        this.canvas.addEventListener('touchend', endTouch);
        this.canvas.addEventListener('touchcancel', endTouch);
      }
    }

    /* ==========================================================================
       7. MAIN GAME ENGINE & WAVE DIRECTOR
       ========================================================================== */
    class GameEngine {
      constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);

        this.sound = new SoundEngine();
        this.starfield = new Starfield(this.width, this.height);

        // Game State: 'START' | 'PLAYING' | 'PAUSED' | 'GAMEOVER'
        this.state = 'START';
        this.score = 0;
        this.highScore = StorageHelper.getHighScore();
        this.wave = 1;
        this.kills = 0;
        this.combo = 1;
        this.maxCombo = 1;
        this.comboTimer = 0;
        this.comboMaxTime = 3.0;

        // Wave Spawner State
        this.enemiesToSpawn = [];
        this.spawnCooldown = 0;
        this.waveClearDelay = 0;
        this.activeBoss = null;

        // Screen Shake
        this.shakeMagnitude = 0;
        this.shakeDuration = 0;

        // Entity Collections
        this.player = new Player(this.width / 2, this.height / 2);
        this.bullets = [];
        this.enemies = [];
        this.powerups = [];
        this.particles = [];
        this.shockwaves = [];
        this.floatingTexts = [];

        this.input = new InputManager(
          this.canvas,
          () => this.handleDash(),
          () => this.togglePause(),
          () => this.toggleAutoFire(),
          () => this.toggleMute()
        );

        this._cacheDOM();
        this._bindUIEvents();
        this.resize();
        window.addEventListener('resize', () => this.resize());

        // Initialize Start Screen High Score
        this.dom.highscoreVal.textContent = this.highScore.toLocaleString();
        this.dom.startHighscore.textContent = this.highScore.toLocaleString();
      }

      _cacheDOM() {
        this.dom = {
          hullFill: document.getElementById('hull-fill'),
          hullVal: document.getElementById('hull-val'),
          shieldFill: document.getElementById('shield-fill'),
          shieldVal: document.getElementById('shield-val'),
          dashFill: document.getElementById('dash-fill'),
          dashVal: document.getElementById('dash-val'),
          wavePill: document.getElementById('wave-pill'),
          bossHud: document.getElementById('boss-hud'),
          bossName: document.getElementById('boss-name'),
          bossFill: document.getElementById('boss-fill'),
          scoreVal: document.getElementById('score-val'),
          highscoreVal: document.getElementById('highscore-val'),
          comboBox: document.getElementById('combo-box'),
          comboText: document.getElementById('combo-text'),
          comboTimerFill: document.getElementById('combo-timer-fill'),
          powerupTimers: document.getElementById('powerup-timers'),
          bannerOverlay: document.getElementById('banner-overlay'),
          bannerTitle: document.getElementById('banner-title'),
          bannerSub: document.getElementById('banner-sub'),
          autofireBtn: document.getElementById('autofire-btn'),
          muteBtn: document.getElementById('mute-btn'),
          pauseBtn: document.getElementById('pause-btn'),
          startScreen: document.getElementById('start-screen'),
          startHighscore: document.getElementById('start-highscore'),
          pauseScreen: document.getElementById('pause-screen'),
          gameoverScreen: document.getElementById('gameover-screen'),
          newRecordBadge: document.getElementById('new-record-badge'),
          finalScore: document.getElementById('final-score'),
          finalBest: document.getElementById('final-best'),
          finalWave: document.getElementById('final-wave'),
          finalKills: document.getElementById('final-kills')
        };
      }

      _bindUIEvents() {
        document.getElementById('start-btn').addEventListener('click', () => {
          this.sound.init();
          this.startNewGame();
        });

        document.getElementById('resume-btn').addEventListener('click', () => {
          this.togglePause();
        });

        document.getElementById('restart-pause-btn').addEventListener('click', () => {
          this.dom.pauseScreen.classList.add('hidden');
          this.startNewGame();
        });

        document.getElementById('play-again-btn').addEventListener('click', () => {
          this.sound.init();
          this.startNewGame();
        });

        this.dom.autofireBtn.addEventListener('click', () => this.toggleAutoFire());
        this.dom.muteBtn.addEventListener('click', () => this.toggleMute());
        this.dom.pauseBtn.addEventListener('click', () => this.togglePause());

        const mobileDash = document.getElementById('mobile-dash-btn');
        mobileDash.addEventListener('touchstart', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.handleDash();
        }, { passive: false });
        mobileDash.addEventListener('click', () => this.handleDash());
      }

      resize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);

        this.canvas.width = Math.floor(this.width * this.dpr);
        this.canvas.height = Math.floor(this.height * this.dpr);
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.starfield.resize(this.width, this.height);
      }

      startNewGame() {
        this.sound.init();
        this.state = 'PLAYING';
        this.score = 0;
        this.wave = 1;
        this.kills = 0;
        this.combo = 1;
        this.maxCombo = 1;
        this.comboTimer = 0;

        this.player = new Player(this.width / 2, this.height / 2);
        this.bullets = [];
        this.enemies = [];
        this.powerups = [];
        this.particles = [];
        this.shockwaves = [];
        this.floatingTexts = [];
        this.activeBoss = null;

        this.dom.startScreen.classList.add('hidden');
        this.dom.pauseScreen.classList.add('hidden');
        this.dom.gameoverScreen.classList.add('hidden');
        this.dom.bossHud.style.display = 'none';

        this.startWave(1);
      }

      togglePause() {
        if (this.state === 'PLAYING') {
          this.state = 'PAUSED';
          this.dom.pauseScreen.classList.remove('hidden');
        } else if (this.state === 'PAUSED') {
          this.state = 'PLAYING';
          this.dom.pauseScreen.classList.add('hidden');
        }
      }

      toggleAutoFire() {
        this.input.autoFire = !this.input.autoFire;
        this.dom.autofireBtn.textContent = `AUTO: ${this.input.autoFire ? 'ON' : 'OFF'}`;
        this.dom.autofireBtn.classList.toggle('active', this.input.autoFire);
      }

      toggleMute() {
        this.sound.init();
        const muted = this.sound.toggleMute();
        this.dom.muteBtn.textContent = `SFX: ${muted ? 'OFF' : 'ON'}`;
        this.dom.muteBtn.classList.toggle('active', !muted);
      }

      handleDash() {
        if (this.state !== 'PLAYING') return;
        const dashed = this.player.triggerDash(this.input.moveX, this.input.moveY, this.sound);
        if (dashed) {
          this.shockwaves.push(new Shockwave(this.player.x, this.player.y, 65, '#05ffa1', 0.3, 3));
          this.addShake(5, 0.14);
        }
      }

      showBanner(title, sub, duration = 1800) {
        this.dom.bannerTitle.textContent = title;
        this.dom.bannerSub.textContent = sub;
        this.dom.bannerOverlay.classList.add('show');
        clearTimeout(this._bannerTimeout);
        this._bannerTimeout = setTimeout(() => {
          this.dom.bannerOverlay.classList.remove('show');
        }, duration);
      }

      startWave(waveNum) {
        this.wave = waveNum;
        this.dom.wavePill.textContent = `WAVE ${String(waveNum).padStart(2, '0')}`;
        this.enemiesToSpawn = [];
        this.spawnCooldown = 0.4;

        const isBossWave = waveNum % 5 === 0;
        const waveScale = 1 + (waveNum - 1) * 0.14;

        if (isBossWave) {
          const bossNames = [
            'OMEGA DREADNOUGHT',
            'VOID LEVIATHAN',
            'HYPERION CORE',
            'NEMESIS PRIME'
          ];
          const bName = bossNames[(Math.floor(waveNum / 5) - 1) % bossNames.length];
          this.dom.bossName.textContent = bName;
          this.showBanner('WARNING // BOSS WAVE', bName, 2200);
          this.sound.playBossWarning();

          // Spawn Boss at top-center edge
          const boss = new Enemy(this.width / 2, 95, 'boss', waveScale);
          this.enemies.push(boss);
          this.activeBoss = boss;
          this.dom.bossHud.style.display = 'flex';

          // Light escort drones
          const escortCount = 4 + Math.floor(waveNum / 5) * 2;
          for (let i = 0; i < escortCount; i++) {
            this.enemiesToSpawn.push({ type: i % 2 === 0 ? 'chaser' : 'orbiter', scale: waveScale });
          }
        } else {
          this.dom.bossHud.style.display = 'none';
          this.activeBoss = null;
          this.showBanner(
            `WAVE ${String(waveNum).padStart(2, '0')}`,
            waveNum === 1 ? 'ENGAGE HOSTILE SWARM' : 'THREAT LEVEL ESCALATING',
            1600
          );

          const totalEnemies = 6 + waveNum * 3;
          for (let i = 0; i < totalEnemies; i++) {
            const roll = Math.random();
            let type = 'chaser';
            if (waveNum >= 3 && roll > 0.76) {
              type = 'splitter';
            } else if (waveNum >= 2 && roll > 0.48) {
              type = 'orbiter';
            }
            this.enemiesToSpawn.push({ type, scale: waveScale });
          }
