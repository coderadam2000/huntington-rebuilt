
(() => {
  'use strict';

  /* ==========================================================================
     1. INLINE SVG ICON & INGREDIENT ARTWORK LIBRARY (ZERO EXTERNAL DEPENDENCIES)
  ========================================================================== */
  function getIngredientSVG(id) {
    switch (id) {
      case 'dough':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="24" cy="27" rx="18" ry="13" fill="#e6ccb2" stroke="#b08968" stroke-width="2.5"/>
          <ellipse cx="22" cy="24" rx="14" ry="9" fill="#f5ebe0"/>
          <circle cx="17" cy="22" r="2" fill="#ffffff" opacity="0.7"/>
          <circle cx="28" cy="26" r="1.5" fill="#d5bdaf"/>
        </svg>`;
      case 'marinara':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="24" cy="28" rx="17" ry="11" fill="#991b1b"/>
          <ellipse cx="24" cy="26" rx="15" ry="9" fill="#dc2626"/>
          <path d="M15 24 Q24 20 33 25" fill="none" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/>
          <circle cx="20" cy="27" r="1.4" fill="#15803d"/>
          <circle cx="28" cy="25" r="1.3" fill="#15803d"/>
        </svg>`;
      case 'pesto':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="24" cy="28" rx="17" ry="11" fill="#14532d"/>
          <ellipse cx="24" cy="26" rx="15" ry="9" fill="#2e7d32"/>
          <path d="M15 25 Q24 21 32 26" fill="none" stroke="#86efac" stroke-width="2" stroke-linecap="round"/>
          <circle cx="21" cy="26" r="1.5" fill="#fef08a"/>
          <circle cx="27" cy="27" r="1.4" fill="#fef08a"/>
        </svg>`;
      case 'mozzarella':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <rect x="8" y="22" width="16" height="5" rx="2.5" transform="rotate(-18 16 24)" fill="#fef9c3" stroke="#eab308" stroke-width="1.3"/>
          <rect x="20" y="18" width="18" height="5" rx="2.5" transform="rotate(14 29 20)" fill="#fffbeb" stroke="#eab308" stroke-width="1.3"/>
          <rect x="13" y="29" width="20" height="5" rx="2.5" transform="rotate(6 23 31)" fill="#fef08a" stroke="#ca8a04" stroke-width="1.3"/>
          <rect x="22" y="26" width="15" height="4.5" rx="2" transform="rotate(-24 29 28)" fill="#ffffff" stroke="#eab308" stroke-width="1.2"/>
        </svg>`;
      case 'pepperoni':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <circle cx="24" cy="24" r="17" fill="#b91c1c" stroke="#7f1d1d" stroke-width="2.5"/>
          <circle cx="24" cy="24" r="13.5" fill="none" stroke="#ef4444" stroke-width="1.2" opacity="0.6"/>
          <circle cx="18" cy="18" r="2.2" fill="#fecaca"/>
          <circle cx="29" cy="17" r="1.9" fill="#fecaca"/>
          <circle cx="30" cy="28" r="2.3" fill="#fecaca"/>
          <circle cx="18" cy="29" r="1.8" fill="#fecaca"/>
          <circle cx="24" cy="23" r="1.6" fill="#fecaca"/>
        </svg>`;
      case 'mushroom':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <rect x="19" y="24" width="10" height="14" rx="3" fill="#e7e5e4" stroke="#78716c" stroke-width="2"/>
          <path d="M9 25 C9 12, 39 12, 39 25 C39 28, 30 27, 24 27 C18 27, 9 28, 9 25 Z" fill="#a8a29e" stroke="#57534e" stroke-width="2.2"/>
          <ellipse cx="20" cy="18" rx="4" ry="2" fill="#d6d3d1"/>
        </svg>`;
      case 'pepper':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <path d="M16 14 C10 18, 10 32, 18 35 C23 37, 29 36, 34 32 C39 27, 38 17, 31 14 C27 12, 21 12, 16 14 Z" fill="none" stroke="#15803d" stroke-width="6" stroke-linecap="round"/>
          <path d="M16 14 C10 18, 10 32, 18 35 C23 37, 29 36, 34 32 C39 27, 38 17, 31 14" fill="none" stroke="#4ade80" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`;
      case 'olive':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <circle cx="24" cy="24" r="15" fill="#1e293b" stroke="#0f172a" stroke-width="2.5"/>
          <circle cx="24" cy="24" r="6" fill="#fef3c7" stroke="#334155" stroke-width="1.5"/>
          <path d="M14 17 A12 12 0 0 1 25 12" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round"/>
        </svg>`;
      case 'sausage':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <path d="M14 22 C12 16, 20 12, 26 14 C33 15, 37 22, 34 29 C31 35, 22 36, 16 32 C12 29, 12 25, 14 22 Z" fill="#854d0e" stroke="#422006" stroke-width="2.2"/>
          <circle cx="20" cy="20" r="2.2" fill="#ca8a04"/>
          <circle cx="28" cy="23" r="2.5" fill="#fef08a" opacity="0.75"/>
          <circle cx="21" cy="28" r="2" fill="#a16207"/>
        </svg>`;
      case 'onion':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <path d="M13 31 A14 14 0 1 1 35 17" fill="none" stroke="#7e22ce" stroke-width="5" stroke-linecap="round"/>
          <path d="M15 29 A11 11 0 1 1 33 19" fill="none" stroke="#f3e8ff" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`;
      case 'bacon':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <g transform="rotate(-24 24 24)">
            <rect x="6" y="16" width="36" height="16" rx="5" fill="#9a3412" stroke="#431407" stroke-width="2"/>
            <rect x="8" y="20" width="32" height="3.5" rx="1.5" fill="#fed7aa"/>
            <rect x="8" y="26" width="32" height="2.5" rx="1" fill="#fdba74"/>
          </g>
        </svg>`;
      case 'pineapple':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <path d="M24 10 L39 35 Q24 39 9 35 Z" fill="#facc15" stroke="#ca8a04" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M17 27 L31 27 M20 20 L28 20" stroke="#eab308" stroke-width="2" stroke-linecap="round"/>
          <path d="M21 15 L24 12 L27 15" fill="none" stroke="#fef08a" stroke-width="1.8"/>
        </svg>`;
      case 'jalapeno':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <circle cx="24" cy="24" r="15" fill="#15803d" stroke="#14532d" stroke-width="2.2"/>
          <circle cx="24" cy="24" r="10" fill="#bef264"/>
          <circle cx="24" cy="24" r="4" fill="#ecfccb"/>
          <circle cx="19" cy="21" r="1.6" fill="#ca8a04"/>
          <circle cx="29" cy="22" r="1.6" fill="#ca8a04"/>
          <circle cx="24" cy="29" r="1.6" fill="#ca8a04"/>
        </svg>`;
      case 'basil':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <path d="M24 8 C37 15, 37 32, 24 40 C11 32, 11 15, 24 8 Z" fill="#16a34a" stroke="#14532d" stroke-width="2.2"/>
          <path d="M24 12 L24 37 M24 20 L30 16 M24 26 L18 22" fill="none" stroke="#86efac" stroke-width="1.8" stroke-linecap="round"/>
        </svg>`;
      case 'garlic':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <path d="M24 10 C31 15, 36 25, 32 33 C28 38, 19 38, 16 32 C13 25, 18 15, 24 10 Z" fill="#fef3c7" stroke="#d97706" stroke-width="2.2"/>
          <path d="M23 13 C26 19, 27 27, 24 34" fill="none" stroke="#f59e0b" stroke-width="1.5"/>
          <circle cx="21" cy="25" r="2.2" fill="#b45309" opacity="0.45"/>
        </svg>`;
      case 'prosciutto':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <path d="M10 26 C13 15, 24 13, 30 19 C35 23, 39 17, 39 25 C39 33, 29 36, 21 32 C15 29, 9 33, 10 26 Z" fill="#f43f5e" stroke="#be123c" stroke-width="2"/>
          <path d="M14 24 C20 20, 27 25, 35 23" fill="none" stroke="#ffe4e6" stroke-width="2.4" stroke-linecap="round"/>
        </svg>`;
      case 'doughRoller':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <rect x="11" y="18" width="26" height="12" rx="4" fill="#d4a373" stroke="#78350f" stroke-width="2.2"/>
          <rect x="4" y="21" width="7" height="6" rx="2" fill="#92400e"/>
          <rect x="37" y="21" width="7" height="6" rx="2" fill="#92400e"/>
          <line x1="15" y1="21" x2="33" y2="21" stroke="#fef3c7" stroke-width="1.5"/>
        </svg>`;
      case 'turboOven':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <path d="M10 38 L10 24 A14 14 0 0 1 38 24 L38 38 Z" fill="#9a3412" stroke="#431407" stroke-width="2.2"/>
          <path d="M16 38 L16 26 A8 8 0 0 1 32 26 L32 38 Z" fill="#1c0a04"/>
          <path d="M24 22 C28 27, 29 33, 24 36 C19 33, 20 27, 24 22 Z" fill="#f97316"/>
          <path d="M24 27 C26 30, 26 33, 24 35 C22 33, 22 30, 24 27 Z" fill="#fde047"/>
        </svg>`;
      case 'espressoTipJar':
        return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
          <rect x="14" y="16" width="20" height="24" rx="5" fill="#bae6fd" stroke="#0284c7" stroke-width="2.2"/>
          <rect x="16" y="11" width="16" height="5" rx="2" fill="#f59e0b" stroke="#b45309" stroke-width="1.8"/>
          <circle cx="24" cy="28" r="6" fill="#facc15" stroke="#ca8a04" stroke-width="1.5"/>
        </svg>`;
      default:
        return `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="14" fill="#f59e0b"/></svg>`;
    }
  }

  function getUiIconSVG(name) {
    switch (name) {
      case 'cash':
        return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#22c55e" stroke="#15803d" stroke-width="2"/><path d="M12 6v12M15 9.5c0-1.4-1.3-2.5-3-2.5s-3 1.1-3 2.5 1.3 2 3 2.5 3 1.1 3 2.5-1.3 2.5-3 2.5-3-1.1-3-2.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
      case 'star':
        return `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z" fill="#f59e0b" stroke="#b45309" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
      case 'starEmpty':
        return `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
      case 'day':
        return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#f59e0b"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" stroke="#d97706" stroke-width="2" stroke-linecap="round"/></svg>`;
      case 'shop':
        return `<svg viewBox="0 0 24 24"><path d="M3 9l2-5h14l2 5M4 9v10a1 1 0 001 1h14a1 1 0 001-1V9M9 20v-6h6v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      case 'soundOn':
        return `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      case 'soundOff':
        return `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      case 'settings':
        return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
      case 'lock':
        return `<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" fill="#475569"/><path d="M8 11V7a4 4 0 018 0v4" fill="none" stroke="#475569" stroke-width="2.4" stroke-linecap="round"/></svg>`;
      case 'trash':
        return `<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" fill="none" stroke="#991b1b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      case 'bell':
        return `<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      case 'pizzaSlice':
        return `<svg viewBox="0 0 24 24"><path d="M12 2L3 20l18-4L12 2z" fill="#facc15" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="11" cy="13" r="1.5" fill="#dc2626"/><circle cx="14" cy="16" r="1.3" fill="#dc2626"/></svg>`;
      case 'flame':
        return `<svg viewBox="0 0 24 24"><path d="M12 2c3 4 6 7 6 12a6 6 0 01-12 0c0-3 2-6 4-8 0 2 1 3 2 3 0-3 0-5 0-7z" fill="#f97316" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
      case 'cutter':
        return `<svg viewBox="0 0 24 24"><circle cx="15" cy="9" r="5" fill="#e2e8f0" stroke="currentColor" stroke-width="2"/><path d="M11 13L4 20" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
      case 'box':
        return `<svg viewBox="0 0 24 24"><path d="M3 8l9-4 9 4v8l-9 4-9-4V8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 8l9 4 9-4M12 12v8" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
      case 'notepad':
        return `<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 8h6M9 12h6M9 16h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
      default:
        return `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="currentColor"/></svg>`;
    }
  }

  /* ==========================================================================
     2. PROCEDURAL WEB AUDIO API SOUND ENGINE
  ========================================================================== */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastSauceTime = 0;
      this.lastCheeseTime = 0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    playDoorbell() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [659.25, 523.25].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.16);
        gain.gain.setValueAtTime(0.001, now + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.16 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.65);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + i * 0.16 + 0.7);
      });
    }

    playDoughPat() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(58, now + 0.12);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    playSauceSpread() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastSauceTime < 0.09) return;
      this.lastSauceTime = now;

      const bufferSize = Math.floor(this.ctx.sampleRate * 0.09);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520 + Math.random() * 180, now);
      filter.Q.value = 2.4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    }

    playCheeseSprinkle() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (now - this.lastCheeseTime < 0.08) return;
      this.lastCheeseTime = now;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1600 + Math.random() * 900, now);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    playToppingPlop() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.075);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    playOvenWhoosh() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.35);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.35);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    }

    playOvenDing() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [1318.5, 2637].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(idx === 0 ? 0.18 : 0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.9);
      });
    }

    playCutterRoll() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.linearRampToValueAtTime(680, now + 0.18);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    }

    playBoxFold() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [0, 0.14].forEach((offset, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(i === 0 ? 190 : 120, now + offset);
        osc.frequency.exponentialRampToValueAtTime(55, now + offset + 0.11);
        gain.gain.setValueAtTime(0.22, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.13);
      });
    }

    playCashRegister() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [987.77, 1318.51].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.1);
        gain.gain.setValueAtTime(0.2, now + i * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.1 + 0.55);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.1);
        osc.stop(now + i * 0.1 + 0.6);
      });
    }

    playClick() {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    }
  }

  const sfx = new SoundEngine();

  /* ==========================================================================
     3. CATALOG DATA: SAUCES, CHEESES, TOPPINGS & KITCHEN UPGRADES
  ========================================================================== */
  const CATALOG = {
    sauces: [
      { id: 'marinara', name: 'Marinara Sauce', short: 'Marinara', price: 0, color: '#c8281e', desc: 'San Marzano crushed tomato & oregano' },
      { id: 'pesto', name: 'Basil Pesto Sauce', short: 'Basil Pesto', price: 95, color: '#2e7d32', desc: 'Sweet Genovese basil, pine nuts & olive oil' }
    ],
    cheeses: [
      { id: 'mozzarella', name: 'Mozzarella Cheese', short: 'Mozzarella', price: 0, color: '#fff8dc', desc: 'Classic stretchy whole-milk fior di latte' }
    ],
    toppings: [
      { id: 'pepperoni', name: 'Pepperoni', price: 0, baseValue: 2.5, desc: 'Crispy cupped spicy Italian salami' },
      { id: 'mushroom', name: 'Cremini Mushrooms', price: 0, baseValue: 2.5, desc: 'Earthy sliced cremini mushrooms' },
      { id: 'pepper', name: 'Green Bell Peppers', price: 0, baseValue: 2.5, desc: 'Crunchy sweet green bell pepper rings' },
      { id: 'olive', name: 'Black Olives', price: 0, baseValue: 2.5, desc: 'Briny Mediterranean sliced black olives' },
      { id: 'sausage', name: 'Italian Sausage', price: 35, baseValue: 3.0, desc: 'Savory fennel-spiced crumbled sausage' },
      { id: 'onion', name: 'Red Onions', price: 40, baseValue: 3.0, desc: 'Zesty thinly sliced purple-red onions' },
      { id: 'bacon', name: 'Smoked Bacon', price: 50, baseValue: 3.5, desc: 'Applewood-smoked crispy bacon strips' },
      { id: 'pineapple', name: 'Sweet Pineapple', price: 55, baseValue: 3.5, desc: 'Juicy caramelized golden pineapple wedges' },
      { id: 'jalapeno', name: 'Spicy Jalapenos', price: 65, baseValue: 3.75, desc: 'Fiery pickled green jalapeno rings' },
      { id: 'basil', name: 'Fresh Basil', price: 75, baseValue: 4.0, desc: 'Fragrant whole sweet Genovese basil leaves' },
      { id: 'garlic', name: 'Roasted Garlic', price: 85, baseValue: 4.25, desc: 'Golden sweet roasted garlic cloves' },
      { id: 'prosciutto', name: 'Parma Prosciutto', price: 120, baseValue: 5.0, desc: 'Delicate dry-cured Italian Parma ham' }
    ],
    upgrades: [
      { id: 'doughRoller', name: 'Master Dough Roller', price: 80, desc: 'Dough stretches in 1 click & increases base pizza value +$2.50' },
      { id: 'turboOven', name: 'Turbo Brick Oven', price: 90, desc: '35% faster bake speed & wider Golden Crisp sweet spot' },
      { id: 'espressoTipJar', name: 'Espresso & Tip Jar', price: 110, desc: 'Slower customer patience drain & +35% cash tips' }
    ]
  };

  /* ==========================================================================
     4. GAME STATE & LOCALSTORAGE PERSISTENCE
  ========================================================================== */
  const STORAGE_KEY = 'taco.bellanapoli.v1';      // 'taco' keys sync through Grapevine
  try { const old = localStorage.getItem('bella_napoli_fp_save_v1'); if (old && !localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, old); } catch (e) {}

  const defaultSave = {
    cash: 50.00,
    day: 1,
    dayCustomersServed: 0,
    dayCashEarned: 0,
    ratingSum: 25.0,
    ratingCount: 5,
    servedCount: 0,
    orderCounter: 101,
    unlockedSauces: ['marinara'],
    unlockedCheeses: ['mozzarella'],
    unlockedToppings: ['pepperoni', 'mushroom', 'pepper', 'olive'],
    upgrades: {
      doughRoller: false,
      turboOven: false,
      espressoTipJar: false
    }
  };

  let save = loadSave();

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultSave);
      const parsed = JSON.parse(raw);
