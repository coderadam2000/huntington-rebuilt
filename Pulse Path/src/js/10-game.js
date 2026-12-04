/**
 * PULSE // PATH — Complete Self-Contained HTML5 Canvas & Web Audio Rhythm Engine
 * Features:
 * - Wide Zig-Zag Sections (rare high-amplitude vertical sweeps with laser pathlines)
 * - Empty-Click Micro-Damage (-2.5 HP when clicking/tapping empty space, with slider release grace)
 * - Flashlight Centered on Dual Mode (midpoint spotlight + expanded radius during split streams)
 * - Compact Mode (CMP) Modifier (0.64x dot spacing, 0.68x vertical swing, 0.86x node radius)
 * - Expanded 70 - 300 BPM Range in Menu & Pause Menu
 * - Low-End Device Optimized Text Rendering (single-pass integer fillText + dark pill backdrops)
 */

// =========================================================================
// 1. CURATED NEON PRESETS, GAME MODES, 4 SYNTH TRACKS & ALL 12 NAMED MODS
// =========================================================================

const THEME_PRESETS = {
  cyber: {
    name: 'Cyber Cyan',
    primary: '#00f5ff',
    secondary: '#ff2a85',
    slider: '#c084fc',
    accent: '#ffe600',
    hazard: '#ff2a5f',
    grid: '#1e293b'
  },
  synthwave: {
    name: 'Synthwave Sunset',
    primary: '#ff70a6',
    secondary: '#ff9e00',
    slider: '#a855f7',
    accent: '#fde047',
    hazard: '#f43f5e',
    grid: '#2b162c'
  },
  emerald: {
    name: 'Emerald Matrix',
    primary: '#00ff9d',
    secondary: '#00b4d8',
    slider: '#38bdf8',
    accent: '#fde047',
    hazard: '#f43f5e',
    grid: '#0f362c'
  },
  solar: {
    name: 'Solar Gold',
    primary: '#facc15',
    secondary: '#fb5607',
    slider: '#f472b6',
    accent: '#38bdf8',
    hazard: '#ff0055',
    grid: '#2b2112'
  },
  ultraviolet: {
    name: 'Ultraviolet',
    primary: '#a78bfa',
    secondary: '#f43f5e',
    slider: '#22d3ee',
    accent: '#fde047',
    hazard: '#fb7185',
    grid: '#201936'
  }
};

const GAME_MODES = {
  standard: {
    id: 'standard',
    name: 'Standard',
    badge: 'DEFAULT',
    desc: 'Classic flow with custom timer (default 03:00) and balanced integrity.'
  },
  survival: {
    id: 'survival',
    name: 'Survival',
    badge: 'DRAIN',
    desc: 'Continuous integrity drain—keep chaining hits and hoppers to survive.'
  },
  zen: {
    id: 'zen',
    name: 'Zen / Endless',
    badge: 'NO-FAIL',
    desc: 'Zero HP loss or empty-tap damage—practice patterns & 300 BPM freely.'
  },
  maniaRush: {
    id: 'maniaRush',
    name: 'Mania Rush',
    badge: '1.15X SPD',
    desc: 'High-adrenaline 1.15x tempo rush with bonus points on every timed hit.'
  }
};

const SYNTH_TRACKS = {
  neonDrift: {
    id: 'neonDrift',
    name: 'Neon Drift',
    bpm: 128,
    roots: [45, 41, 48, 43],
    scale: [0, 3, 5, 7, 10, 12, 15, 17],
    wave: 'triangle'
  },
  cyberCore: {
    id: 'cyberCore',
    name: 'Cyber Core',
    bpm: 150,
    roots: [42, 38, 45, 40],
    scale: [0, 2, 3, 5, 7, 8, 10, 12],
    wave: 'sawtooth'
  },
  hyperdrive: {
    id: 'hyperdrive',
    name: 'Hyperdrive',
    bpm: 176,
    roots: [40, 43, 45, 47],
    scale: [0, 3, 5, 7, 10, 12, 15, 19],
    wave: 'square'
  },
  zenPulse: {
    id: 'zenPulse',
    name: 'Zen Pulse',
    bpm: 105,
    roots: [38, 34, 41, 36],
    scale: [0, 3, 5, 7, 10, 12, 14, 15],
    wave: 'sine'
  }
};

// All 12 Properly Named Stackable Mods (including Super Dual SDU & Compact Mode CMP)
const GAME_MODS = {
  SDU: {
    id: 'SDU',
    code: 'SDU',
    name: 'Super Dual',
    icon: '♊',
    mult: 1.14,
    badgeText: 'DUAL++ • 1.14x',
    desc: '2x frequent 18–26 beat Dual Streams with independent syncopated lanes, dual counter-sliders & dual hopper jumps.'
  },
  CMP: {
    id: 'CMP',
    code: 'CMP',
    name: 'Compact Mode',
    icon: '🗜️',
    mult: 1.06,
    badgeText: 'TIGHT • 1.06x',
    desc: 'Tighter horizontal dot spacing (0.64x), compressed vertical swings (0.68x), and sleeker 0.86x nodes for dense streams.'
  },
  DT: {
    id: 'DT',
    code: 'DT',
    name: 'Double Time',
    icon: '⚡',
    mult: 1.18,
    badgeText: '1.25x SPD • 1.18x',
    desc: '1.25x base speed & musical pitch for intense high-BPM flow.'
  },
  HT: {
    id: 'HT',
    code: 'HT',
    name: 'Half Time',
    icon: '🐢',
    mult: 0.85,
    badgeText: '0.78x SPD • 0.85x',
    desc: '0.78x base speed for relaxed rhythmic reading and precision.'
  },
  HR: {
    id: 'HR',
    code: 'HR',
    name: 'Hard Rock',
    icon: '🎯',
    mult: 1.15,
    badgeText: 'STRICT • 1.15x',
    desc: 'Smaller circles, stricter timing windows & higher damage for +15% score.'
  },
  EZ: {
    id: 'EZ',
    code: 'EZ',
    name: 'Easy',
    icon: '🌿',
    mult: 0.85,
    badgeText: 'WIDE • 0.85x',
    desc: 'Larger circles, gentler penalties & wider timing windows.'
  },
  HD: {
    id: 'HD',
    code: 'HD',
    name: 'Hidden',
    icon: '👁️',
    mult: 1.12,
    badgeText: 'FADE • 1.12x',
    desc: 'Approach rings removed & nodes fade out right before the beat.'
  },
  FL: {
    id: 'FL',
    code: 'FL',
    name: 'Flashlight',
    icon: '🔦',
    mult: 1.16,
    badgeText: 'SPOT • 1.16x',
    desc: 'Darkened field with a spotlight around your dot (auto-centers between lanes in Dual Mode!).'
  },
  MR: {
    id: 'MR',
    code: 'MR',
    name: 'Mirror Flip',
    icon: '🪞',
    mult: 1.06,
    badgeText: 'INVERT • 1.06x',
    desc: 'Vertically inverts the entire path, sliders, wide zig-zags, and hopper arcs.'
  },
  NF: {
    id: 'NF',
    code: 'NF',
    name: 'No Fail',
    icon: '🛡️',
    mult: 0.50,
    badgeText: 'SAFE • 0.50x',
    desc: 'Prevents HP death and empty-click damage so you can finish any 300 BPM run.'
  },
  SD: {
    id: 'SD',
    code: 'SD',
    name: 'Sudden Death',
    icon: '💀',
    mult: 1.20,
    badgeText: '1-MISS • 1.20x',
    desc: 'Any miss or Spike Ball hazard hit ends the run immediately.'
  },
  AT: {
    id: 'AT',
    code: 'AT',
    name: 'Auto-Pilot',
    icon: '🤖',
    mult: 0.00,
    badgeText: 'AI • 0.00x',
    desc: 'AI plays every node and spinner automatically with 100% precision.'
  }
};

// taco.* keys sync with the player's account (gv/core.js GAME_KEYS); the old stand-alone key is read once and moved over
const STORAGE_KEY = 'taco.pulsepath.v1';
const OLD_STORAGE_KEY = 'pulse_path_v9_settings';

const defaultSettings = {
  theme: 'cyber',
  primaryColor: '#00f5ff',
  secondaryColor: '#ff2a85',
  sliderColor: '#c084fc',
  accentColor: '#ffe600',
  hazardColor: '#ff2a5f',
  boostColor: '#ff9e00',
  slowColor: '#38bdf8',
  gridColor: '#1e293b',
  mode: 'standard',
  track: 'neonDrift',
  customBpm: 128,
  timerSeconds: 180, // 0 = Endless ∞
  activeMods: [],
  keybinds: {
    primary: 'KeyZ',
    secondary: 'KeyX',
    pause: 'Escape',
    restart: 'KeyR'
  },
  masterVolume: 0.80,
  trailLength: 26,
  audioOffsetMs: 0,
  screenShake: true,
  highScores: {
    standard: 0,
    survival: 0,
    zen: 0,
    maniaRush: 0
  },
  // best score of a 3:00 run per mode (the launcher's leaderboards: a fair length for everyone)
  rankedBest: {}
};

// Sandboxed Storage Wrapper for Iframe / JS Bin Compatibility
const safeStorage = {
  get(key) {
    try {
      return typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  },
  set(key, val) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, val);
      }
    } catch (e) {
      // Ignore sandboxed storage restriction
    }
  }
};

let settings = loadSettings();

function loadSettings() {
  try {
    const raw = safeStorage.get(STORAGE_KEY) || safeStorage.get(OLD_STORAGE_KEY);
    if (!raw) return structuredClone(defaultSettings);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return structuredClone(defaultSettings);
    const out = {
      ...structuredClone(defaultSettings),
      ...parsed,
      keybinds: {
        ...defaultSettings.keybinds,
        ...(parsed.keybinds && !Array.isArray(parsed.keybinds) ? parsed.keybinds : {})
      },
      highScores: {
        ...defaultSettings.highScores,
        ...(parsed.highScores || {})
      }
    };
    // a hand-edited or older save must not break the menu or the run
    if (!GAME_MODES[out.mode]) out.mode = 'standard';
    if (!SYNTH_TRACKS[out.track]) out.track = 'neonDrift';
    out.activeMods = Array.isArray(out.activeMods) ? out.activeMods.filter(id => GAME_MODS[id]) : [];
    out.customBpm = Math.max(70, Math.min(300, Math.round(Number(out.customBpm) || 128)));
    out.timerSeconds = Math.max(0, Math.min(1800, Math.round(Number(out.timerSeconds) || 0)));
    out.masterVolume = Math.max(0, Math.min(1, Number(out.masterVolume)));
    if (!Number.isFinite(out.masterVolume)) out.masterVolume = defaultSettings.masterVolume;
    out.trailLength = Math.max(10, Math.min(48, Number(out.trailLength) || 26));
    out.audioOffsetMs = Math.max(-150, Math.min(150, Number(out.audioOffsetMs) || 0));
    for (const k of Object.keys(out.highScores)) out.highScores[k] = Number(out.highScores[k]) || 0;
    const rb = parsed.rankedBest && typeof parsed.rankedBest === 'object' && !Array.isArray(parsed.rankedBest) ? parsed.rankedBest : {};
    out.rankedBest = {};
    for (const k of ['standard', 'survival', 'maniaRush']) if (Number(rb[k]) > 0) out.rankedBest[k] = Number(rb[k]);
    return out;
  } catch (e) {
    return structuredClone(defaultSettings);
  }
}

function saveSettings() {
  safeStorage.set(STORAGE_KEY, JSON.stringify(settings));
}

/**
 * Low-End Device Friendly Crisp Canvas Text Renderer:
 * Uses single-pass integer-aligned fillText with optional dark pill backdrop
 * (avoiding expensive strokeText path outlining on low-end GPUs/CPUs).
 */
function drawCrispText(targetCtx, text, x, y, font, fillStyle, align = 'center', baseline = 'middle', pillBg = null) {
  if (!text) return;
  targetCtx.font = font;
  targetCtx.textAlign = align;
  targetCtx.textBaseline = baseline;
  const rx = Math.round(x);
  const ry = Math.round(y);

  if (pillBg) {
    const metrics = targetCtx.measureText(text);
    const textW = Math.ceil(metrics.width);
    const padX = 7;
    const padY = 4;
    const boxW = textW + padX * 2;
    const boxH = 16 + padY;
    let boxX = rx - boxW * 0.5;
    if (align === 'left') boxX = rx - padX;
    else if (align === 'right') boxX = rx - textW - padX;

    let boxY = ry - boxH * 0.5;
    if (baseline === 'top') boxY = ry - 2;
    else if (baseline === 'bottom') boxY = ry - boxH + 2;

    targetCtx.fillStyle = pillBg;
    targetCtx.fillRect(Math.round(boxX), Math.round(boxY), Math.round(boxW), Math.round(boxH));
  }

  targetCtx.fillStyle = fillStyle;
  targetCtx.fillText(text, rx, ry);
}

function applyThemeCSS() {
  document.documentElement.style.setProperty('--primary', settings.primaryColor);
  document.documentElement.style.setProperty('--secondary', settings.secondaryColor);
  document.documentElement.style.setProperty('--slider', settings.sliderColor);
  document.documentElement.style.setProperty('--accent', settings.accentColor);
  document.documentElement.style.setProperty('--hazard', settings.hazardColor);
  document.documentElement.style.setProperty('--boost', settings.boostColor);
  document.documentElement.style.setProperty('--slow', settings.slowColor);
  document.documentElement.style.setProperty('--grid-color', settings.gridColor);
}

// =========================================================================
// 2. CACHED DOM ELEMENTS & DIRTY-FLAGGING
// =========================================================================

const DOM = {
  gameHud: document.getElementById('gameHud'),
  gameBottomHud: document.getElementById('gameBottomHud'),
  mainMenu: document.getElementById('mainMenu'),
  customizeModal: document.getElementById('customizeModal'),
  pauseModal: document.getElementById('pauseModal'),
  resultsModal: document.getElementById('resultsModal'),

  hudScore: document.getElementById('hudScore'),
  hudMultiplier: document.getElementById('hudMultiplier'),
  hudTimerRing: document.getElementById('hudTimerRing'),
  hudTimerText: document.getElementById('hudTimerText'),
  hudDualBadge: document.getElementById('hudDualBadge'),
  hudBurstBadge: document.getElementById('hudBurstBadge'),
  hudTempoShiftBadge: document.getElementById('hudTempoShiftBadge'),
  hudTempoBarWrap: document.getElementById('hudTempoBarWrap'),
  hudTempoBarFill: document.getElementById('hudTempoBarFill'),
  hudModeLabel: document.getElementById('hudModeLabel'),
  hudBpmDisplay: document.getElementById('hudBpmDisplay'),
  hudHealthBar: document.getElementById('hudHealthBar'),
  hudAccuracy: document.getElementById('hudAccuracy'),
  hudActiveMods: document.getElementById('hudActiveMods'),
  hudComboCard: document.getElementById('hudComboCard'),
  hudComboTier: document.getElementById('hudComboTier'),
  hudCombo: document.getElementById('hudCombo'),
  hudActionBanner: document.getElementById('hudActionBanner'),
  hudHitErrorLabel: document.getElementById('hudHitErrorLabel'),
  offsetTicksLayer: document.getElementById('offsetTicksLayer'),
  hudKeysSummary: document.getElementById('hudKeysSummary')
};

const hudCache = {
  score: '',
  mult: '',
  acc: '',
  combo: '',
  tier: '',
  health: '',
  timer: '',
  bpm: '',
  mode: '',
  dualText: '',
  burstText: '',
  tempoText: '',
  actionText: ''
};

// =========================================================================
// 3. PROCEDURAL WEB AUDIO ENGINE (16TH-NOTE SEQUENCER & TEMPO SWEEPS)
// =========================================================================

class ProceduralAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicFilter = null;
    this.compressor = null;
    this.noiseBuffer = null;

    this.sliderOsc = null;
    this.sliderSubOsc = null;
    this.sliderFilter = null;
    this.sliderGain = null;

    this.isPlaying = false;
    this.songStartTime = 0;
    this.nextStepIndex = 0;
    this.baseBpm = 128;
    this.liveBpm = 128;
    this.pitchFactor = 1.0;
    this.trackConfig = SYNTH_TRACKS.neonDrift;
    this.comboEnergy = 0;
    this.beatPulse = 0;
    this._clockOffset = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = settings.masterVolume;

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 18000;
      this.musicFilter.Q.value = 1.4;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.56;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.90;

      this.musicGain.connect(this.musicFilter);
      this.musicFilter.connect(this.compressor);
      this.sfxGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < sr; i++) data[i] = Math.random() * 2 - 1;

      this.sliderOsc = this.ctx.createOscillator();
      this.sliderSubOsc = this.ctx.createOscillator();
      this.sliderFilter = this.ctx.createBiquadFilter();
      this.sliderGain = this.ctx.createGain();

      this.sliderOsc.type = 'triangle';
      this.sliderSubOsc.type = 'sine';
      this.sliderFilter.type = 'lowpass';
      this.sliderFilter.frequency.value = 950;
      this.sliderGain.gain.value = 0.0001;

      this.sliderOsc.connect(this.sliderFilter);
      this.sliderSubOsc.connect(this.sliderFilter);
      this.sliderFilter.connect(this.sliderGain);
      this.sliderGain.connect(this.sfxGain);

      this.sliderOsc.start();
      this.sliderSubOsc.start();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMasterVolume(val) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
    }
  }

  setDynamicTempoState(liveBpm, tempoMult) {
    this.liveBpm = liveBpm;
    if (!this.ctx || !this.musicFilter) return;
    const now = this.ctx.currentTime;
    if (tempoMult < 0.95) {
      this.musicFilter.frequency.setTargetAtTime(920, now, 0.08);
      this.musicFilter.Q.setTargetAtTime(3.2, now, 0.08);
    } else if (tempoMult > 1.05) {
      this.musicFilter.frequency.setTargetAtTime(20000, now, 0.06);
      this.musicFilter.Q.setTargetAtTime(1.8, now, 0.06);
    } else {
      this.musicFilter.frequency.setTargetAtTime(18000, now, 0.08);
      this.musicFilter.Q.setTargetAtTime(1.2, now, 0.08);
    }
  }

  updateSliderHum(active, progress01 = 0, dualHarmonic = false) {
    if (!this.ctx || !this.sliderGain) return;
    const now = this.ctx.currentTime;
    if (active && this.isPlaying) {
      const tempoRatio = this.liveBpm / Math.max(70, this.baseBpm);
      const baseFreq = (230 + progress01 * 290) * this.pitchFactor * tempoRatio;
      this.sliderOsc.frequency.setTargetAtTime(baseFreq, now, 0.02);
      this.sliderSubOsc.frequency.setTargetAtTime(baseFreq * (dualHarmonic ? 2.0 : 1.5), now, 0.02);
      this.sliderFilter.frequency.setTargetAtTime(800 + progress01 * 1500, now, 0.03);
      this.sliderGain.gain.setTargetAtTime(dualHarmonic ? 0.22 : 0.18, now, 0.025);
    } else {
      this.sliderGain.gain.setTargetAtTime(0.0001, now, 0.03);
    }
  }

  startMusic(effectiveBpm, pitchFactor = 1.0, trackId = 'neonDrift') {
    this.ensureContext();
    this.baseBpm = effectiveBpm;
    this.liveBpm = effectiveBpm;
    this.pitchFactor = pitchFactor;
    this.trackConfig = SYNTH_TRACKS[trackId] || SYNTH_TRACKS.neonDrift;
    this.isPlaying = true;
    this.songStartTime = this.ctx ? this.ctx.currentTime + 0.08 : performance.now() / 1000;
    this.nextStepIndex = 0;
    this._clockOffset = null;
    if (this.musicFilter && this.ctx) {
      this.musicFilter.frequency.setValueAtTime(18000, this.ctx.currentTime);
    }
    return this.songStartTime;
  }

  stopMusic() {
    this.isPlaying = false;
    this.updateSliderHum(false, 0);
  }

  // Continue the music from song time songTime: the next 16th step on the song's grid (after a pause, the beat lines
  // up with the nodes again instead of starting the bar over).
  resumeAt(songTime) {
    const step = 60 / Math.max(1, this.baseBpm) / 4;
    this.nextStepIndex = Math.max(0, Math.ceil(songTime / step - 1e-6));
    this._clockOffset = null;
  }

  // The music follows the game's song clock (the nodes' clock), not a clock of its own: step k plays when song time
  // reaches k sixteenths. Each frame maps song time to the audio clock (smoothed, so frame jitter does not wobble the
  // beat), so tempo pads, slow frames and pauses never leave the beat off the nodes.
  updateScheduler(songTime, tempoMult, frameNowSec) {
    if (!this.ctx || !this.isPlaying || this.ctx.state !== 'running') return;
    const offset = this.ctx.currentTime - frameNowSec;
    if (this._clockOffset == null || Math.abs(offset - this._clockOffset) > 0.06) this._clockOffset = offset;
    else this._clockOffset += (offset - this._clockOffset) * 0.05;
    const ctxNow = frameNowSec + this._clockOffset;
    const latency = Math.min(0.1, (this.ctx.outputLatency || this.ctx.baseLatency || 0));
    const mult = Math.max(0.2, tempoMult || 1);
    const step = 60 / Math.max(1, this.baseBpm) / 4;
    const lookahead = 0.12;
    for (let guard = 0; guard < 64; guard++) {
      const at = ctxNow + (this.nextStepIndex * step - songTime) / mult - latency;
      if (at > this.ctx.currentTime + lookahead) break;
      if (at >= this.ctx.currentTime - 0.03) this.scheduleStep(this.nextStepIndex, Math.max(this.ctx.currentTime, at), step / mult);
      this.nextStepIndex++;
    }
  }

  scheduleStep(step, time, stepDur) {
    const s16 = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const tempoRatio = Math.pow(this.liveBpm / Math.max(70, this.baseBpm), 0.45);
    const p = this.pitchFactor * tempoRatio;
    const tr = this.trackConfig;
    const root = tr.roots[bar];

    if (s16 % 4 === 0 || (bar === 3 && s16 === 14)) {
      this.playKick(time, s16 % 4 === 0 ? 0.95 : 0.65, 142);
    }

    if (s16 === 4 || s16 === 12) {
      this.playSnare(time, 0.72);
    } else if (s16 === 15 && bar % 2 === 1) {
      this.playSnare(time, 0.34);
    }

    if (s16 % 4 === 2) {
      this.playHat(time, 0.11, 0.24);
    } else if (s16 % 2 === 1) {
      this.playHat(time, 0.04, 0.12);
    }

    const syncopationPattern = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1];
    if (syncopationPattern[s16]) {
      const octaveUp = (s16 % 4 === 2 || s16 % 4 === 3) ? 12 : 0;
      const passing = (s16 === 15) ? 3 : 0;
      const bassNote = (root - 12) + octaveUp + passing;
      this.playBass(time, this.midiToFreq(bassNote) * p, stepDur * 0.85, 0.27);
    }

    if (s16 % 2 === 0 || s16 === 7 || s16 === 11 || this.comboEnergy > 0.30) {
      const deg = tr.scale[(step * 3 + bar * 2) % tr.scale.length];
      const oct = (s16 === 7 || s16 === 15) ? 24 : 12;
      this.playArp(time, this.midiToFreq(root + oct + deg) * p, stepDur * 1.2, 0.12 + this.comboEnergy * 0.07, tr.wave);
    }
  }

  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  playKick(time, gainVal = 0.95, startFreq = 142) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.16);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(gainVal * 0.8, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.26);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.28);

    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
    setTimeout(() => {
      this.beatPulse = Math.min(1.0, this.beatPulse + 0.72);
    }, delayMs);
  }

  playSnare(time, gainVal = 0.68) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1000;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(gainVal * 0.4, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + 0.18);
  }

  playHat(time, dur = 0.045, gainVal = 0.2) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal * 0.3, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  }

  playBass(time, freq, dur, gainVal = 0.27) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340 + this.comboEnergy * 460, time);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(gainVal, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  playArp(time, freq, dur, gainVal = 0.13, waveType = 'triangle') {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = waveType;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(gainVal * (waveType === 'square' ? 0.55 : 1.0), time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  playHitSFX(kind = 'tap', step = 0) {
    this.ensureContext();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (kind === 'boost') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(1480, now + 0.22);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    } else if (kind === 'slow') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1120, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.26);
      gain.gain.setValueAtTime(0.34, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else if (kind === 'hopper') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.16);
      gain.gain.setValueAtTime(0.34, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    } else if (kind === 'hopper_land') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(1560, now + 0.11);
      gain.gain.setValueAtTime(0.30, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    } else if (kind === 'spinner') {
      const f = 540 + Math.min(step, 16) * 52;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.24, now + 0.07);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    } else if (kind === 'heavy') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.22);
      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    } else if (kind === 'split' || kind === 'merge') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(kind === 'split' ? 440 : 660, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'split' ? 660 : 440, now + 0.18);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    } else if (kind === 'dodge') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(680, now);
      osc.frequency.setValueAtTime(920, now + 0.04);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (kind === 'empty_tap') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.09);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    } else {
      const boost = kind === 'double2' ? 1.25 : 1.0;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920 * boost, now);
      osc.frequency.exponentialRampToValueAtTime(1380 * boost, now + 0.06);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    }

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.30);
  }

  playHazardOrMissSFX(isHazard = false) {
    this.ensureContext();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isHazard ? 185 : 135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (isHazard ? 0.28 : 0.16));
    gain.gain.setValueAtTime(isHazard ? 0.36 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHazard ? 0.3 : 0.18));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }
}

const audio = new ProceduralAudioEngine();

// =========================================================================
// 4. PRE-RENDERED GLOW SPRITES & OFFSCREEN CLASSIC GRID BACKGROUND
// =========================================================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

const bgCacheCanvas = document.createElement('canvas');
const bgCacheCtx = bgCacheCanvas.getContext('2d', { alpha: false });

const glowCache = new Map();

function createGlowSprite(color) {
  if (glowCache.has(color)) return glowCache.get(color);
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size * 0.5;
  const grad = gctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  glowCache.set(color, c);
  return c;
}

let viewportWidth = window.innerWidth;
let viewportHeight = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

function rebuildOffscreenGrid() {
  bgCacheCanvas.width = Math.floor(viewportWidth * dpr);
  bgCacheCanvas.height = Math.floor(viewportHeight * dpr);

  bgCacheCtx.save();
  bgCacheCtx.scale(dpr, dpr);

  bgCacheCtx.fillStyle = '#060811';
  bgCacheCtx.fillRect(0, 0, viewportWidth, viewportHeight);

  // Minor Classic Geometric Grid (40px)
  bgCacheCtx.strokeStyle = settings.gridColor;
  bgCacheCtx.globalAlpha = 0.36;
  bgCacheCtx.lineWidth = 1;
  bgCacheCtx.beginPath();
  for (let x = 0; x <= viewportWidth; x += 40) {
    bgCacheCtx.moveTo(x + 0.5, 0);
    bgCacheCtx.lineTo(x + 0.5, viewportHeight);
  }
  for (let y = 0; y <= viewportHeight; y += 40) {
    bgCacheCtx.moveTo(0, y + 0.5);
    bgCacheCtx.lineTo(viewportWidth, y + 0.5);
  }
  bgCacheCtx.stroke();

  // Major Classic Geometric Grid (160px)
  bgCacheCtx.globalAlpha = 0.72;
  bgCacheCtx.lineWidth = 1.5;
  bgCacheCtx.beginPath();
  for (let x = 0; x <= viewportWidth; x += 160) {
    bgCacheCtx.moveTo(x + 0.5, 0);
    bgCacheCtx.lineTo(x + 0.5, viewportHeight);
  }
  for (let y = 0; y <= viewportHeight; y += 160) {
    bgCacheCtx.moveTo(0, y + 0.5);
    bgCacheCtx.lineTo(viewportWidth, y + 0.5);
  }
  bgCacheCtx.stroke();

  // Subtle Ambient Intersection Node Dots
  bgCacheCtx.fillStyle = settings.primaryColor;
  bgCacheCtx.globalAlpha = 0.28;
  for (let x = 0; x <= viewportWidth; x += 160) {
    for (let y = 0; y <= viewportHeight; y += 160) {
      bgCacheCtx.beginPath();
      bgCacheCtx.arc(x, y, 2.3, 0, Math.PI * 2);
      bgCacheCtx.fill();
    }
  }

  // Subtle Radial Vignette
  bgCacheCtx.globalAlpha = 1;
  const grad = bgCacheCtx.createRadialGradient(
    viewportWidth * 0.5, viewportHeight * 0.5, Math.min(viewportWidth, viewportHeight) * 0.30,
    viewportWidth * 0.5, viewportHeight * 0.5, Math.max(viewportWidth, viewportHeight) * 0.85
  );
  grad.addColorStop(0, 'rgba(6, 8, 17, 0)');
  grad.addColorStop(1, 'rgba(3, 5, 12, 0.72)');
  bgCacheCtx.fillStyle = grad;
  bgCacheCtx.fillRect(0, 0, viewportWidth, viewportHeight);

  bgCacheCtx.restore();
}

function resizeCanvas() {
  viewportWidth = window.innerWidth;
  viewportHeight = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewportWidth * dpr);
  canvas.height = Math.floor(viewportHeight * dpr);
  rebuildOffscreenGrid();
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// =========================================================================
// 5. OBJECT-POOLED VISUAL EFFECTS (PARTICLES, SHOCKWAVES, FLOATING TEXT)
// =========================================================================

const MAX_PARTICLES = 180;
const particlePool = Array.from({ length: MAX_PARTICLES }, () => ({
  active: false, x: 0, y: 0, vx: 0, vy: 0,
  life: 0, maxLife: 0.45, size: 3.5, color: '#00f5ff'
}));

function spawnParticles(x, y, count, color, speedMin = 60, speedMax = 250, sizeMax = 4.5) {
  let spawned = 0;
  for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
    const p = particlePool[i];
    if (!p.active) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.life = 0;
      p.maxLife = 0.30 + Math.random() * 0.26;
      p.size = 2.0 + Math.random() * (sizeMax - 2.0);
      p.color = color;
      spawned++;
    }
  }
}

const MAX_SHOCKWAVES = 32;
const shockwavePool = Array.from({ length: MAX_SHOCKWAVES }, () => ({
  active: false, x: 0, y: 0, radius: 12, maxRadius: 115,
  life: 0, maxLife: 0.4, color: '#00f5ff', lineWidth: 3
}));

function spawnShockwave(x, y, maxRadius, color, lineWidth = 3, maxLife = 0.4) {
  for (let i = 0; i < MAX_SHOCKWAVES; i++) {
    const s = shockwavePool[i];
    if (!s.active) {
      s.active = true;
      s.x = x;
      s.y = y;
      s.radius = 12;
      s.maxRadius = maxRadius;
      s.life = 0;
      s.maxLife = maxLife;
      s.color = color;
      s.lineWidth = lineWidth;
      break;
    }
  }
}

const MAX_FLOATS = 32;
const floatPool = Array.from({ length: MAX_FLOATS }, () => ({
  active: false, x: 0, y: 0, text: '', subtext: '',
  color: '#ffffff', life: 0, maxLife: 0.72
}));

function spawnFloatingCallout(x, y, text, color, subtext = '') {
  for (let i = 0; i < MAX_FLOATS; i++) {
    const f = floatPool[i];
    if (!f.active) {
      f.active = true;
      f.x = x;
      f.y = y - 28;
      f.text = text;
      f.subtext = subtext;
      f.color = color;
      f.life = 0;
      f.maxLife = 0.72;
      break;
    }
  }
}

// =========================================================================
// 6. 100-SAMPLE ARC-LENGTH-PARAMETERIZED CUBIC BEZIER SLIDER LUT & CLEARANCE
// =========================================================================

const SLIDER_SAMPLES = 100;

function buildArcLengthLut(p0x, p0y, startAngle, endAngle, chordLength) {
  const maxBend = 0.52;
  const clampedEndAngle = startAngle + Math.max(-maxBend, Math.min(maxBend, endAngle - startAngle));
  const handleDist = chordLength * 0.34;
  const p1x = p0x + Math.cos(startAngle) * handleDist;
  const p1y = p0y + Math.sin(startAngle) * handleDist;

  const midAngle = (startAngle + clampedEndAngle) * 0.5;
  const p3x = p0x + Math.cos(midAngle) * chordLength;
  const p3y = p0y + Math.sin(midAngle) * chordLength;

  const p2x = p3x - Math.cos(clampedEndAngle) * handleDist;
  const p2y = p3y - Math.sin(clampedEndAngle) * handleDist;

  const pts = new Array(SLIDER_SAMPLES + 1);
  const cumLen = new Float32Array(SLIDER_SAMPLES + 1);
  const normU = new Float32Array(SLIDER_SAMPLES + 1);

  let totalLen = 0;
  for (let i = 0; i <= SLIDER_SAMPLES; i++) {
    const t = i / SLIDER_SAMPLES;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;

    const x = mt2 * mt * p0x + 3 * mt2 * t * p1x + 3 * mt * t2 * p2x + t2 * t * p3x;
    const y = mt2 * mt * p0y + 3 * mt2 * t * p1y + 3 * mt * t2 * p2y + t2 * t * p3y;
    pts[i] = { x, y };

    if (i > 0) {
      totalLen += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y);
    }
    cumLen[i] = totalLen;
  }

  const safeTotal = Math.max(1, totalLen);
  for (let i = 0; i <= SLIDER_SAMPLES; i++) {
    normU[i] = cumLen[i] / safeTotal;
  }

  return { pts, normU, endX: p3x, endY: p3y, endAngle: clampedEndAngle };
}

/**
 * Validates that a proposed Bezier slider maintains strict spatial and temporal
 * clearance from all surrounding nodes (and optional companion slider) so sliders
 * never overlap circles or each other on single or dual paths.
 */
function ensureSliderClearance(bezier, startTime, endTime, minClearancePx = 102, minTimeGapSec = 0.24, lane = 'CENTER', companionBezier = null) {
  const isCompact = !state.isDemo && getActiveModsSet().has('CMP');
  const effectiveClearance = isCompact ? minClearancePx * 0.68 : minClearancePx;

  if (companionBezier) {
    for (let s1 = 0; s1 <= SLIDER_SAMPLES; s1 += 5) {
      const p1 = bezier.pts[s1];
      for (let s2 = 0; s2 <= SLIDER_SAMPLES; s2 += 5) {
        const p2 = companionBezier.pts[s2];
        if (Math.hypot(p1.x - p2.x, p1.y - p2.y) < effectiveClearance) return false;
      }
    }
  }

  const recentNodes = state.nodes.slice(-24);
  for (let i = 0; i < recentNodes.length; i++) {
    const n = recentNodes[i];
    const nStart = n.time;
    const nEnd = n.endTime || n.time;

    if (n.type === 'slider' && n.lane === lane && startTime <= nEnd + minTimeGapSec && endTime >= nStart - minTimeGapSec) {
      return false;
    }

    for (let s = 0; s <= SLIDER_SAMPLES; s += 5) {
      const pt = bezier.pts[s];
      if (Math.hypot(pt.x - n.x, pt.y - n.y) < effectiveClearance) return false;
      if (n.endX !== undefined && Math.hypot(pt.x - n.endX, pt.y - n.endY) < effectiveClearance) return false;
      if (n.sliderData) {
        for (let s2 = 0; s2 <= SLIDER_SAMPLES; s2 += 10) {
          const pt2 = n.sliderData.pts[s2];
          if (Math.hypot(pt.x - pt2.x, pt.y - pt2.y) < effectiveClearance) return false;
        }
      }
    }
  }
  return true;
}

function isPointClearOfNodes(x, y, minClearancePx = 94) {
  const isCompact = !state.isDemo && getActiveModsSet().has('CMP');
  const effectiveClearance = isCompact ? minClearancePx * 0.68 : minClearancePx;
  const recentNodes = state.nodes.slice(-20);
  for (let i = 0; i < recentNodes.length; i++) {
    const n = recentNodes[i];
    if (Math.hypot(x - n.x, y - n.y) < effectiveClearance) return false;
    if (n.endX !== undefined && Math.hypot(x - n.endX, y - n.endY) < effectiveClearance) return false;
    if (n.sliderData) {
      for (let s = 0; s <= SLIDER_SAMPLES; s += 8) {
        const pt = n.sliderData.pts[s];
        if (Math.hypot(x - pt.x, y - pt.y) < effectiveClearance) return false;
      }
    }
  }
  return true;
}

function sampleBezierArcLength(sliderData, s) {
  const clamped = Math.max(0, Math.min(1, s));
  const { pts, normU } = sliderData;

  let lo = 0;
  let hi = SLIDER_SAMPLES;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (normU[mid] <= clamped) lo = mid;
    else hi = mid;
  }

  const span = Math.max(1e-6, normU[hi] - normU[lo]);
  const localT = (clamped - normU[lo]) / span;
  const a = pts[lo];
  const b = pts[hi];

  return {
    x: a.x + (b.x - a.x) * localT,
    y: a.y + (b.y - a.y) * localT
  };
}

// =========================================================================
// 7. GAMEPLAY STATE, TEMPO SHIFT CLOCK, WIDE ZIG-ZAGS & DUAL SECTIONS
// =========================================================================

const state = {
  screen: 'menu',
  isDemo: true,
  songStartTime: 0,
  pauseStartTime: 0,

  currentSongTime: 0,
  remainingSeconds: 180,

  waypoints: [],
  nodes: [],
  nextWaypointIdx: 0,
  nextNodeId: 1,
  beatCounter: 1,
  lastAngle: 0,

  baseBpm: 128,
  liveBpm: 128,

  // Temporary Tempo Shift state (Speed Booster >> / Slow Pad <<)
  tempoShiftType: null, // 'boost' | 'slow' | null
  tempoShiftTargetMult: 1.0,
  tempoShiftCurrentMult: 1.0,
  tempoShiftBeatsLeft: 0,
  tempoShiftTotalBeats: 0,

  // Varied 5-Style Dual & Super Dual Stream Split / Merge state
  inDualSection: false,
  isSuperDualSection: false,
  dualBeatsRemaining: 0,
  dualTotalBeats: 0,
  dualStyle: 0,
  currentSpread: 0,

  // Active Burst / Wide Zig-Zag Group HUD indicator
  activeBurstLabel: '',
  activeBurstEndTime: 0,

  // Traveler Dots
  dotAX: 0, dotAY: 0,
  dotBX: 0, dotBY: 0,
  dotAHistory: [],
  dotBHistory: [],

  // Independent Multi-Lane Active Hold Sliders & Active 540° Spinner
  activeSliders: [],
  sliderSparkTimer: 0,
  activeSpinner: null,
  lastSliderReleaseTime: -10,

  // Map of held inputCode -> claimed nodeId
  heldInputClaims: new Map(),

  // Camera & Feedback
  camX: 0, camY: 0,
  camZoom: 0.78,
  shakeMag: 0,
  hitStopTimer: 0,
  hazardFlashAlpha: 0,

  // Scoring & Counters
  score: 0,
  combo: 0,
  maxCombo: 0,
  health: 100,
  counts: {
    PERFECT: 0,
    GREAT: 0,
    GOOD: 0,
    MISS: 0,
    HOPPERS: 0,
    DODGED: 0
  },
  timingOffsets: []
};

function getActiveModsSet() {
  return new Set(settings.activeMods);
}

function computeScoreMultiplier() {
  const mods = getActiveModsSet();
  if (mods.has('AT')) return 0.0;
  let mult = settings.mode === 'maniaRush' ? 1.15 : 1.0;
  mods.forEach(m => {
    if (GAME_MODS[m]) mult *= GAME_MODS[m].mult;
  });
  return mult;
}

function getComboTierInfo(combo) {
  if (combo >= 100) return { mult: 5.0, label: '5x TRANSCEND', color: '#ffe600' };
  if (combo >= 65)  return { mult: 4.0, label: '4x OVERDRIVE', color: settings.secondaryColor };
  if (combo >= 35)  return { mult: 3.0, label: '3x SURGE', color: settings.sliderColor };
  if (combo >= 15)  return { mult: 2.0, label: '2x FLOW', color: settings.primaryColor };
  return { mult: 1.0, label: '1x READY', color: '#94a3b8' };
}

function getEffectiveBaseBpm() {
  const mods = getActiveModsSet();
  let bpm = Number(settings.customBpm) || 128;
  if (settings.mode === 'maniaRush') bpm *= 1.15;
  if (mods.has('DT')) bpm *= 1.25;
  if (mods.has('HT')) bpm *= 0.78;
  return Math.round(bpm * 10) / 10;
}

function getPitchFactor() {
  const mods = getActiveModsSet();
  let p = settings.mode === 'maniaRush' ? 1.06 : 1.0;
  if (mods.has('DT')) p *= 1.15;
  if (mods.has('HT')) p *= 0.88;
  return p;
}

function getCircleRadius() {
  const mods = getActiveModsSet();
  let r = 25;
  if (mods.has('HR')) r = 19.5;
  else if (mods.has('EZ')) r = 31;
  if (!state.isDemo && mods.has('CMP')) r *= 0.86;
  return r;
}

function getTimingWindows() {
  const mods = getActiveModsSet();
  if (mods.has('HR')) {
    return { PERFECT: 0.034, GREAT: 0.068, GOOD: 0.108 };
  }
  if (mods.has('EZ')) {
    return { PERFECT: 0.064, GREAT: 0.118, GOOD: 0.175 };
  }
  return { PERFECT: 0.048, GREAT: 0.092, GOOD: 0.142 };
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mirrorY(y) {
  return (!state.isDemo && getActiveModsSet().has('MR')) ? -y : y;
}

function triggerTempoShift(type) {
  if (type === 'boost') {
    state.tempoShiftType = 'boost';
    state.tempoShiftTargetMult = 1.32;
    state.tempoShiftBeatsLeft = 6.0;
    state.tempoShiftTotalBeats = 6.0;
  } else if (type === 'slow') {
    state.tempoShiftType = 'slow';
    state.tempoShiftTargetMult = 0.72;
    state.tempoShiftBeatsLeft = 5.0;
    state.tempoShiftTotalBeats = 5.0;
  }
}

/**
 * Helper to emit a Single-Stream Hopper Circle + Elevated Parabolic Landing Node pair.
 */
function appendHopperPair(prev, beatDur, pixelsPerBeat, hopDirSign = 1, burstBanner = '', verticalScale = 1.0) {
  const hx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * 0.94);
  const hy = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * 0.94);
  const hopTime = prev.time + 0.94 * beatDur;

  pushWaypoint({
    idx: state.nextWaypointIdx++,
    x: hx, y: hy, angle: state.lastAngle,
    time: hopTime, dualSpreadA: 0, dualSpreadB: 0,
    sliderDataA: null, sliderDataB: null,
    isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
  });

  const jumpBeats = 1.12;
  const jumpDist = pixelsPerBeat * 1.40;
  const lateralOffset = (viewportWidth < 640 ? 92 : 124) * verticalScale * hopDirSign;
  const perpX = Math.sin(state.lastAngle);
  const perpY = -Math.cos(state.lastAngle);

  const lx = hx + Math.cos(state.lastAngle) * jumpDist + perpX * lateralOffset;
  const ly = hy + Math.sin(state.lastAngle) * jumpDist + perpY * lateralOffset;
  const landTime = hopTime + jumpBeats * beatDur;

  const apexHeight = (viewportWidth < 640 ? 96 : 130) * verticalScale * hopDirSign;
  const ctrlX = (hx + lx) * 0.5 + perpX * apexHeight;
  const ctrlY = (hy + ly) * 0.5 + perpY * apexHeight;

  const hopArc = {
    p0x: hx, p0y: hy,
    cx: ctrlX, cy: ctrlY,
    p2x: lx, p2y: ly
  };

  pushWaypoint({
    idx: state.nextWaypointIdx++,
    x: lx, y: ly, angle: state.lastAngle,
    time: landTime, dualSpreadA: 0, dualSpreadB: 0,
    sliderDataA: null, sliderDataB: null,
    isSpinnerHold: false,
    hopArcA: hopArc, hopArcB: null, isWideZig: false
  });

  const hopperNode = addNode({
    x: hx, y: hy, time: hopTime, type: 'hopper', lane: 'CENTER',
    hopArc: hopArc, burstBanner: burstBanner
  });
  const landingNode = addNode({
    x: lx, y: ly, time: landTime, type: 'hopper_land', lane: 'CENTER',
    linkedFrom: hopperNode
  });
  hopperNode.linkedTo = landingNode;

  return state.waypoints[state.waypoints.length - 1];
}

/**
 * Generates cohesive musical phrases, Wide Zig-Zag Sections, Tempo Shift Pads,
 * Compact Mode spacing, and Upgraded Dual-Stream & Super Dual (SDU) Sections.
 */
function ensureStreamAhead(minWaypoints = 56) {
  const mods = getActiveModsSet();
  const isCompact = !state.isDemo && mods.has('CMP');
  const spacingScale = isCompact ? 0.64 : 1.0;
  const verticalScale = isCompact ? 0.68 : 1.0;

  const dualSpreadBase = (viewportWidth < 640 ? 86 : 122) * verticalScale;
  const pixelsPerBeat = 225 * spacingScale;
  const beatDur = 60 / state.baseBpm;
  const sduActive = !state.isDemo && mods.has('SDU');

  while (state.waypoints.length < minWaypoints) {
    const idx = state.nextWaypointIdx;

    if (idx === 0) {
      pushWaypoint({
        idx: 0, x: 0, y: 0, angle: 0,
        time: 0, dualSpreadA: 0, dualSpreadB: 0,
        sliderDataA: null, sliderDataB: null,
        isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
      });
      state.nextWaypointIdx++;
      continue;
    }

    let prev = state.waypoints[state.waypoints.length - 1];

    // =================================================================
    // A. UPGRADED 5-STYLE DUAL-STREAM & SUPER DUAL (SDU) SECTIONS
    // =================================================================
    if (state.inDualSection) {
      const elapsedBeats = state.dualTotalBeats - state.dualBeatsRemaining;
      const style = state.dualStyle;

      state.lastAngle += Math.sin(idx * 0.25) * 0.045 * verticalScale;
      const perpX = Math.sin(state.lastAngle);
      const perpY = -Math.cos(state.lastAngle);
      const spreadA = dualSpreadBase;
      const spreadB = -dualSpreadBase;

      // The block styles (3, 5) start a hold right where they begin: first give the lanes one beat to open, or that
      // hold would start on the split node itself, before the lanes are apart (one press cannot take both).
      if ((style === 3 || style === 5) && state.dualBeatsRemaining === state.dualTotalBeats) {
        pushWaypoint({
          idx: state.nextWaypointIdx++,
          x: prev.x + Math.cos(state.lastAngle) * pixelsPerBeat, y: prev.y + Math.sin(state.lastAngle) * pixelsPerBeat,
          angle: state.lastAngle, time: prev.time + beatDur, dualSpreadA: spreadA, dualSpreadB: spreadB,
          sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
        });
        state.dualBeatsRemaining -= 1;
        prev = state.waypoints[state.waypoints.length - 1];
      }

      // STYLE 3: Asymmetric 2.0-Beat Hold + 2 Counter-Taps on Opposite Lane
      if (style === 3) {
        const stepIdx = Math.round(elapsedBeats);
        const holdUpper = (Math.floor(stepIdx / 3.25) % 2) === 0;
        const sliderBeats = 2.0;
        const blockBeats = 3.25;

        if (state.dualBeatsRemaining >= blockBeats) {
          const sDur = sliderBeats * beatDur;
          const sLen = pixelsPerBeat * sliderBeats;
          const holdLane = holdUpper ? 'UPPER' : 'LOWER';
          const tapLane = holdUpper ? 'LOWER' : 'UPPER';

          const sStartX = prev.x + perpX * (holdUpper ? spreadA : spreadB);
          const sStartY = prev.y + perpY * (holdUpper ? spreadA : spreadB);
          const bezier = buildArcLengthLut(
            sStartX, sStartY,
            state.lastAngle, state.lastAngle, sLen
          );

          const midX = prev.x + Math.cos(state.lastAngle) * sLen;
          const midY = prev.y + Math.sin(state.lastAngle) * sLen;
          const midTime = prev.time + sDur;

          const endBlockX = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * blockBeats);
          const endBlockY = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * blockBeats);
          const endBlockTime = prev.time + blockBeats * beatDur;

          pushWaypoint({
            idx: state.nextWaypointIdx++,
            x: midX, y: midY, angle: state.lastAngle,
            time: midTime, dualSpreadA: spreadA, dualSpreadB: spreadB,
            sliderDataA: holdUpper ? bezier : null,
            sliderDataB: holdUpper ? null : bezier,
            isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
          });
          pushWaypoint({
            idx: state.nextWaypointIdx++,
            x: endBlockX, y: endBlockY, angle: state.lastAngle,
            time: endBlockTime, dualSpreadA: spreadA, dualSpreadB: spreadB,
            sliderDataA: null, sliderDataB: null,
            isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
          });

          if (ensureSliderClearance(bezier, prev.time, midTime, 115, 0.24, holdLane)) {
            addNode({
              x: sStartX, y: sStartY, endX: bezier.endX, endY: bezier.endY,
              time: prev.time, endTime: midTime, duration: sDur,
              type: 'slider', lane: holdLane, sliderData: bezier
            });

            const counterOffsets = [0.65, 1.45];
            for (let c = 0; c < counterOffsets.length; c++) {
              const bOff = counterOffsets[c];
              const tapX = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * bOff) + perpX * (holdUpper ? spreadB : spreadA);
              const tapY = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * bOff) + perpY * (holdUpper ? spreadB : spreadA);
              if (isPointClearOfNodes(tapX, tapY, 112)) {
                addNode({
                  x: tapX, y: tapY,
                  time: prev.time + bOff * beatDur,
                  type: c === 1 ? 'double' : 'tap',
                  lane: tapLane
                });
              }
            }
          } else {
            addNode({
              x: sStartX, y: sStartY, time: prev.time,
              type: 'tap', lane: holdLane
            });
          }

          state.dualBeatsRemaining -= blockBeats;
          if (state.dualBeatsRemaining <= 0) {
            finishDualSection(endBlockX, endBlockY, endBlockTime, pixelsPerBeat, beatDur);
          }
          continue;
        } else {
          state.dualBeatsRemaining = 0;
        }
      }

      // STYLE 5 (SDU EXCLUSIVE): Dual Counter-Sliders (Opposing Curves!)
      if (style === 5) {
        const sliderBeats = 1.75;
        const blockBeats = 3.0;
        if (state.dualBeatsRemaining >= blockBeats) {
          const sDur = sliderBeats * beatDur;
          const sLen = pixelsPerBeat * sliderBeats;
          const turnDir = (Math.floor(elapsedBeats / blockBeats) % 2 === 0) ? 1 : -1;

          const startAX = prev.x + perpX * (spreadA * 1.06);
          const startAY = prev.y + perpY * (spreadA * 1.06);
          const startBX = prev.x + perpX * (spreadB * 1.06);
          const startBY = prev.y + perpY * (spreadB * 1.06);

          const curveBend = 0.14 * verticalScale;
          const bezierA = buildArcLengthLut(startAX, startAY, state.lastAngle + curveBend * turnDir, state.lastAngle - curveBend * turnDir, sLen);
          const bezierB = buildArcLengthLut(startBX, startBY, state.lastAngle - curveBend * turnDir, state.lastAngle + curveBend * turnDir, sLen);

          const midX = prev.x + Math.cos(state.lastAngle) * sLen;
          const midY = prev.y + Math.sin(state.lastAngle) * sLen;
          const midTime = prev.time + sDur;

          const endBlockX = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * blockBeats);
          const endBlockY = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * blockBeats);
          const endBlockTime = prev.time + blockBeats * beatDur;

          const clearA = ensureSliderClearance(bezierA, prev.time, midTime, 118, 0.24, 'UPPER', bezierB);
          const clearB = clearA && ensureSliderClearance(bezierB, prev.time, midTime, 118, 0.24, 'LOWER', bezierA);

          pushWaypoint({
            idx: state.nextWaypointIdx++,
            x: midX, y: midY, angle: state.lastAngle,
            time: midTime, dualSpreadA: spreadA, dualSpreadB: spreadB,
            sliderDataA: clearA ? bezierA : null,
            sliderDataB: clearB ? bezierB : null,
            isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
          });
          pushWaypoint({
            idx: state.nextWaypointIdx++,
            x: endBlockX, y: endBlockY, angle: state.lastAngle,
            time: endBlockTime, dualSpreadA: spreadA, dualSpreadB: spreadB,
            sliderDataA: null, sliderDataB: null,
            isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
          });

          if (clearA && clearB) {
            const chordId = `dual_slider_${state.nextNodeId}`;
            const slA = addNode({
              x: startAX, y: startAY, endX: bezierA.endX, endY: bezierA.endY,
              time: prev.time, endTime: midTime, duration: sDur,
              type: 'slider', lane: 'UPPER', sliderData: bezierA, chordId
            });
            const slB = addNode({
              x: startBX, y: startBY, endX: bezierB.endX, endY: bezierB.endY,
              time: prev.time, endTime: midTime, duration: sDur,
              type: 'slider', lane: 'LOWER', sliderData: bezierB, chordId
            });
            slA.chordPartner = slB;
            slB.chordPartner = slA;
          } else {
            const chordId = `chord_${state.nextNodeId}`;
            const nUp = addNode({ x: startAX, y: startAY, time: prev.time, type: 'tap', lane: 'UPPER', chordId });
            const nLo = addNode({ x: startBX, y: startBY, time: prev.time, type: 'tap', lane: 'LOWER', chordId });
            nUp.chordPartner = nLo;
            nLo.chordPartner = nUp;
          }

          state.dualBeatsRemaining -= blockBeats;
          if (state.dualBeatsRemaining <= 0) {
            finishDualSection(endBlockX, endBlockY, endBlockTime, pixelsPerBeat, beatDur);
          }
          continue;
        } else {
          state.dualBeatsRemaining = 0;
        }
      }

      // STYLE 6 (SDU EXCLUSIVE): Dual Hopper Cross-Jumps (HOP -> AIR)
      if (style === 6) {
        const blockBeats = 2.5;
        if (state.dualBeatsRemaining >= blockBeats) {
          const hopBeat = 1.0;
          const airBeat = 1.5;

          const hx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * hopBeat);
          const hy = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * hopBeat);
          const hopTime = prev.time + hopBeat * beatDur;

          const hopAX = hx + perpX * spreadA;
          const hopAY = hy + perpY * spreadA;
          const hopBX = hx + perpX * spreadB;
          const hopBY = hy + perpY * spreadB;

          const lx = hx + Math.cos(state.lastAngle) * (pixelsPerBeat * airBeat);
          const ly = hy + Math.sin(state.lastAngle) * (pixelsPerBeat * airBeat);
          const landTime = hopTime + airBeat * beatDur;

          const landAX = lx + perpX * spreadA;
          const landAY = ly + perpY * spreadA;
          const landBX = lx + perpX * spreadB;
          const landBY = ly + perpY * spreadB;

          const apexOffset = (viewportWidth < 640 ? 84 : 112) * verticalScale;
          const hopArcA = {
            p0x: hopAX, p0y: hopAY,
            cx: (hopAX + landAX) * 0.5 + perpX * apexOffset,
            cy: (hopAY + landAY) * 0.5 + perpY * apexOffset,
            p2x: landAX, p2y: landAY
          };
          const hopArcB = {
            p0x: hopBX, p0y: hopBY,
            cx: (hopBX + landBX) * 0.5 - perpX * apexOffset,
            cy: (hopBY + landBY) * 0.5 - perpY * apexOffset,
            p2x: landBX, p2y: landBY
          };

          pushWaypoint({
            idx: state.nextWaypointIdx++,
            x: hx, y: hy, angle: state.lastAngle,
            time: hopTime, dualSpreadA: spreadA, dualSpreadB: spreadB,
            sliderDataA: null, sliderDataB: null,
            isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
          });
          pushWaypoint({
            idx: state.nextWaypointIdx++,
            x: lx, y: ly, angle: state.lastAngle,
            time: landTime, dualSpreadA: spreadA, dualSpreadB: spreadB,
            sliderDataA: null, sliderDataB: null,
            isSpinnerHold: false, hopArcA: hopArcA, hopArcB: hopArcB, isWideZig: false
          });

          const hopChord = `hop_chord_${state.nextNodeId}`;
          const hA = addNode({ x: hopAX, y: hopAY, time: hopTime, type: 'hopper', lane: 'UPPER', hopArc: hopArcA, chordId: hopChord });
          const hB = addNode({ x: hopBX, y: hopBY, time: hopTime, type: 'hopper', lane: 'LOWER', hopArc: hopArcB, chordId: hopChord });
          hA.chordPartner = hB;
          hB.chordPartner = hA;

          const airChord = `air_chord_${state.nextNodeId}`;
          const lA = addNode({ x: landAX, y: landAY, time: landTime, type: 'hopper_land', lane: 'UPPER', linkedFrom: hA, chordId: airChord });
          const lB = addNode({ x: landBX, y: landBY, time: landTime, type: 'hopper_land', lane: 'LOWER', linkedFrom: hB, chordId: airChord });
          lA.chordPartner = lB;
          lB.chordPartner = lA;
          hA.linkedTo = lA;
          hB.linkedTo = lB;

          state.dualBeatsRemaining -= blockBeats;
          if (state.dualBeatsRemaining <= 0) {
            finishDualSection(lx, ly, landTime, pixelsPerBeat, beatDur);
          }
          continue;
        } else {
          state.dualBeatsRemaining = 0;
        }
      }

      // STYLES 0, 1, 2, 4 & STYLE 7 (SDU Independent Syncopated Polyrhythm)
      const beatStep = (style === 7) ? 0.75 : (style === 0 ? 1.25 : 1.15);
      const segDist = pixelsPerBeat * beatStep;

      const nx = prev.x + Math.cos(state.lastAngle) * segDist;
      const ny = prev.y + Math.sin(state.lastAngle) * segDist;
      const nTime = prev.time + beatStep * beatDur;

      state.dualBeatsRemaining -= beatStep;

      if (state.dualBeatsRemaining <= 0) {
        finishDualSection(nx, ny, nTime, pixelsPerBeat, beatDur);
        continue;
      }

      let laneSpreadA = spreadA;
      let laneSpreadB = spreadB;

      if (style === 2) {
        const wave = Math.cos(elapsedBeats * 0.55);
        const signedWave = Math.abs(wave) < 0.65 ? (wave >= 0 ? 0.65 : -0.65) : wave;
        laneSpreadA = dualSpreadBase * 1.06 * signedWave;
        laneSpreadB = -dualSpreadBase * 1.06 * signedWave;
      }

      pushWaypoint({
        idx: state.nextWaypointIdx++,
        x: nx, y: ny, angle: state.lastAngle,
        time: nTime, dualSpreadA: laneSpreadA, dualSpreadB: laneSpreadB,
        sliderDataA: null, sliderDataB: null,
        isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
      });

      const stepIdx = Math.round(elapsedBeats / beatStep);

      if (style === 0) {
        if (stepIdx % 2 === 0) {
          const chordId = `chord_${state.nextNodeId}`;
          const nUpper = addNode({
            x: nx + perpX * laneSpreadA, y: ny + perpY * laneSpreadA,
            time: nTime, type: stepIdx % 4 === 0 ? 'double' : 'tap', lane: 'UPPER', chordId
          });
          const nLower = addNode({
            x: nx + perpX * laneSpreadB, y: ny + perpY * laneSpreadB,
            time: nTime, type: stepIdx % 4 === 0 ? 'double' : 'tap', lane: 'LOWER', chordId
          });
          nUpper.chordPartner = nLower;
          nLower.chordPartner = nUpper;
        } else {
          const isUp = ((stepIdx - 1) / 2) % 2 === 0;
          const primaryLane = isUp ? 'UPPER' : 'LOWER';
          const echoLane = isUp ? 'LOWER' : 'UPPER';
          addNode({
            x: nx + perpX * (isUp ? laneSpreadA : laneSpreadB),
            y: ny + perpY * (isUp ? laneSpreadA : laneSpreadB),
            time: nTime, type: 'tap', lane: primaryLane
          });
          if (state.dualBeatsRemaining > beatStep * 1.2) {
            const echoDist = segDist * 0.52;
            const echoTime = nTime + beatStep * 0.52 * beatDur;
            const ex = nx + Math.cos(state.lastAngle) * echoDist + perpX * (isUp ? laneSpreadB : laneSpreadA);
            const ey = ny + Math.sin(state.lastAngle) * echoDist + perpY * (isUp ? laneSpreadB : laneSpreadA);
            if (isPointClearOfNodes(ex, ey, 94)) {
              addNode({ x: ex, y: ey, time: echoTime, type: 'tap', lane: echoLane });
            }
          }
        }
      } else if (style === 1) {
        const doubleStepPattern = [true, true, false, true, false, false, true, false];
        const isUp = doubleStepPattern[stepIdx % doubleStepPattern.length];
        const prevDualNode = state.nodes[state.nodes.length - 1];
        const newNode = addNode({
          x: nx + perpX * (isUp ? laneSpreadA : laneSpreadB),
          y: ny + perpY * (isUp ? laneSpreadA : laneSpreadB),
          time: nTime, type: stepIdx % 4 === 3 ? 'double' : 'tap',
          lane: isUp ? 'UPPER' : 'LOWER'
        });
        if (prevDualNode && (prevDualNode.lane === 'UPPER' || prevDualNode.lane === 'LOWER') && prevDualNode.lane !== newNode.lane) {
          prevDualNode.pingPongNext = newNode;
        }
      } else if (style === 2) {
        if (stepIdx % 3 === 0) {
          const chordId = `chord_${state.nextNodeId}`;
          const nUpper = addNode({
            x: nx + perpX * laneSpreadA, y: ny + perpY * laneSpreadA,
            time: nTime, type: 'double', lane: 'UPPER', chordId
          });
          const nLower = addNode({
            x: nx + perpX * laneSpreadB, y: ny + perpY * laneSpreadB,
            time: nTime, type: 'double', lane: 'LOWER', chordId
          });
          nUpper.chordPartner = nLower;
          nLower.chordPartner = nUpper;
        } else {
          const isUp = stepIdx % 2 === 1;
          const prevDualNode = state.nodes[state.nodes.length - 1];
          const newNode = addNode({
            x: nx + perpX * (isUp ? laneSpreadA : laneSpreadB),
            y: ny + perpY * (isUp ? laneSpreadA : laneSpreadB),
            time: nTime, type: 'tap', lane: isUp ? 'UPPER' : 'LOWER'
          });
          if (prevDualNode && prevDualNode.lane !== newNode.lane) {
            prevDualNode.pingPongNext = newNode;
          }
        }
      } else if (style === 4) {
        const spikeUpper = stepIdx % 2 === 0;
        const padType = stepIdx === 2 ? 'boost' : (stepIdx === 6 ? 'slow' : (stepIdx % 3 === 1 ? 'double' : 'tap'));
        addNode({
          x: nx + perpX * (spikeUpper ? laneSpreadA : laneSpreadB),
          y: ny + perpY * (spikeUpper ? laneSpreadA : laneSpreadB),
          time: nTime, type: 'hazard', lane: spikeUpper ? 'UPPER' : 'LOWER'
        });
        addNode({
          x: nx + perpX * (spikeUpper ? laneSpreadB : laneSpreadA),
          y: ny + perpY * (spikeUpper ? laneSpreadB : laneSpreadA),
          time: nTime, type: padType, lane: spikeUpper ? 'LOWER' : 'UPPER'
        });
      } else {
        const upperPattern = [1, 0, 1, 1, 1, 0];
        const lowerPattern = [1, 1, 0, 1, 0, 1];
        const hitUp = upperPattern[stepIdx % upperPattern.length] === 1;
        const hitLo = lowerPattern[stepIdx % lowerPattern.length] === 1;

        if (hitUp && hitLo) {
          const chordId = `sdu_chord_${state.nextNodeId}`;
          const nUp = addNode({
            x: nx + perpX * laneSpreadA, y: ny + perpY * laneSpreadA,
            time: nTime, type: stepIdx % 6 === 0 ? 'double' : 'tap', lane: 'UPPER', chordId
          });
          const nLo = addNode({
            x: nx + perpX * laneSpreadB, y: ny + perpY * laneSpreadB,
            time: nTime, type: stepIdx % 6 === 0 ? 'double' : 'tap', lane: 'LOWER', chordId
          });
          nUp.chordPartner = nLo;
          nLo.chordPartner = nUp;
        } else if (hitUp) {
          addNode({
            x: nx + perpX * laneSpreadA, y: ny + perpY * laneSpreadA,
            time: nTime, type: stepIdx % 5 === 2 ? 'double' : 'tap', lane: 'UPPER'
          });
        } else if (hitLo) {
          addNode({
            x: nx + perpX * laneSpreadB, y: ny + perpY * laneSpreadB,
            time: nTime, type: stepIdx % 5 === 3 ? 'double' : 'tap', lane: 'LOWER'
          });
        }
      }
      continue;
    }

    // =================================================================
    // B. UNCOMMON WIDE ZIG-ZAG SECTIONS (~11% CHANCE — NOT TOO COMMON)
    // =================================================================
    if (idx > 7 && Math.random() < 0.11) {
      const zigCount = 5 + Math.floor(Math.random() * 2); // 5 to 6 wide diagonal sweeps
      const baseAxis = state.lastAngle;
      const fwdCos = Math.cos(baseAxis);
      const fwdSin = Math.sin(baseAxis);
      const perpX = Math.sin(baseAxis);
      const perpY = -Math.cos(baseAxis);

      const wideAmp = (viewportWidth < 640 ? 125 : 200) * verticalScale;
      const forwardStep = pixelsPerBeat * 1.12;
      const beatStep = 1.12;
      let side = Math.random() < 0.5 ? 1 : -1;

      for (let w = 0; w < zigCount; w++) {
        const lateral = (w === zigCount - 1) ? 0 : side * wideAmp;
        const wx = prev.x + fwdCos * forwardStep + perpX * lateral;
        const wy = prev.y + fwdSin * forwardStep + perpY * lateral;
        const wTime = prev.time + beatStep * beatDur;
        const segAng = Math.atan2(wy - prev.y, wx - prev.x);

        const wp = {
          idx: state.nextWaypointIdx++,
          x: wx, y: wy, angle: segAng,
          time: wTime, dualSpreadA: 0, dualSpreadB: 0,
          sliderDataA: null, sliderDataB: null,
          isSpinnerHold: false, hopArcA: null, hopArcB: null,
          isWideZig: true
        };
        pushWaypoint(wp);

        addNode({
          x: wx, y: wy, time: wTime,
          type: (w === zigCount - 1 || w % 2 === 1) ? 'double' : 'tap',
          lane: 'CENTER',
          burstBanner: w === 0 ? 'WIDE ZIG-ZAG!' : ''
        });

        prev = wp;
        side *= -1;
      }
      state.lastAngle = baseAxis;
      continue;
    }

    // =================================================================
    // C. RARE REPEATED TYPE BURST GROUPS (4–6 NODES IN SEQUENCE)
    // =================================================================
    const burstRoll = Math.random();
    if (idx > 8 && burstRoll < (sduActive ? 0.10 : 0.14)) {
      const burstKind = Math.random();

      // 1. HOPPER CHAIN!
      if (burstKind < 0.24) {
        const hops = 4 + (Math.random() < 0.4 ? 1 : 0);
        let sign = Math.random() < 0.5 ? 1 : -1;
        for (let h = 0; h < hops; h++) {
          prev = appendHopperPair(prev, beatDur, pixelsPerBeat, sign, h === 0 ? 'HOPPER CHAIN!' : '', verticalScale);
          sign *= -1;
        }
        continue;
      }

      // 2. TEMPO SURGE!
      if (burstKind < 0.44) {
        const bx = prev.x + Math.cos(state.lastAngle) * pixelsPerBeat;
        const by = prev.y + Math.sin(state.lastAngle) * pixelsPerBeat;
        const bTime = prev.time + beatDur;
        prev = {
          idx: state.nextWaypointIdx++,
          x: bx, y: by, angle: state.lastAngle,
          time: bTime, dualSpreadA: 0, dualSpreadB: 0,
          sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
        };
        pushWaypoint(prev);
        addNode({
          x: bx, y: by, time: bTime, type: 'boost', lane: 'CENTER',
          burstBanner: 'TEMPO SURGE!'
        });

        for (let k = 0; k < 5; k++) {
          state.lastAngle += (k % 2 === 0 ? 0.25 : -0.25) * verticalScale;
          const nx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * 0.80);
          const ny = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * 0.80);
          const nTime = prev.time + 0.80 * beatDur;
          prev = {
            idx: state.nextWaypointIdx++,
            x: nx, y: ny, angle: state.lastAngle,
            time: nTime, dualSpreadA: 0, dualSpreadB: 0,
            sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
          };
          pushWaypoint(prev);
          addNode({ x: nx, y: ny, time: nTime, type: k === 4 ? 'double' : 'tap', lane: 'CENTER' });
        }
        continue;
      }

      // 3. SPIKE GAUNTLET!
      if (burstKind < 0.62) {
        for (let g = 0; g < 5; g++) {
          state.lastAngle += (g % 2 === 0 ? 0.22 : -0.22) * verticalScale;
          const nx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * 0.95);
          const ny = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * 0.95);
          const nTime = prev.time + 0.95 * beatDur;
          prev = {
            idx: state.nextWaypointIdx++,
            x: nx, y: ny, angle: state.lastAngle,
            time: nTime, dualSpreadA: 0, dualSpreadB: 0,
            sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
          };
          pushWaypoint(prev);
          addNode({
            x: nx, y: ny, time: nTime,
            type: g % 2 === 1 ? 'hazard' : 'tap',
            lane: 'CENTER',
            burstBanner: g === 0 ? 'SPIKE GAUNTLET!' : ''
          });
        }
        continue;
      }

      // 4. SLIDER WAVE!
      if (burstKind < 0.82) {
        const waves = 4;
        let dir = Math.random() < 0.5 ? 1 : -1;
        for (let w = 0; w < waves; w++) {
          const p0x = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * 0.96);
          const p0y = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * 0.96);
          const startTime = prev.time + 0.96 * beatDur;

          const startAng = state.lastAngle;
          const endAng = startAng + dir * 0.46 * verticalScale;
          const sDur = 1.05 * beatDur;
          const endTime = startTime + sDur;
          const bezier = buildArcLengthLut(p0x, p0y, startAng, endAng, pixelsPerBeat * 1.18);

          if (ensureSliderClearance(bezier, startTime, endTime, 102, 0.24, 'CENTER')) {
            state.lastAngle = bezier.endAngle;
            pushWaypoint({
              idx: state.nextWaypointIdx++,
              x: p0x, y: p0y, angle: startAng,
              time: startTime, dualSpreadA: 0, dualSpreadB: 0,
              sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
            });
            pushWaypoint({
              idx: state.nextWaypointIdx++,
              x: bezier.endX, y: bezier.endY, angle: bezier.endAngle,
              time: endTime, dualSpreadA: 0, dualSpreadB: 0,
              sliderDataA: bezier, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
            });

            addNode({
              x: p0x, y: p0y, endX: bezier.endX, endY: bezier.endY,
              time: startTime, endTime: endTime, duration: sDur,
              type: 'slider', lane: 'CENTER', sliderData: bezier,
              burstBanner: w === 0 ? 'SLIDER WAVE!' : ''
            });
            prev = state.waypoints[state.waypoints.length - 1];
          }
          dir *= -1;
        }
        continue;
      }

      // 5. STREAM RUSH!
      const count = 6;
      const turnDir = Math.random() < 0.5 ? 1 : -1;
      for (let r = 0; r < count; r++) {
        state.lastAngle += turnDir * 0.24 * verticalScale;
        const nx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * 0.56);
        const ny = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * 0.56);
        const nTime = prev.time + 0.56 * beatDur;
        const wp = {
          idx: state.nextWaypointIdx++,
          x: nx, y: ny, angle: state.lastAngle,
          time: nTime, dualSpreadA: 0, dualSpreadB: 0,
          sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
        };
        pushWaypoint(wp);
        addNode({
          x: nx, y: ny, time: nTime,
          type: r === count - 1 ? 'double' : 'tap',
          lane: 'CENTER',
          burstBanner: r === 0 ? 'STREAM RUSH!' : ''
        });
        prev = wp;
      }
      continue;
    }

    // =================================================================
    // D. COHESIVE RHYTHMIC PATTERN PHRASES & TEMPO PADS
    // =================================================================
    const phraseRoll = Math.random();
    const dualTriggerProb = sduActive ? 0.34 : 0.17;

    // 1. Upgraded 5-Style Dual-Stream (12–18 beats) or Super Dual (18–26 beats)
    if (idx > (sduActive ? 4 : 6) && phraseRoll < dualTriggerProb) {
      const leadBeats = sduActive ? 0.85 : 1.15;
      const nx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * leadBeats);
      const ny = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * leadBeats);
      const nTime = prev.time + leadBeats * beatDur;

      const totalDual = sduActive
        ? (18 + Math.floor(Math.random() * 9))  // 18 to 26 beats
        : (12 + Math.floor(Math.random() * 7)); // 12 to 18 beats

      state.inDualSection = true;
      state.isSuperDualSection = sduActive;
      state.dualBeatsRemaining = totalDual;
      state.dualTotalBeats = totalDual;

      if (sduActive) {
        const sduPool = [5, 6, 7, 5, 7, 1, 2, 3, 4];
        state.dualStyle = sduPool[Math.floor(Math.random() * sduPool.length)];
      } else {
        state.dualStyle = Math.floor(Math.random() * 5);
      }

      const styleLabels = [
        'SYNC + ECHO',
        'PING-PONG 2X',
        'CROSS-WEAVE',
        'HOLD + COUNTER',
        'TACTICAL LANES',
        'COUNTER-SLIDERS',
        'DUAL HOPPERS',
        'POLYRHYTHM'
      ];

      pushWaypoint({
        idx: state.nextWaypointIdx++,
        x: nx, y: ny, angle: state.lastAngle,
        time: nTime, dualSpreadA: 0, dualSpreadB: 0,
        sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
      });
      addNode({
        x: nx, y: ny, time: nTime, type: 'split', lane: 'CENTER',
        burstBanner: `${sduActive ? 'SUPER DUAL' : 'DUAL'}: ${styleLabels[state.dualStyle]}`
      });
      continue;
    }

    // 2. Speed Booster (>>) or Slow Pad (<<) Tempo Shift Node
    if (idx > 5 && phraseRoll < dualTriggerProb + 0.10) {
      const isBoost = Math.random() < 0.55;
      const tx = prev.x + Math.cos(state.lastAngle) * pixelsPerBeat;
      const ty = prev.y + Math.sin(state.lastAngle) * pixelsPerBeat;
      const tTime = prev.time + beatDur;
      pushWaypoint({
        idx: state.nextWaypointIdx++,
        x: tx, y: ty, angle: state.lastAngle,
        time: tTime, dualSpreadA: 0, dualSpreadB: 0,
        sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
      });
      addNode({
        x: tx, y: ty, time: tTime,
        type: isBoost ? 'boost' : 'slow',
        lane: 'CENTER'
      });
      continue;
    }

    // 3. Rare 540° Mashable Spinner
    if (idx > 8 && phraseRoll < dualTriggerProb + 0.145) {
      const sx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * 1.15);
      const sy = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * 1.15);
      const arrivalTime = prev.time + 1.15 * beatDur;
      const spinDuration = Math.max(1.40, Math.min(2.00, beatDur * 3.5));
      const exitTime = arrivalTime + spinDuration;

      pushWaypoint({
        idx: state.nextWaypointIdx++,
        x: sx, y: sy, angle: state.lastAngle,
        time: arrivalTime, dualSpreadA: 0, dualSpreadB: 0,
        sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
      });
      pushWaypoint({
        idx: state.nextWaypointIdx++,
        x: sx, y: sy, angle: state.lastAngle,
        time: exitTime, dualSpreadA: 0, dualSpreadB: 0,
        sliderDataA: null, sliderDataB: null, isSpinnerHold: true, hopArcA: null, hopArcB: null, isWideZig: false
      });

      addNode({
        x: sx, y: sy,
        time: arrivalTime,
        endTime: exitTime,
        duration: spinDuration,
        type: 'spinner',
        lane: 'CENTER',
        currentDeg: 0,
        mashCount: 0
      });
      continue;
    }

    // 4. Parabolic Hopper Circle + Elevated Landing Node
    if (idx > 4 && phraseRoll < dualTriggerProb + 0.26) {
      appendHopperPair(prev, beatDur, pixelsPerBeat, Math.random() < 0.5 ? 1 : -1, '', verticalScale);
      continue;
    }

    // 5. Diamond Geometric Constellation
    if (idx > 4 && phraseRoll < dualTriggerProb + 0.36) {
      const diamondAngles = [0.58, -0.58, -0.58, 0.58];
      for (let d = 0; d < 4; d++) {
        state.lastAngle += diamondAngles[d] * verticalScale;
        const nx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * 0.85);
        const ny = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * 0.85);
        const nTime = prev.time + 0.85 * beatDur;
        const wp = {
          idx: state.nextWaypointIdx++,
          x: nx, y: ny, angle: state.lastAngle,
          time: nTime, dualSpreadA: 0, dualSpreadB: 0,
          sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
        };
        pushWaypoint(wp);
        addNode({
          x: nx, y: ny, time: nTime,
          type: d === 3 ? 'double' : 'tap',
          lane: 'CENTER'
        });
        prev = wp;
      }
      continue;
    }

    // 6. Polyrhythmic Triplet Cascade
    if (idx > 4 && phraseRoll < dualTriggerProb + 0.46) {
      const tripletBeat = 2.0 / 3.0;
      const arcTurn = (Math.random() < 0.5 ? 1 : -1) * 0.30 * verticalScale;
      for (let t = 0; t < 3; t++) {
        state.lastAngle += arcTurn;
        const nx = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * tripletBeat);
        const ny = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * tripletBeat);
        const nTime = prev.time + tripletBeat * beatDur;
        const wp = {
          idx: state.nextWaypointIdx++,
          x: nx, y: ny, angle: state.lastAngle,
          time: nTime, dualSpreadA: 0, dualSpreadB: 0,
          sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
        };
        pushWaypoint(wp);
        addNode({
          x: nx, y: ny, time: nTime,
          type: t === 2 ? 'double' : 'tap',
          lane: 'CENTER'
        });
        prev = wp;
      }
      continue;
    }

    // 7. Call-and-Response Slider-to-Tap Combo
    if (idx > 3 && phraseRoll < dualTriggerProb + 0.61) {
      const p0x = prev.x + Math.cos(state.lastAngle) * (pixelsPerBeat * 1.05);
      const p0y = prev.y + Math.sin(state.lastAngle) * (pixelsPerBeat * 1.05);
      const startTime = prev.time + 1.05 * beatDur;

      const startAng = state.lastAngle;
      const bend = (Math.random() < 0.5 ? 1 : -1) * 0.45 * verticalScale;
      const endAng = startAng + bend;
      const sliderBeats = 1.5;
      const sliderDur = sliderBeats * beatDur;
      const endTime = startTime + sliderDur;

      const bezier = buildArcLengthLut(p0x, p0y, startAng, endAng, pixelsPerBeat * sliderBeats);
      if (ensureSliderClearance(bezier, startTime, endTime, 102, 0.24, 'CENTER')) {
        state.lastAngle = bezier.endAngle;

        pushWaypoint({
          idx: state.nextWaypointIdx++,
          x: p0x, y: p0y, angle: startAng,
          time: startTime, dualSpreadA: 0, dualSpreadB: 0,
          sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
        });
        pushWaypoint({
          idx: state.nextWaypointIdx++,
          x: bezier.endX, y: bezier.endY, angle: bezier.endAngle,
          time: endTime, dualSpreadA: 0, dualSpreadB: 0,
          sliderDataA: bezier, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
        });

        addNode({
          x: p0x, y: p0y, endX: bezier.endX, endY: bezier.endY,
          time: startTime, endTime: endTime, duration: sliderDur,
          type: 'slider', lane: 'CENTER', sliderData: bezier
        });

        const respX = bezier.endX + Math.cos(bezier.endAngle) * (pixelsPerBeat * 0.88);
        const respY = bezier.endY + Math.sin(bezier.endAngle) * (pixelsPerBeat * 0.88);
        const respTime = endTime + 0.88 * beatDur;
        pushWaypoint({
          idx: state.nextWaypointIdx++,
          x: respX, y: respY, angle: bezier.endAngle,
          time: respTime, dualSpreadA: 0, dualSpreadB: 0,
          sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
        });
        addNode({ x: respX, y: respY, time: respTime, type: 'double', lane: 'CENTER' });
        continue;
      }
    }

    // 8. Standard Zig-Zag Pendulum & Spike Ball Hazards
    const zigSign = (idx % 2 === 0 ? 1 : -1);
    state.lastAngle += zigSign * (0.34 + Math.random() * 0.20) * verticalScale;

    const nx = prev.x + Math.cos(state.lastAngle) * pixelsPerBeat;
    const ny = prev.y + Math.sin(state.lastAngle) * pixelsPerBeat;
    const nTime = prev.time + beatDur;

    pushWaypoint({
      idx: state.nextWaypointIdx++,
      x: nx, y: ny, angle: state.lastAngle,
      time: nTime, dualSpreadA: 0, dualSpreadB: 0,
      sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
    });

    const lastNode = state.nodes[state.nodes.length - 1];
    const safeForSpike = !lastNode || ((nTime - (lastNode.endTime || lastNode.time)) >= 0.36 && lastNode.type !== 'hazard');

    const subRoll = Math.random();
    if (idx > 4 && safeForSpike && subRoll < 0.22) {
      addNode({ x: nx, y: ny, time: nTime, type: 'hazard', lane: 'CENTER' });
    } else if (subRoll < 0.38) {
      addNode({ x: nx, y: ny, time: nTime, type: 'double', lane: 'CENTER' });
    } else {
      addNode({ x: nx, y: ny, time: nTime, type: 'tap', lane: 'CENTER' });
    }
  }
}

function finishDualSection(lastX, lastY, lastTime, pixelsPerBeat, beatDur) {
  state.inDualSection = false;
  state.isSuperDualSection = false;
  const mergeX = lastX + Math.cos(state.lastAngle) * (pixelsPerBeat * 1.15);
  const mergeY = lastY + Math.sin(state.lastAngle) * (pixelsPerBeat * 1.15);
  const mergeTime = lastTime + 1.15 * beatDur;
  pushWaypoint({
    idx: state.nextWaypointIdx++,
    x: mergeX, y: mergeY, angle: state.lastAngle,
    time: mergeTime, dualSpreadA: 0, dualSpreadB: 0,
    sliderDataA: null, sliderDataB: null, isSpinnerHold: false, hopArcA: null, hopArcB: null, isWideZig: false
  });
  addNode({ x: mergeX, y: mergeY, time: mergeTime, type: 'merge', lane: 'CENTER' });
}

// Every node and path point sits on the music's grid (16ths, or triplets where the pattern is a triplet one): the
// patterns step by "about a beat" (0.94, 1.12, 0.85 ...), which left most notes between the kicks and hats.
function snapToBeatGrid(t) {
  const beat = 60 / state.baseBpm, x = t / beat;
  const q4 = Math.round(x * 4) / 4, q3 = Math.round(x * 3) / 3;
  return (Math.abs(q4 - x) <= Math.abs(q3 - x) + 0.03 ? q4 : q3) * beat;
}

function pushWaypoint(w) {
  w.time = snapToBeatGrid(w.time);
  state.waypoints.push(w);
}

function addNode(opts) {
  if (typeof opts.time === 'number') {
    const t0 = opts.time;
    opts.time = snapToBeatGrid(t0);
    if (opts.endTime) {
      opts.endTime = Math.max(opts.time, snapToBeatGrid(opts.endTime));
      if (opts.duration) opts.duration = opts.endTime - opts.time;
    }
  }
  const isNumbered = opts.type === 'tap' || opts.type === 'double' || opts.type === 'slider';
  const beatNum = isNumbered ? state.beatCounter : 0;
  if (isNumbered) {
    state.beatCounter = (state.beatCounter % 4) + 1;
  }

  const node = {
    id: state.nextNodeId++,
    beatNum,
    x: opts.x,
    y: opts.y,
    endX: opts.endX || opts.x,
    endY: opts.endY || opts.y,
    time: opts.time,
    endTime: opts.endTime || opts.time,
    duration: opts.duration || 0,
    type: opts.type || 'tap',
    lane: opts.lane || 'CENTER',
    judged: false,
    judgment: null,
    hitTime: null,
    sliderData: opts.sliderData || null,
    headHit: !!opts.headHit,
    linkedFrom: opts.linkedFrom || null,
    linkedTo: opts.linkedTo || null,
    chordId: opts.chordId || null,
    chordPartner: null,
    pingPongNext: null,
    hopArc: opts.hopArc || null,
    burstBanner: opts.burstBanner || '',
    currentDeg: opts.currentDeg || 0,
    mashCount: opts.mashCount || 0
  };
  state.nodes.push(node);
  return node;
}

// =========================================================================
// 8. SESSION LIFECYCLE, TIMER & ACCURACY CALCULATIONS
// =========================================================================

function formatMMSS(totalSeconds) {
  if (totalSeconds <= 0 && settings.timerSeconds === 0) return '∞';
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function startSession(demoMode = false) {
  state.isDemo = demoMode;
  state.screen = demoMode ? 'menu' : 'playing';

  state.waypoints = [];
  state.nodes = [];
  state.nextWaypointIdx = 0;
  state.nextNodeId = 1;
  state.beatCounter = 1;
  state.lastAngle = (Math.random() - 0.5) * 0.35;

  state.baseBpm = demoMode ? 128 : getEffectiveBaseBpm();
  state.liveBpm = state.baseBpm;
  state.tempoShiftType = null;
  state.tempoShiftTargetMult = 1.0;
  state.tempoShiftCurrentMult = 1.0;
  state.tempoShiftBeatsLeft = 0;
  state.tempoShiftTotalBeats = 0;

  state.inDualSection = false;
  state.isSuperDualSection = false;
  state.dualBeatsRemaining = 0;
  state.dualTotalBeats = 0;
  state.dualStyle = 0;
  state.currentSpread = 0;

  state.activeBurstLabel = '';
  state.activeBurstEndTime = 0;

  state.dotAX = 0; state.dotAY = 0;
  state.dotBX = 0; state.dotBY = 0;
  state.dotAHistory = [];
  state.dotBHistory = [];
  state.activeSliders = [];
  state.sliderSparkTimer = 0;
  state.activeSpinner = null;
  state.lastSliderReleaseTime = -10;
  state.heldInputClaims.clear();

  state.camX = 0; state.camY = 0;
  state.camZoom = viewportWidth < 640 ? 0.66 : 0.78;
  state.shakeMag = 0;
  state.hitStopTimer = 0;
  state.hazardFlashAlpha = 0;

  state.score = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.health = 100;
  state.counts = {
    PERFECT: 0,
    GREAT: 0,
    GOOD: 0,
    MISS: 0,
    HOPPERS: 0,
    DODGED: 0
  };
  state.timingOffsets = [];
  state.remainingSeconds = settings.timerSeconds;
  state.currentSongTime = -0.08;

  DOM.offsetTicksLayer.innerHTML = '';
  DOM.hudTimerText.classList.remove('timer-urgent');
  DOM.hudHitErrorLabel.textContent = '0ms PERFECT';
  DOM.hudHitErrorLabel.style.color = settings.primaryColor;
  setActionBanner('');
  ensureStreamAhead(56);

  if (!demoMode) {
    state.songStartTime = audio.startMusic(state.baseBpm, getPitchFactor(), settings.track);
  } else {
    state.songStartTime = performance.now() / 1000;
  }

  updateHUD(true);
  syncScreens();
}

function pauseGame() {
  if (state.screen !== 'playing') return;
  state.screen = 'paused';
  state.pauseStartTime = performance.now() / 1000;
  state.heldInputClaims.clear();
  audio.stopMusic();

  const pauseSlider = document.getElementById('pauseBpmSlider');
  const pauseLabel = document.getElementById('pauseBpmLabel');
  if (pauseSlider && pauseLabel) {
    pauseSlider.value = settings.customBpm;
    pauseLabel.textContent = `${settings.customBpm} BPM`;
  }
  syncScreens();
}

function resumeGame() {
  if (state.screen !== 'paused') return;
  state.screen = 'playing';
  audio.ensureContext();
  audio.isPlaying = true;
  audio.baseBpm = state.baseBpm;
  audio.liveBpm = state.liveBpm;
  audio.resumeAt(state.currentSongTime);
  syncScreens();
}

function endRun(completedByTimer = false) {
  state.screen = 'results';
  state.heldInputClaims.clear();
  audio.stopMusic();

  const acc = calculateAccuracy();
  const grade = calculateGrade(acc, completedByTimer);
  const finalScore = Math.round(state.score);

  const mods = getActiveModsSet();
  let isNewBest = false;
  if (!mods.has('AT') && !mods.has('NF') && settings.mode !== 'zen' && finalScore > (settings.highScores[settings.mode] || 0)) {
    settings.highScores[settings.mode] = finalScore;
    saveSettings();
    isNewBest = true;
  }
  // a 3:00 run counts for the leaderboards (every run here ended by the timer or by running out of health)
  if (!mods.has('AT') && !mods.has('NF') && settings.mode !== 'zen' && settings.timerSeconds === 180 && finalScore > (settings.rankedBest[settings.mode] || 0)) {
    settings.rankedBest[settings.mode] = finalScore;
    saveSettings();
  }

  document.getElementById('resStatusBadge').textContent = completedByTimer
    ? 'Countdown Complete — Flow Cleared'
    : 'Integrity Depleted';

  const modeObj = GAME_MODES[settings.mode] || GAME_MODES.standard;
  const durLabel = settings.timerSeconds > 0 ? ` (${formatMMSS(settings.timerSeconds)})` : ' (∞)';
  document.getElementById('resModeTitle').textContent = `${modeObj.name}${durLabel} • ${settings.customBpm} BPM`;

  const modNames = settings.activeMods.map(id => GAME_MODS[id]?.name || id);
  document.getElementById('resModsList').textContent = modNames.length > 0
    ? `${modNames.join(' + ')} • ${computeScoreMultiplier().toFixed(2)}x Score`
    : `No Modifiers • ${computeScoreMultiplier().toFixed(2)}x Score`;

  const gradeEl = document.getElementById('resGradeLetter');
  gradeEl.textContent = grade;
  const gradeColors = { SS: '#00f5ff', S: '#38bdf8', A: '#34d399', B: '#fbbf24', C: '#fb923c', D: '#f43f5e' };
  gradeEl.style.color = gradeColors[grade] || '#ffffff';

  document.getElementById('resNewBestBadge').classList.toggle('hidden', !isNewBest);
  document.getElementById('resScore').textContent = finalScore.toLocaleString();
  document.getElementById('resMaxCombo').textContent = `${state.maxCombo}x`;
  document.getElementById('resAccuracy').textContent = `${acc.toFixed(2)}%`;

  const totalJudged = Math.max(1, state.counts.PERFECT + state.counts.GREAT + state.counts.GOOD + state.counts.MISS);
  document.getElementById('barPerfect').style.width = `${(state.counts.PERFECT / totalJudged) * 100}%`;
  document.getElementById('barGreat').style.width = `${(state.counts.GREAT / totalJudged) * 100}%`;
  document.getElementById('barGood').style.width = `${(state.counts.GOOD / totalJudged) * 100}%`;
  document.getElementById('barMiss').style.width = `${(state.counts.MISS / totalJudged) * 100}%`;

  document.getElementById('countPerfect').textContent = state.counts.PERFECT;
  document.getElementById('countGreat').textContent = state.counts.GREAT;
  document.getElementById('countGood').textContent = state.counts.GOOD;
  document.getElementById('countMiss').textContent = state.counts.MISS;
  document.getElementById('countHoppers').textContent = state.counts.HOPPERS;
  document.getElementById('countDodged').textContent = state.counts.DODGED;

  if (state.timingOffsets.length > 0) {
    const avgMs = state.timingOffsets.reduce((a, b) => a + b, 0) / state.timingOffsets.length;
    const label = Math.abs(avgMs) < 0.8
      ? '0.0ms PERFECT'
      : (avgMs < 0 ? `-${Math.abs(avgMs).toFixed(1)}ms EARLY` : `+${avgMs.toFixed(1)}ms LATE`);
    document.getElementById('resAvgOffset').textContent = `Avg Offset: ${label}`;
  } else {
    document.getElementById('resAvgOffset').textContent = 'Avg Offset: 0.0ms PERFECT';
  }

  syncScreens();
}

function calculateAccuracy() {
  const { PERFECT, GREAT, GOOD, MISS } = state.counts;
  const total = PERFECT + GREAT + GOOD + MISS;
  if (total === 0) return 100.0;
  return ((PERFECT * 1.0 + GREAT * 0.75 + GOOD * 0.45) / total) * 100;
}

function calculateGrade(acc, completed) {
  if (!completed && state.health <= 0 && !getActiveModsSet().has('NF') && settings.mode !== 'zen') return 'D';
  if (acc >= 98.5 && state.counts.MISS === 0) return 'SS';
  if (acc >= 94.0 && state.counts.MISS === 0) return 'S';
  if (acc >= 88.0) return 'A';
  if (acc >= 78.0) return 'B';
  return 'C';
}

// =========================================================================
// 9. UNIFIED INPUT HANDLER (EMPTY-CLICK MICRO-DAMAGE + DUAL SLIDERS)
// =========================================================================

function applyEmptyClickPenalty(preferredLane = 'ANY') {
  const mods = getActiveModsSet();
  if (state.isDemo || settings.mode === 'zen' || mods.has('NF') || mods.has('AT')) return;

  // Grace window after slider release or while holding a slider so releases never trigger false penalties
  if (state.activeSliders.length > 0) return;
  if (state.currentSongTime - state.lastSliderReleaseTime < 0.22) return;

  let dmg = 2.5;
  if (mods.has('HR')) dmg = 3.5;
  else if (mods.has('EZ')) dmg = 1.5;

  state.health = Math.max(0, state.health - dmg);
  audio.playHitSFX('empty_tap');

  const isDual = state.currentSpread > 0.12;
  const px = (isDual && preferredLane === 'LOWER') ? state.dotBX : state.dotAX;
  const py = (isDual && preferredLane === 'LOWER') ? state.dotBY : state.dotAY;

  spawnFloatingCallout(px, py - 8, `-${dmg.toFixed(1)} HP`, '#fb7185');
  spawnShockwave(px, py, 52, '#fb7185', 2, 0.25);

  if (state.health <= 0) {
    endRun(false);
    return;
  }
  updateHUD();
}

function handleBoundInputPress(inputCode, preferredLane = 'ANY') {
  if (state.screen !== 'playing') return;
  const mods = getActiveModsSet();
  if (mods.has('AT')) return;

  if (!state.heldInputClaims.has(inputCode)) {
    state.heldInputClaims.set(inputCode, null);
  }

  const now = state.currentSongTime + (settings.audioOffsetMs / 1000);

  // 1. Active 540° Mashable Spinner
  if (state.activeSpinner && !state.activeSpinner.judged) {
    const sp = state.activeSpinner;
    sp.mashCount++;
    sp.currentDeg += 72;
    const isOverSpin = sp.currentDeg > 540;
    const pts = (isOverSpin ? 150 : 100) * computeScoreMultiplier();
    state.score += pts;
    audio.playHitSFX('spinner', sp.mashCount);
    spawnShockwave(sp.x, mirrorY(sp.y), 135, settings.accentColor, 3, 0.32);
    spawnParticles(sp.x, mirrorY(sp.y), 8, settings.accentColor, 70, 220, 4);
    spawnFloatingCallout(
      sp.x,
      mirrorY(sp.y) - 12,
      isOverSpin ? `OVER-SPIN +${Math.round(pts)}` : `SPIN +${Math.round(pts)}`,
      isOverSpin ? '#ffe600' : '#e9d5ff'
    );
    if (settings.screenShake) state.shakeMag = 2.8;
    updateHUD();
    return;
  }

  // 2. Find earliest unjudged hittable non-hazard target within timing window FIRST
  const windows = getTimingWindows();
  const candidates = state.nodes.filter(n => {
    if (n.judged || n.type === 'hazard' || n.type === 'spinner') return false;
    if (n.type === 'slider' && n.headHit) return false;
    const delta = now - n.time;
    return delta >= -0.22 && delta <= windows.GOOD;
  });

  // 3. If no valid target node is in range: check Spike Ball hazard first, else apply Empty-Click Micro-Damage (-2.5 HP)
  if (candidates.length === 0) {
    const hitSpike = state.nodes.find(n => !n.judged && n.type === 'hazard' && Math.abs(now - n.time) <= 0.11);
    if (hitSpike) {
      triggerHazardDetonation(hitSpike);
    } else {
      applyEmptyClickPenalty(preferredLane);
    }
    return;
  }

  candidates.sort((a, b) => {
    const timeDiff = a.time - b.time;
    if (Math.abs(timeDiff) > 0.035) return timeDiff;
    if (preferredLane !== 'ANY') {
      if (a.lane === preferredLane && b.lane !== preferredLane) return -1;
      if (b.lane === preferredLane && a.lane !== preferredLane) return 1;
    }
    return 0;
  });

  const target = candidates[0];
  processNodePress(target, now, windows, inputCode);

  // 4. In Parallel Sync Chords / Dual Counter-Sliders, a single key/click cleanly hits BOTH paired chord nodes!
  if (target.chordPartner && !target.chordPartner.judged) {
    processNodePress(target.chordPartner, now, windows, inputCode);
  }
}

function processNodePress(target, now, windows, inputCode) {
  const offsetSec = now - target.time;
  const absDiff = Math.abs(offsetSec);
  const offsetMs = offsetSec * 1000;

  if (target.type === 'slider') {
    if (absDiff <= windows.GOOD) {
      target.headHit = true;
      target.claimedByInput = inputCode;
      state.heldInputClaims.set(inputCode, target.id);
      if (!state.activeSliders.includes(target)) {
        state.activeSliders.push(target);
      }
      state.sliderSparkTimer = 0;
      audio.playHitSFX('tap');
      const wy = mirrorY(target.y);
      spawnShockwave(target.x, wy, 95, target.lane === 'LOWER' ? settings.secondaryColor : settings.sliderColor, 3);
      spawnParticles(target.x, wy, 10, target.lane === 'LOWER' ? settings.secondaryColor : settings.sliderColor, 50, 180, 4);
      setActionBanner(state.activeSliders.length > 1 ? 'HOLDING DUAL SLIDERS...' : 'HOLDING SLIDER...');
    } else {
      registerNodeJudgment(target, 'MISS', offsetMs);
    }
    return;
  }

  if (absDiff <= windows.PERFECT) {
    registerNodeJudgment(target, 'PERFECT', offsetMs);
  } else if (absDiff <= windows.GREAT) {
    registerNodeJudgment(target, 'GREAT', offsetMs);
  } else if (absDiff <= windows.GOOD) {
    registerNodeJudgment(target, 'GOOD', offsetMs);
  } else {
    registerNodeJudgment(target, 'MISS', offsetMs);
  }
}

function handleBoundInputRelease(inputCode) {
  state.heldInputClaims.delete(inputCode);
  state.lastSliderReleaseTime = state.currentSongTime;

  if (state.activeSliders.length > 0) {
    const remainingSliders = [];
    for (let i = 0; i < state.activeSliders.length; i++) {
      const sl = state.activeSliders[i];
      if (sl.judged) continue;

      // a slider is let go when the key (or button, or finger) that grabbed it is let go, even if another one is down
      const stillHeldByOwner = sl.claimedByInput && state.heldInputClaims.has(sl.claimedByInput);
      if (!stillHeldByOwner) {
        judgeSliderRelease(sl);
      } else {
        remainingSliders.push(sl);
      }
    }
    state.activeSliders = remainingSliders;
    if (state.activeSliders.length === 0) {
      audio.updateSliderHum(false, 0);
      setActionBanner('');
    } else {
      setActionBanner('HOLDING SLIDER...');
    }
  }
}

function judgeSliderRelease(sl) {
  const remaining = sl.endTime - (state.currentSongTime + settings.audioOffsetMs / 1000);
  if (remaining <= 0.14) {
    registerNodeJudgment(sl, 'PERFECT', 0);
  } else if (remaining <= 0.28) {
    registerNodeJudgment(sl, 'GREAT', -remaining * 1000);
  } else {
    registerNodeJudgment(sl, 'MISS', -remaining * 1000);
  }
}

function triggerHazardDetonation(hazard) {
  hazard.judged = true;
  hazard.judgment = 'MISS';
  hazard.hitTime = state.currentSongTime;

  const mods = getActiveModsSet();
  state.combo = 0;
  audio.comboEnergy = 0;
  state.counts.MISS++;

  if (!state.isDemo) {
    audio.playHazardOrMissSFX(true);
    const wy = mirrorY(hazard.y);
    spawnShockwave(hazard.x, wy, 175, settings.hazardColor, 4.5, 0.45);
    spawnParticles(hazard.x, wy, 26, settings.hazardColor, 90, 340, 5);
    spawnFloatingCallout(hazard.x, wy, 'SPIKE HIT! -20 HP', settings.hazardColor, 'AVOID SPIKE BALLS');

    state.hazardFlashAlpha = 0.52;
    if (settings.screenShake) state.shakeMag = 14;

    if (mods.has('SD')) {
      state.health = 0;
      endRun(false);
      return;
    }

    if (settings.mode !== 'zen' && !mods.has('NF')) {
      const penalty = mods.has('HR') ? 25 : 20;
      state.health = Math.max(0, state.health - penalty);
      if (state.health <= 0) {
        endRun(false);
        return;
      }
    }
    updateHUD();
  }
}

function updateHitErrorReadout(offsetMs, judgment) {
  const rounded = Math.round(offsetMs);
  let label = '0ms PERFECT';
  if (Math.abs(rounded) >= 2) {
    label = rounded < 0 ? `${rounded}ms EARLY` : `+${rounded}ms LATE`;
  }
  const color = judgment === 'PERFECT'
    ? settings.primaryColor
    : (judgment === 'GREAT' ? '#34d399' : (judgment === 'GOOD' ? '#fbbf24' : '#f43f5e'));

  DOM.hudHitErrorLabel.textContent = label;
  DOM.hudHitErrorLabel.style.color = color;

  const clamped = Math.max(-45, Math.min(45, offsetMs));
  const pct = 50 + (clamped / 45) * 48;
  const tick = document.createElement('div');
  tick.style.cssText = `
    position:absolute; top:0; bottom:0; width:3px; left:${pct}%;
    background:${color}; transition: opacity 1.2s ease;
  `;
  DOM.offsetTicksLayer.appendChild(tick);
  requestAnimationFrame(() => { tick.style.opacity = '0.12'; });
  while (DOM.offsetTicksLayer.children.length > 14) {
    DOM.offsetTicksLayer.removeChild(DOM.offsetTicksLayer.firstChild);
  }
}

function registerNodeJudgment(node, judgment, offsetMs) {
  if (node.judged) return;
  node.judged = true;
  node.judgment = judgment;
  node.hitTime = state.currentSongTime;

  const mods = getActiveModsSet();
  const tier = getComboTierInfo(state.combo);
  const mult = computeScoreMultiplier();

  if (!state.isDemo) {
    state.counts[judgment]++;
    if (judgment !== 'MISS') {
      state.timingOffsets.push(offsetMs);
    }
    updateHitErrorReadout(offsetMs, judgment);
  }

  const callX = node.endX || node.x;
  const callY = mirrorY(node.endY || node.y);

  if (judgment === 'MISS') {
    state.combo = 0;
    audio.comboEnergy = 0;

    if (!state.isDemo) {
      audio.playHazardOrMissSFX(false);
      spawnFloatingCallout(callX, callY, 'MISS', '#f43f5e');
      spawnShockwave(callX, callY, 75, '#f43f5e', 2.5, 0.35);
      if (settings.screenShake) state.shakeMag = 9;

      if (mods.has('SD')) {
        state.health = 0;
        endRun(false);
        return;
      }

      if (settings.mode !== 'zen' && !mods.has('NF')) {
        const drain = mods.has('HR') ? 14 : 11;
        state.health = Math.max(0, state.health - drain);
        if (state.health <= 0) {
          endRun(false);
          return;
        }
      }
    }
  } else {
    state.combo++;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    audio.comboEnergy = Math.min(1.0, state.combo / 60);

    if (!state.isDemo) {
      DOM.hudComboCard.classList.remove('combo-pop');
      void DOM.hudComboCard.offsetWidth;
      DOM.hudComboCard.classList.add('combo-pop');
    }

    let fxColor = node.lane === 'LOWER' ? settings.secondaryColor : settings.primaryColor;
    let basePts = judgment === 'PERFECT' ? 300 : (judgment === 'GREAT' ? 200 : 100);
    let bonusPts = 0;
    let label = judgment === 'PERFECT' ? 'PERFECT!!' : (judgment === 'GREAT' ? 'GREAT!' : 'GOOD');

    if (node.type === 'boost') {
      fxColor = settings.boostColor;
      bonusPts = 400;
      label = '1.32x OVERDRIVE >>';
      triggerTempoShift('boost');
      if (!state.isDemo) audio.playHitSFX('boost');
    } else if (node.type === 'slow') {
      fxColor = settings.slowColor;
      bonusPts = 350;
      label = '0.72x CHRONOS <<';
      triggerTempoShift('slow');
      if (!state.isDemo) audio.playHitSFX('slow');
    } else if (node.type === 'hopper') {
      fxColor = settings.accentColor;
      bonusPts = 350;
      state.counts.HOPPERS++;
      label = 'HOPPER LAUNCH!!';
      if (!state.isDemo) audio.playHitSFX('hopper');
    } else if (node.type === 'hopper_land') {
      fxColor = settings.accentColor;
      bonusPts = 450;
      label = 'AIR LANDING +450!!';
      if (!state.isDemo) audio.playHitSFX('hopper_land');
    } else if (node.type === 'double') {
      fxColor = settings.accentColor;
      basePts *= 1.5;
      state.health = Math.min(100, state.health + 4);
      label = 'DOUBLE 2X!!';
      if (!state.isDemo) audio.playHitSFX('double2');
    } else if (node.type === 'split' || node.type === 'merge') {
      fxColor = node.type === 'split' ? settings.secondaryColor : settings.primaryColor;
      bonusPts = 250;
      label = node.type === 'split' ? (state.isSuperDualSection ? 'SUPER DUAL SPLIT!' : 'DUAL SPLIT!') : 'STREAM MERGE!';
      if (!state.isDemo) audio.playHitSFX(node.type);
    } else if (node.type === 'slider') {
      fxColor = node.lane === 'LOWER' ? settings.secondaryColor : settings.sliderColor;
      bonusPts = 300;
      label = 'SLIDER CLEAR!';
      if (!state.isDemo) audio.playHitSFX('double2');
    } else {
      if (!state.isDemo) audio.playHitSFX('tap');
    }

    state.score += (basePts * tier.mult + bonusPts) * mult;

    const baseHeal = judgment === 'PERFECT' ? 2.4 : 1.2;
    state.health = Math.min(100, state.health + baseHeal);

    const jColor = judgment === 'PERFECT' ? fxColor : (judgment === 'GREAT' ? '#34d399' : '#fbbf24');

    if (!state.isDemo) {
      const sub = Math.abs(offsetMs) < 2 ? '' : (offsetMs < 0 ? `${Math.round(offsetMs)}ms` : `+${Math.round(offsetMs)}ms`);
      spawnFloatingCallout(callX, callY, label, jColor, sub);
      if (judgment === 'PERFECT') state.hitStopTimer = 0.012;
    }

    spawnShockwave(callX, callY, (node.type === 'double' || node.type === 'hopper' || node.type === 'boost' || node.type === 'slow') ? 165 : 115, jColor, 3.5);
    spawnParticles(callX, callY, (node.type === 'double' || node.type === 'hopper' || node.type === 'boost' || node.type === 'slow') ? 24 : 12, jColor, 65, 280, 4.4);
    if (!state.isDemo && settings.screenShake && (judgment === 'PERFECT' || node.type === 'boost' || node.type === 'hopper')) {
      state.shakeMag = 4.2;
    }
  }

  if (!state.isDemo) updateHUD();
}

// =========================================================================
// 10. SIMULATION LOOP (60-144 FPS WITH DYNAMIC TEMPO DILATION)
// =========================================================================

let lastFrameTime = performance.now();
let frameNowSec = lastFrameTime / 1000;

function updateSimulation(dt) {
  audio.beatPulse = Math.max(0, audio.beatPulse - dt * 3.2);
  state.shakeMag = Math.max(0, state.shakeMag - dt * 40);
  state.hazardFlashAlpha = Math.max(0, state.hazardFlashAlpha - dt * 1.4);
  if (state.hitStopTimer > 0) state.hitStopTimer = Math.max(0, state.hitStopTimer - dt);

  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = particlePool[i];
    if (!p.active) continue;
    p.life += dt;
    if (p.life >= p.maxLife) p.active = false;
    else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
    }
  }

  for (let i = 0; i < MAX_SHOCKWAVES; i++) {
    const s = shockwavePool[i];
    if (!s.active) continue;
    s.life += dt;
    if (s.life >= s.maxLife) s.active = false;
    else {
      const ease = 1 - Math.pow(1 - s.life / s.maxLife, 3);
      s.radius = 12 + (s.maxRadius - 12) * ease;
    }
  }

  for (let i = 0; i < MAX_FLOATS; i++) {
    const f = floatPool[i];
    if (!f.active) continue;
    f.life += dt;
    if (f.life >= f.maxLife) f.active = false;
    else f.y -= 34 * dt;
  }

  if (state.screen === 'paused' || state.screen === 'results') return;

  // Smoothly ease temporary Speed Booster (1.32x) or Slow Pad (0.72x) tempo multiplier
  state.tempoShiftCurrentMult += (state.tempoShiftTargetMult - state.tempoShiftCurrentMult) * (1 - Math.exp(-8.5 * dt));
  state.liveBpm = state.baseBpm * state.tempoShiftCurrentMult;

  const scaledDt = dt * state.tempoShiftCurrentMult;
  state.currentSongTime += scaledDt;

  if (state.tempoShiftType !== null) {
    const beatsElapsed = scaledDt * (state.baseBpm / 60);
    state.tempoShiftBeatsLeft -= beatsElapsed;
    if (state.tempoShiftBeatsLeft <= 0) {
      state.tempoShiftType = null;
      state.tempoShiftTargetMult = 1.0;
      state.tempoShiftBeatsLeft = 0;
    }
  }

  if (state.screen === 'playing') {
    audio.setDynamicTempoState(state.liveBpm, state.tempoShiftCurrentMult);
    audio.updateScheduler(state.currentSongTime, state.tempoShiftCurrentMult, frameNowSec);

    // Survival Mode continuous passive integrity drain
    const mods = getActiveModsSet();
    if (settings.mode === 'survival' && !mods.has('NF') && !mods.has('AT') && state.currentSongTime > 0.5) {
      state.health = Math.max(0, state.health - dt * 2.2);
      if (state.health <= 0) {
        endRun(false);
        return;
      }
    }
  }

  // Countdown timer when timerSeconds > 0
  if (!state.isDemo && settings.timerSeconds > 0 && state.currentSongTime > 0) {
    state.remainingSeconds = Math.max(0, state.remainingSeconds - dt);
    if (state.remainingSeconds <= 15 && state.remainingSeconds > 0) {
      DOM.hudTimerText.classList.add('timer-urgent');
    }
    if (state.remainingSeconds <= 0) {
      endRun(true);
      return;
    }
  }

  ensureStreamAhead(56);

  while (state.waypoints.length > 4 && state.waypoints[1].time < state.currentSongTime - 3.2) {
    state.waypoints.shift();
  }
  while (state.nodes.length > 0 && state.nodes[0].judged && (state.currentSongTime - (state.nodes[0].hitTime || state.nodes[0].endTime)) > 1.5) {
    state.nodes.shift();
  }

  // Interpolate Traveler Dot(s) along Waypoints
  let prevW = state.waypoints[0];
  let nextW = state.waypoints[1] || prevW;
  for (let i = 0; i < state.waypoints.length - 1; i++) {
    if (state.currentSongTime >= state.waypoints[i].time && state.currentSongTime <= state.waypoints[i + 1].time) {
      prevW = state.waypoints[i];
      nextW = state.waypoints[i + 1];
      break;
    }
  }

  let centerX = prevW.x;
  let centerY = prevW.y;
  let heading = prevW.angle;
  let desiredSpreadA = prevW.dualSpreadA || 0;
  let desiredSpreadB = prevW.dualSpreadB || 0;

  let rawDotAX = centerX;
  let rawDotAY = centerY;
  let rawDotBX = centerX;
  let rawDotBY = centerY;
  let customPosA = false;
  let customPosB = false;

  if (nextW && nextW.time > prevW.time) {
    const t = Math.max(0, Math.min(1, (state.currentSongTime - prevW.time) / (nextW.time - prevW.time)));
    heading = prevW.angle + (nextW.angle - prevW.angle) * t;
    const st = smoothstep(0, 1, t);
    desiredSpreadA = (prevW.dualSpreadA || 0) + ((nextW.dualSpreadA || 0) - (prevW.dualSpreadA || 0)) * st;
    desiredSpreadB = (prevW.dualSpreadB || 0) + ((nextW.dualSpreadB || 0) - (prevW.dualSpreadB || 0)) * st;

    if (nextW.isSpinnerHold) {
      centerX = nextW.x;
      centerY = nextW.y;
    } else {
      centerX = prevW.x + (nextW.x - prevW.x) * t;
      centerY = prevW.y + (nextW.y - prevW.y) * t;
    }

    if (nextW.sliderDataA) {
      const ptA = sampleBezierArcLength(nextW.sliderDataA, t);
      rawDotAX = ptA.x;
      rawDotAY = ptA.y;
      customPosA = true;
    } else if (nextW.hopArcA) {
      const arc = nextW.hopArcA;
      const mt = 1 - t;
      rawDotAX = mt * mt * arc.p0x + 2 * mt * t * arc.cx + t * t * arc.p2x;
      rawDotAY = mt * mt * arc.p0y + 2 * mt * t * arc.cy + t * t * arc.p2y;
      customPosA = true;
    }

    if (nextW.sliderDataB) {
      const ptB = sampleBezierArcLength(nextW.sliderDataB, t);
      rawDotBX = ptB.x;
      rawDotBY = ptB.y;
      customPosB = true;
    } else if (nextW.hopArcB) {
      const arc = nextW.hopArcB;
      const mt = 1 - t;
      rawDotBX = mt * mt * arc.p0x + 2 * mt * t * arc.cx + t * t * arc.p2x;
      rawDotBY = mt * mt * arc.p0y + 2 * mt * t * arc.cy + t * t * arc.p2y;
      customPosB = true;
    }
  }

  const isDualActive = Math.abs(desiredSpreadA - desiredSpreadB) > 4 || customPosB;
  const transitionRate = (!state.isDemo && getActiveModsSet().has('SDU')) ? 18 : 14;
  state.currentSpread += ((isDualActive ? 1 : 0) - state.currentSpread) * (1 - Math.exp(-transitionRate * dt));

  const perpX = Math.sin(heading);
  const perpY = -Math.cos(heading);

  if (!customPosA) {
    rawDotAX = centerX + perpX * desiredSpreadA;
    rawDotAY = centerY + perpY * desiredSpreadA;
  }
  if (!customPosB) {
    rawDotBX = centerX + perpX * desiredSpreadB;
    rawDotBY = centerY + perpY * desiredSpreadB;
  }

  state.dotAX = rawDotAX;
  state.dotAY = mirrorY(rawDotAY);
  state.dotBX = rawDotBX;
  state.dotBY = mirrorY(rawDotBY);

  const maxTrail = settings.trailLength || 26;
  state.dotAHistory.push({ x: state.dotAX, y: state.dotAY });
  while (state.dotAHistory.length > maxTrail) state.dotAHistory.shift();

  if (state.currentSpread > 0.08) {
    state.dotBHistory.push({ x: state.dotBX, y: state.dotBY });
    while (state.dotBHistory.length > maxTrail) state.dotBHistory.shift();
  } else {
    state.dotBHistory.length = 0;
  }

  const mods = getActiveModsSet();
  const isAuto = state.isDemo || mods.has('AT');
  const windows = getTimingWindows();

  // Active Hold Sliders Continuous Sparks & Hum
  if (state.activeSliders.length > 0) {
    let maxProgress = 0;
    const stillActive = [];
    for (let i = 0; i < state.activeSliders.length; i++) {
      const sl = state.activeSliders[i];
      if (sl.judged) continue;
      const prog = Math.max(0, Math.min(1, (state.currentSongTime - sl.time) / Math.max(0.01, sl.duration)));
      if (prog > maxProgress) maxProgress = prog;

      if (state.currentSongTime >= sl.endTime) {
        registerNodeJudgment(sl, 'PERFECT', 0);
      } else if (!isAuto && !(sl.claimedByInput && state.heldInputClaims.has(sl.claimedByInput))) {
        // its key is no longer held (a pause, or the tab lost focus and the key-up never came)
        judgeSliderRelease(sl);
      } else {
        stillActive.push(sl);
      }
    }
    state.activeSliders = stillActive;

    if (state.activeSliders.length > 0) {
      if (!state.isDemo) {
        audio.updateSliderHum(true, maxProgress, state.activeSliders.length > 1);
      }
      state.sliderSparkTimer += dt;
      if (state.sliderSparkTimer >= 0.045) {
        state.sliderSparkTimer = 0;
        for (let i = 0; i < state.activeSliders.length; i++) {
          const sl = state.activeSliders[i];
          state.score += 18 * computeScoreMultiplier();
          const sparkX = sl.lane === 'LOWER' ? state.dotBX : state.dotAX;
          const sparkY = sl.lane === 'LOWER' ? state.dotBY : state.dotAY;
          const sCol = sl.lane === 'LOWER' ? settings.secondaryColor : settings.sliderColor;
          spawnParticles(sparkX, sparkY, 2, sCol, 30, 110, 3.6);
        }
      }
    } else {
      audio.updateSliderHum(false, 0);
      setActionBanner('');
    }
  }

  if (state.screen === 'results') return;

  // Active 540° Mashable Spinner Lifecycle
  if (!state.activeSpinner) {
    const enteredSpinner = state.nodes.find(n => !n.judged && n.type === 'spinner' && state.currentSongTime >= n.time && state.currentSongTime <= n.endTime);
    if (enteredSpinner) {
      state.activeSpinner = enteredSpinner;
      if (!state.isDemo) setActionBanner('MASH HIT KEYS / CLICK TO SPIN 540°!');
    }
  } else {
    const sp = state.activeSpinner;
    if (isAuto) {
      const elapsed = Math.max(0, state.currentSongTime - sp.time);
      sp.currentDeg = Math.min(540, (elapsed / Math.max(0.01, sp.duration)) * 540);
    }
    if (state.currentSongTime >= sp.endTime && !sp.judged) {
      state.activeSpinner = null;
      if (!state.isDemo) setActionBanner('');
      const cleared = sp.currentDeg >= 360 || isAuto;
      if (cleared) {
        const full540 = sp.currentDeg >= 540 || isAuto;
        const bonus = (full540 ? 1200 : 600) * computeScoreMultiplier();
        state.score += bonus;
        state.health = Math.min(100, state.health + 8);
        if (!state.isDemo) {
          audio.playHitSFX('heavy');
          spawnFloatingCallout(
            sp.x, mirrorY(sp.y),
            full540 ? 'SPINNER CLEARED! +1200' : 'SPINNER BONUS! +600',
            settings.accentColor
          );
        }
        spawnShockwave(sp.x, mirrorY(sp.y), 185, settings.accentColor, 4, 0.48);
        spawnParticles(sp.x, mirrorY(sp.y), 24, settings.accentColor, 80, 300, 4.8);
        registerNodeJudgment(sp, full540 ? 'PERFECT' : 'GREAT', 0);
      } else {
        registerNodeJudgment(sp, 'GOOD', 0);
      }
    }
  }

  // Burst announcements, Auto-Pilot, Spike Dodges & Late Misses
  for (let i = 0; i < state.nodes.length; i++) {
    if (state.screen === 'results') return;   // a miss just ended the run
    const n = state.nodes[i];

    if (n.burstBanner && Math.abs(state.currentSongTime - n.time) < 0.25) {
      state.activeBurstLabel = n.burstBanner;
      state.activeBurstEndTime = state.currentSongTime + 2.4;
    }

    if (n.judged || state.activeSliders.includes(n) || n === state.activeSpinner) continue;

    if (n.type === 'hazard') {
      if (state.currentSongTime > n.time + 0.12) {
        n.judged = true;
        n.judgment = 'DODGED';
        n.hitTime = state.currentSongTime;
        state.counts.DODGED++;
        const dodgePts = 150 * computeScoreMultiplier();
        state.score += dodgePts;
        if (!state.isDemo) {
          audio.playHitSFX('dodge');
          spawnFloatingCallout(n.x, mirrorY(n.y), '+150 DODGE', '#34d399');
        }
      }
      continue;
    }

    if (isAuto && state.currentSongTime >= n.time) {
      if (n.type === 'slider') {
        n.headHit = true;
        if (!state.activeSliders.includes(n)) state.activeSliders.push(n);
      } else if (n.type !== 'spinner') {
        registerNodeJudgment(n, 'PERFECT', 0);
      }
    } else if (!isAuto && state.currentSongTime > n.time + windows.GOOD) {
      registerNodeJudgment(n, 'MISS', (state.currentSongTime - n.time) * 1000);
    }
  }

  // Smooth Camera Tracking
  const nextNode = state.nodes.find(n => !n.judged && n.type !== 'hazard');
  const worldCenterY = mirrorY(centerY);
  const nextWorldY = nextNode ? mirrorY(nextNode.y) : worldCenterY;
  const desiredCamX = nextNode ? (centerX * 0.74 + nextNode.x * 0.26) : centerX;
  const desiredCamY = nextNode ? (worldCenterY * 0.74 + nextWorldY * 0.26) : worldCenterY;
  const camLerp = 1 - Math.exp(-8.0 * dt);
  state.camX += (desiredCamX - state.camX) * camLerp;
  state.camY += (desiredCamY - state.camY) * camLerp;

  // Zoomed-out world camera (0.78x desktop / 0.66x mobile) + hit-stop & Tempo Shift zoom feel
  const baseZoom = viewportWidth < 640 ? 0.66 : 0.78;
  const dualZoom = state.currentSpread > 0.15 ? 0.90 : 1.0;
  const wideZigZoom = nextW && nextW.isWideZig ? 0.90 : 1.0;
  const tempoZoom = state.tempoShiftType === 'boost' ? 0.94 : (state.tempoShiftType === 'slow' ? 1.05 : 1.0);
  const hitPulse = state.hitStopTimer > 0 ? 0.014 : 0;
  const desiredZoom = baseZoom * dualZoom * wideZigZoom * tempoZoom + audio.beatPulse * 0.015 + hitPulse;
  state.camZoom += (desiredZoom - state.camZoom) * (1 - Math.exp(-9 * dt));

  if (!state.isDemo) {
    updateHUD();
  }
}

// =========================================================================
// 11. HIGH-FPS CANVAS RENDERER (LOW-END DEVICE SAFE + DUAL FLASHLIGHT)
// =========================================================================

function renderScene() {
  const mods = getActiveModsSet();
  const radius = getCircleRadius();

  ctx.save();
  ctx.scale(dpr, dpr);

  // 1. Pre-rendered Offscreen Classic Geometric Grid
  ctx.drawImage(bgCacheCanvas, 0, 0, viewportWidth, viewportHeight);

  if (audio.beatPulse > 0.02) {
    ctx.fillStyle = settings.primaryColor;
    ctx.globalAlpha = audio.beatPulse * 0.035;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
    ctx.globalAlpha = 1;
  }

  // Tempo Shift Peripheral Atmosphere
  if (state.tempoShiftType === 'boost') {
    ctx.save();
    ctx.strokeStyle = settings.boostColor;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    const tNow = performance.now() * 0.012;
    ctx.beginPath();
    for (let s = 0; s < 14; s++) {
      const ang = (s / 14) * Math.PI * 2;
      const r1 = Math.max(viewportWidth, viewportHeight) * (0.36 + ((tNow + s * 0.3) % 1) * 0.25);
      const r2 = r1 + 65;
      ctx.moveTo(viewportWidth * 0.5 + Math.cos(ang) * r1, viewportHeight * 0.5 + Math.sin(ang) * r1);
      ctx.lineTo(viewportWidth * 0.5 + Math.cos(ang) * r2, viewportHeight * 0.5 + Math.sin(ang) * r2);
    }
    ctx.stroke();
    ctx.restore();
  } else if (state.tempoShiftType === 'slow') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
  }

  // 2. World Camera Space
  ctx.save();
  const shakeX = state.shakeMag > 0 ? (Math.random() * 2 - 1) * state.shakeMag : 0;
  const shakeY = state.shakeMag > 0 ? (Math.random() * 2 - 1) * state.shakeMag : 0;

  ctx.translate(viewportWidth * 0.5 + shakeX, viewportHeight * 0.5 + shakeY);
  ctx.scale(state.camZoom, state.camZoom);
  ctx.translate(-state.camX, -state.camY);

  // 3. Path, Wide Zig-Zag Laser Lines & Parabolic Hopper Arc Guides
  drawPathGuides();

  // 4. Shockwaves
  for (let i = 0; i < MAX_SHOCKWAVES; i++) {
    const s = shockwavePool[i];
    if (!s.active) continue;
    const alpha = Math.max(0, 1 - s.life / s.maxLife);
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = alpha * 0.75;
    ctx.lineWidth = s.lineWidth * alpha;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 5. All Stream Nodes
  drawNodes(radius, mods);

  // 6. Pooled Particles with Cached Radial Glow Sprites
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = particlePool[i];
    if (!p.active) continue;
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    const sprite = createGlowSprite(p.color);
    const drawSize = p.size * 4.5 * alpha;
    ctx.globalAlpha = alpha * 0.9;
    ctx.drawImage(sprite, p.x - drawSize * 0.5, p.y - drawSize * 0.5, drawSize, drawSize);
  }
  ctx.globalAlpha = 1;

  // 7. Traveler Dot(s), Trails & Super Dual Lane Key Hints
  drawTravelerDots(mods);

  // 8. Floating Judgment Callouts
  drawFloatingCallouts();

  ctx.restore(); // End World Camera Space

  // 9. Flashlight Mod Spotlight Overlay (Centered on Midpoint between Dual Dots in Dual Mode!)
  if (!state.isDemo && mods.has('FL')) {
    const isDual = state.currentSpread > 0.08;
    const worldSpotX = isDual ? (state.dotAX + state.dotBX) * 0.5 : state.dotAX;
    const worldSpotY = isDual ? (state.dotAY + state.dotBY) * 0.5 : state.dotAY;

    const screenX = (worldSpotX - state.camX) * state.camZoom + viewportWidth * 0.5;
    const screenY = (worldSpotY - state.camY) * state.camZoom + viewportHeight * 0.5;

    const baseSpotR = Math.min(viewportWidth, viewportHeight) * 0.24;
    const dualBonusR = isDual ? (Math.hypot(state.dotAX - state.dotBX, state.dotAY - state.dotBY) * state.camZoom * 0.36) : 0;
    const spotR = baseSpotR + dualBonusR;

    const grad = ctx.createRadialGradient(screenX, screenY, spotR * 0.44, screenX, screenY, spotR * 1.18);
    grad.addColorStop(0, 'rgba(3, 5, 12, 0)');
    grad.addColorStop(0.75, 'rgba(3, 5, 12, 0.92)');
    grad.addColorStop(1, 'rgba(3, 5, 12, 0.99)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
  }

  // 10. Hazard Detonation Red Flash
  if (state.hazardFlashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 42, 95, ${state.hazardFlashAlpha})`;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
  }

  ctx.restore();
}

function drawHopArcDashed(arc, color) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(arc.p0x, mirrorY(arc.p0y));
  ctx.quadraticCurveTo(
    arc.cx, mirrorY(arc.cy),
    arc.p2x, mirrorY(arc.p2y)
  );
  ctx.strokeStyle = color;
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.62;
  ctx.stroke();
  ctx.restore();
}

function drawPathGuides() {
  if (state.waypoints.length < 2) return;

  for (let i = 0; i < state.waypoints.length - 1; i++) {
    const a = state.waypoints[i];
    const b = state.waypoints[i + 1];
    if (b.time < state.currentSongTime - 0.5) continue;

    if (b.hopArcA || b.hopArcB) {
      if (b.hopArcA) drawHopArcDashed(b.hopArcA, settings.accentColor);
      if (b.hopArcB) drawHopArcDashed(b.hopArcB, settings.secondaryColor);
      continue;
    }

    const spreadA0 = a.dualSpreadA || 0;
    const spreadB0 = a.dualSpreadB || 0;
    const spreadA1 = b.dualSpreadA || 0;
    const spreadB1 = b.dualSpreadB || 0;
    const isDual = Math.abs(spreadA0 - spreadB0) > 2 || Math.abs(spreadA1 - spreadB1) > 2;

    if (!isDual) {
      if (b.sliderDataA) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, mirrorY(a.y));
      ctx.lineTo(b.x, mirrorY(b.y));
      if (b.isWideZig) {
        ctx.strokeStyle = settings.accentColor;
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = 0.52;
      } else {
        ctx.strokeStyle = settings.primaryColor;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.30;
      }
      ctx.stroke();
    } else {
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.30;
      const perpAX = Math.sin(a.angle), perpAY = -Math.cos(a.angle);
      const perpBX = Math.sin(b.angle), perpBY = -Math.cos(b.angle);

      if (!b.sliderDataA) {
        ctx.beginPath();
        ctx.moveTo(a.x + perpAX * spreadA0, mirrorY(a.y + perpAY * spreadA0));
        ctx.lineTo(b.x + perpBX * spreadA1, mirrorY(b.y + perpBY * spreadA1));
        ctx.strokeStyle = settings.primaryColor;
        ctx.stroke();
      }

      if (!b.sliderDataB) {
        ctx.beginPath();
        ctx.moveTo(a.x + perpAX * spreadB0, mirrorY(a.y + perpAY * spreadB0));
        ctx.lineTo(b.x + perpBX * spreadB1, mirrorY(b.y + perpBY * spreadB1));
        ctx.strokeStyle = settings.secondaryColor;
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawNodes(baseRadius, mods) {
  const beatDur = 60 / state.baseBpm;
  const approachLead = beatDur * 2.75;
  const hiddenActive = !state.isDemo && mods.has('HD');

  for (let i = state.nodes.length - 1; i >= 0; i--) {
    const n = state.nodes[i];
    const timeUntil = n.time - state.currentSongTime;

    if (timeUntil > approachLead * 1.55) continue;

    let alpha = Math.min(1, Math.max(0, (approachLead * 1.55 - timeUntil) / (beatDur * 0.45)));
    if (n.judged) {
      const age = state.currentSongTime - (n.hitTime || n.endTime);
      alpha *= Math.max(0, 1 - age * 4.0);
    }

    if (hiddenActive && !n.judged && n.type !== 'hazard' && timeUntil < beatDur * 0.85) {
      alpha *= Math.max(0, (timeUntil - beatDur * 0.2) / (beatDur * 0.65));
    }

    if (alpha <= 0.01) continue;

    const ny = mirrorY(n.y);
    const nEndY = mirrorY(n.endY);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (n.burstBanner && !n.judged) {
      drawCrispText(
        ctx,
        `★ ${n.burstBanner}`,
        n.x,
        ny - baseRadius - 22,
        'bold 11px monospace',
        settings.accentColor,
        'center',
        'middle',
        'rgba(6, 8, 17, 0.88)'
      );
    }

    // 1. SPEED BOOSTER & SLOW PAD
    if (n.type === 'boost' || n.type === 'slow') {
      const isBoost = n.type === 'boost';
      const padColor = isBoost ? settings.boostColor : settings.slowColor;
      const r = baseRadius * 1.15;

      const sprite = createGlowSprite(padColor);
      const gDim = r * 3.5;
      ctx.globalAlpha = alpha * 0.45;
      ctx.drawImage(sprite, n.x - gDim * 0.5, ny - gDim * 0.5, gDim, gDim);
      ctx.globalAlpha = alpha;

      ctx.beginPath();
      ctx.arc(n.x, ny, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(7, 10, 22, 0.90)';
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = padColor;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const dir = isBoost ? 1 : -1;
      ctx.beginPath();
      for (const offset of [-5, 4]) {
        const cx = n.x + offset * dir;
        ctx.moveTo(cx - 5 * dir, ny - 6);
        ctx.lineTo(cx + 3 * dir, ny);
        ctx.lineTo(cx - 5 * dir, ny + 6);
      }
      ctx.stroke();

      if (!n.judged) {
        drawCrispText(
          ctx,
          isBoost ? 'BOOST' : 'SLOW',
          n.x,
          ny + r + 14,
          'bold 10px monospace',
          padColor,
          'center',
          'middle',
          'rgba(6, 8, 17, 0.88)'
        );
        if (!hiddenActive) {
          drawApproachRing(n.x, ny, r, padColor, timeUntil, approachLead, alpha);
        }
      }

      ctx.restore();
      continue;
    }

    // 2. SPIKE BALL HAZARD
    if (n.type === 'hazard') {
      const hColor = settings.hazardColor;
      const r = baseRadius * 0.95;
      const rot = performance.now() * 0.0028;

      const sprite = createGlowSprite(hColor);
      const gDim = r * 3.4;
      ctx.globalAlpha = alpha * 0.42;
      ctx.drawImage(sprite, n.x - gDim * 0.5, ny - gDim * 0.5, gDim, gDim);
      ctx.globalAlpha = alpha;

      ctx.save();
      ctx.beginPath();
      ctx.arc(n.x, ny, r + 9, rot, rot + Math.PI * 2);
      ctx.strokeStyle = hColor;
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const spikes = 10;
      ctx.beginPath();
      for (let s = 0; s < spikes * 2; s++) {
        const ang = rot + (s * Math.PI) / spikes;
        const rad = s % 2 === 0 ? r + 6 : r * 0.78;
        const px = n.x + Math.cos(ang) * rad;
        const py = ny + Math.sin(ang) * rad;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(28, 6, 14, 0.94)';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = hColor;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(n.x - 6, ny - 6);
      ctx.lineTo(n.x + 6, ny + 6);
      ctx.moveTo(n.x + 6, ny - 6);
      ctx.lineTo(n.x - 6, ny + 6);
      ctx.stroke();

      if (!n.judged) {
        drawCrispText(
          ctx,
          'AVOID',
          n.x,
          ny + r + 15,
          'bold 9px monospace',
          hColor,
          'center',
          'middle',
          'rgba(6, 8, 17, 0.88)'
        );
      }

      ctx.restore();
      continue;
    }

    // 3. 540° MASHABLE SPINNER
    if (n.type === 'spinner') {
      const spColor = settings.accentColor;
      const r = baseRadius * 2.15;
      const spinRad = (n.currentDeg * Math.PI) / 180;

      const sprite = createGlowSprite(spColor);
      const gDim = r * 2.8;
      ctx.globalAlpha = alpha * 0.34;
      ctx.drawImage(sprite, n.x - gDim * 0.5, ny - gDim * 0.5, gDim, gDim);
      ctx.globalAlpha = alpha;

      let timeFrac = 1.0;
      if (state.currentSongTime >= n.time) {
        timeFrac = Math.max(0, Math.min(1, (n.endTime - state.currentSongTime) / Math.max(0.01, n.duration)));
      }

      ctx.beginPath();
      ctx.arc(n.x, ny, r + 11, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 5;
      ctx.stroke();

      if (timeFrac > 0.005) {
        ctx.beginPath();
        ctx.arc(n.x, ny, r + 11, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * timeFrac);
        ctx.strokeStyle = timeFrac < 0.28 ? '#fb7185' : spColor;
        ctx.lineCap = 'round';
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(n.x, ny, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(7, 10, 22, 0.88)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = spColor;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let b = 0; b < 4; b++) {
        const ang = spinRad + (b * Math.PI) / 2;
        ctx.moveTo(n.x + Math.cos(ang) * 10, ny + Math.sin(ang) * 10);
        ctx.lineTo(n.x + Math.cos(ang) * (r - 6), ny + Math.sin(ang) * (r - 6));
      }
      ctx.stroke();

      if (!n.judged) {
        drawCrispText(
          ctx,
          'MASH!',
          n.x,
          ny,
          'bold 11px monospace',
          '#ffffff',
          'center',
          'middle',
          'rgba(6, 8, 17, 0.85)'
        );
        if (!hiddenActive && timeUntil > 0) {
          drawApproachRing(n.x, ny, r, spColor, timeUntil, approachLead, alpha);
        }
      }

      ctx.restore();
      continue;
    }

    // 4. 100-SAMPLE CUBIC BEZIER HOLD SLIDER
    if (n.type === 'slider' && n.sliderData) {
      const slColor = n.lane === 'LOWER' ? settings.secondaryColor : settings.sliderColor;
      const pts = n.sliderData.pts;

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, mirrorY(pts[0].y));
      for (let s = 1; s <= SLIDER_SAMPLES; s += 2) {
        ctx.lineTo(pts[s].x, mirrorY(pts[s].y));
      }
      ctx.strokeStyle = slColor;
      ctx.globalAlpha = alpha * 0.36;
      ctx.lineWidth = baseRadius * 1.72;
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.92;
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(n.endX, nEndY, baseRadius * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(7, 10, 22, 0.90)';
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = slColor;
      ctx.stroke();

      drawCircleReticle(n.x, ny, baseRadius, slColor, true, n.judged ? '' : String(n.beatNum || 'H'));
      if (!n.judged && !n.headHit && !hiddenActive) {
        drawApproachRing(n.x, ny, baseRadius, slColor, timeUntil, approachLead, alpha);
      }

      ctx.restore();
      continue;
    }

    // 5. HOPPER CIRCLE & ELEVATED HOPPER LANDING NODE
    if (n.type === 'hopper' || n.type === 'hopper_land') {
      if (n.chordPartner && n.lane === 'UPPER' && !n.judged) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(n.x, ny);
        ctx.lineTo(n.chordPartner.x, mirrorY(n.chordPartner.y));
        ctx.strokeStyle = '#ffffff';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = alpha * 0.50;
        ctx.stroke();
        ctx.restore();
      }

      const hopColor = n.lane === 'LOWER' ? settings.secondaryColor : settings.accentColor;
      const r = baseRadius * 1.08;
      drawCircleReticle(n.x, ny, r, hopColor, true, n.judged ? '' : (n.type === 'hopper' ? 'HOP' : 'AIR'));
      if (!n.judged && !hiddenActive) {
        drawApproachRing(n.x, ny, r, hopColor, timeUntil, approachLead, alpha);
      }
      ctx.restore();
      continue;
    }

    // 6. DUAL CHORD TETHER & PING-PONG CONNECTOR LINES
    if (n.chordPartner && n.lane === 'UPPER' && !n.judged) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(n.x, ny);
      ctx.lineTo(n.chordPartner.x, mirrorY(n.chordPartner.y));
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = alpha * 0.56;
      ctx.stroke();
      ctx.restore();
    }

    if (n.pingPongNext && !n.judged) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(n.x, ny);
      ctx.lineTo(n.pingPongNext.x, mirrorY(n.pingPongNext.y));
      ctx.strokeStyle = settings.accentColor;
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 2;
      ctx.globalAlpha = alpha * 0.44;
      ctx.stroke();
      ctx.restore();
    }

    // 7. TAP, DOUBLE TAP, SPLIT & MERGE CIRCLES
    let color = n.lane === 'LOWER' ? settings.secondaryColor : settings.primaryColor;
    let r = baseRadius;
    let badge = n.beatNum ? String(n.beatNum) : '';
    let doubleRing = false;

    if (n.type === 'double') {
      color = n.lane === 'LOWER' ? settings.secondaryColor : settings.accentColor;
      r = baseRadius * 1.18;
      badge = '2X';
      doubleRing = true;
    } else if (n.type === 'split') {
      color = settings.secondaryColor;
      r = baseRadius * 1.24;
      badge = 'SPLIT';
      doubleRing = true;
    } else if (n.type === 'merge') {
      color = settings.primaryColor;
      r = baseRadius * 1.24;
      badge = 'MERGE';
      doubleRing = true;
    }

    drawCircleReticle(n.x, ny, r, color, doubleRing, n.judged ? '' : badge);

    if (!n.judged && !hiddenActive) {
      drawApproachRing(n.x, ny, r, color, timeUntil, approachLead, alpha);
    }

    ctx.restore();
  }
}

function drawCircleReticle(x, y, r, color, doubleRing, badge) {
  const sprite = createGlowSprite(color);
  const glowDim = r * 3.2;
  ctx.globalAlpha *= 0.36;
  ctx.drawImage(sprite, x - glowDim * 0.5, y - glowDim * 0.5, glowDim, glowDim);
  ctx.globalAlpha /= 0.36;

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(7, 10, 22, 0.86)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.stroke();

  if (doubleRing) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  if (badge) {
    const fontStr = badge.length > 3 ? 'bold 9px monospace' : 'bold 11px monospace';
    drawCrispText(ctx, badge, x, y, fontStr, '#ffffff', 'center', 'middle');
  }
}

function drawApproachRing(x, y, r, color, timeUntil, approachLead, baseAlpha) {
  if (timeUntil <= 0 || timeUntil > approachLead) return;
  const ratio = timeUntil / approachLead;
  const appR = r + ratio * (r * 2.15);
  ctx.beginPath();
  ctx.arc(x, y, appR, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.globalAlpha = baseAlpha * (1 - ratio * 0.55) * 0.88;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.globalAlpha = baseAlpha;
}

function drawTravelerDots(mods) {
  const isDual = state.currentSpread > 0.08;
  const showSuperDualKeyHints = !state.isDemo && mods.has('SDU') && isDual;

  drawSingleTravelerDot(
    state.dotAX,
    state.dotAY,
    state.dotAHistory,
    settings.primaryColor,
    showSuperDualKeyHints ? `[${formatKeyCode(settings.keybinds.primary)} / L-CLK]` : ''
  );

  if (isDual) {
    drawSingleTravelerDot(
      state.dotBX,
      state.dotBY,
      state.dotBHistory,
      settings.secondaryColor,
      showSuperDualKeyHints ? `[${formatKeyCode(settings.keybinds.secondary)} / R-CLK]` : ''
    );
  }
}

function drawSingleTravelerDot(dx, dy, hist, color, laneKeyTag = '') {
  if (hist.length > 1) {
    ctx.lineCap = 'round';
    for (let i = 1; i < hist.length; i++) {
      const t = i / hist.length;
      ctx.beginPath();
      ctx.moveTo(hist[i - 1].x, hist[i - 1].y);
      ctx.lineTo(hist[i].x, hist[i].y);
      ctx.strokeStyle = color;
      ctx.globalAlpha = t * 0.68;
      ctx.lineWidth = t * 11;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const sprite = createGlowSprite(color);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(sprite, dx - 28, dy - 28, 56, 56);
  ctx.globalAlpha = 1;

  ctx.beginPath();
  ctx.arc(dx, dy, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  if (laneKeyTag) {
    drawCrispText(
      ctx,
      laneKeyTag,
      dx,
      dy - 22,
      'bold 10px monospace',
      color,
      'center',
      'middle',
      'rgba(6, 8, 17, 0.90)'
    );
  }
}

function drawFloatingCallouts() {
  for (let i = 0; i < MAX_FLOATS; i++) {
    const f = floatPool[i];
    if (!f.active) continue;
    const t = f.life / f.maxLife;
    const alpha = t < 0.7 ? 1 : (1 - (t - 0.7) / 0.3);
    ctx.globalAlpha = Math.max(0, alpha);
    drawCrispText(
      ctx,
      f.text,
      f.x,
      f.y,
      'bold 13px sans-serif',
      f.color,
      'center',
      'middle',
      'rgba(6, 8, 17, 0.88)'
    );
    if (f.subtext) {
      drawCrispText(
        ctx,
        f.subtext,
        f.x,
        f.y + 18,
        'bold 10px monospace',
        '#e2e8f0',
        'center',
        'middle',
        'rgba(6, 8, 17, 0.82)'
      );
    }
  }
  ctx.globalAlpha = 1;
}

function mainLoop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;
  frameNowSec = now / 1000;
  updateSimulation(dt);
  renderScene();
  requestAnimationFrame(mainLoop);
}

// =========================================================================
// 12. DIRTY-FLAGGED HUD & MENU UI CONTROLLERS
// =========================================================================

function setActionBanner(text) {
  if (hudCache.actionText === text) return;
  hudCache.actionText = text;
  if (!text) {
    DOM.hudActionBanner.classList.add('hidden');
  } else {
    DOM.hudActionBanner.textContent = text;
    DOM.hudActionBanner.classList.remove('hidden');
  }
}

function updateHUD(force = false) {
  const scoreStr = Math.round(state.score).toLocaleString().padStart(6, '0');
  if (force || hudCache.score !== scoreStr) {
    hudCache.score = scoreStr;
    DOM.hudScore.textContent = scoreStr;
  }

  const multStr = `${computeScoreMultiplier().toFixed(2)}x`;
  if (force || hudCache.mult !== multStr) {
    hudCache.mult = multStr;
    DOM.hudMultiplier.textContent = multStr;
  }

  const accStr = `${calculateAccuracy().toFixed(2)}%`;
  if (force || hudCache.acc !== accStr) {
    hudCache.acc = accStr;
    DOM.hudAccuracy.textContent = accStr;
  }

  const comboStr = `${state.combo}x`;
  if (force || hudCache.combo !== comboStr) {
    hudCache.combo = comboStr;
    DOM.hudCombo.textContent = comboStr;
  }

  const tier = getComboTierInfo(state.combo);
  if (force || hudCache.tier !== tier.label) {
    hudCache.tier = tier.label;
    DOM.hudComboTier.textContent = tier.label;
    DOM.hudComboTier.style.color = tier.color;
  }

  const healthPct = `${Math.round(state.health)}%`;
  if (force || hudCache.health !== healthPct) {
    hudCache.health = healthPct;
    DOM.hudHealthBar.style.width = healthPct;
  }

  const roundedLive = Math.round(state.liveBpm);
  const bpmStr = `${roundedLive} BPM`;
  if (force || hudCache.bpm !== bpmStr) {
    hudCache.bpm = bpmStr;
    DOM.hudBpmDisplay.textContent = bpmStr;
    DOM.hudBpmDisplay.style.color = state.tempoShiftType === 'boost'
      ? settings.boostColor
      : (state.tempoShiftType === 'slow' ? settings.slowColor : settings.primaryColor);
  }

  const tempoBadgeText = state.tempoShiftType === 'boost'
    ? '1.32x OVERDRIVE >>'
    : (state.tempoShiftType === 'slow' ? '0.72x SLOW-MO <<' : '');

  if (force || hudCache.tempoText !== tempoBadgeText) {
    hudCache.tempoText = tempoBadgeText;
    if (!tempoBadgeText) {
      DOM.hudTempoShiftBadge.classList.add('hidden');
      DOM.hudTempoBarWrap.classList.add('hidden');
    } else {
      DOM.hudTempoShiftBadge.textContent = tempoBadgeText;
      DOM.hudTempoShiftBadge.classList.remove('hidden');
      DOM.hudTempoBarWrap.classList.remove('hidden');
      if (state.tempoShiftType === 'boost') {
        DOM.hudTempoShiftBadge.style.background = 'rgba(255, 158, 0, 0.22)';
        DOM.hudTempoShiftBadge.style.color = '#fbbf24';
        DOM.hudTempoShiftBadge.style.borderColor = 'rgba(255, 158, 0, 0.55)';
        DOM.hudTempoBarFill.style.background = settings.boostColor;
      } else {
        DOM.hudTempoShiftBadge.style.background = 'rgba(56, 189, 248, 0.22)';
        DOM.hudTempoShiftBadge.style.color = '#7dd3fc';
        DOM.hudTempoShiftBadge.style.borderColor = 'rgba(56, 189, 248, 0.55)';
        DOM.hudTempoBarFill.style.background = settings.slowColor;
      }
    }
  }

  if (state.tempoShiftType && state.tempoShiftTotalBeats > 0) {
    const pct = Math.max(0, Math.min(100, (state.tempoShiftBeatsLeft / state.tempoShiftTotalBeats) * 100));
    DOM.hudTempoBarFill.style.width = `${pct}%`;
  }

  const modeName = GAME_MODES[settings.mode]?.name || 'Standard';
  if (force || hudCache.mode !== modeName) {
    hudCache.mode = modeName;
    DOM.hudModeLabel.textContent = modeName;
  }

  const isDual = state.currentSpread > 0.12;
  const dualLabelText = isDual ? (state.isSuperDualSection ? 'SUPER DUAL' : 'DUAL STREAM') : '';
  if (force || hudCache.dualText !== dualLabelText) {
    hudCache.dualText = dualLabelText;
    if (!dualLabelText) {
      DOM.hudDualBadge.classList.add('hidden');
    } else {
      DOM.hudDualBadge.textContent = dualLabelText;
      DOM.hudDualBadge.classList.remove('hidden');
    }
  }

  const burstActive = state.activeBurstEndTime > state.currentSongTime ? state.activeBurstLabel : '';
  if (force || hudCache.burstText !== burstActive) {
    hudCache.burstText = burstActive;
    if (!burstActive) {
      DOM.hudBurstBadge.classList.add('hidden');
    } else {
      DOM.hudBurstBadge.textContent = burstActive;
      DOM.hudBurstBadge.classList.remove('hidden');
    }
  }

  const timerStr = settings.timerSeconds > 0 ? formatMMSS(state.remainingSeconds) : '∞';
  if (force || hudCache.timer !== timerStr) {
    hudCache.timer = timerStr;
    DOM.hudTimerText.textContent = timerStr;
    const circumference = 125.66;
    const frac = settings.timerSeconds > 0
      ? Math.max(0, Math.min(1, state.remainingSeconds / settings.timerSeconds))
      : 1;
    DOM.hudTimerRing.style.strokeDashoffset = String(circumference * (1 - frac));
  }

  if (force) {
    DOM.hudActiveMods.innerHTML = settings.activeMods.map(id => {
      const m = GAME_MODS[id];
      if (!m) return '';
      let badgeStyle = 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200';
      if (id === 'SDU') badgeStyle = 'bg-fuchsia-500/25 border-fuchsia-400/50 text-fuchsia-200';
      else if (id === 'CMP') badgeStyle = 'bg-sky-500/25 border-sky-400/50 text-sky-200';
      return `<span class="px-2 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap ${badgeStyle}">${m.icon} ${m.code}</span>`;
    }).join('');
  }
}

function syncScreens() {
  const isMenu = state.screen === 'menu';
  const isPlaying = state.screen === 'playing';
  const isPaused = state.screen === 'paused';
  const isResults = state.screen === 'results';

  DOM.mainMenu.classList.toggle('hidden', !isMenu);
  DOM.gameHud.classList.toggle('hidden', !(isPlaying || isPaused));
  DOM.gameBottomHud.classList.toggle('hidden', !(isPlaying || isPaused));
  DOM.pauseModal.classList.toggle('hidden', !isPaused);
  DOM.resultsModal.classList.toggle('hidden', !isResults);

  updateMenuMetadata();
}

function clampTimerInputs(mins, secs) {
  const total = Math.max(0, Math.min(1800, mins * 60 + secs));
  settings.timerSeconds = total;
  saveSettings();
  buildMenuUI();
  updateMenuMetadata();
}

function setCustomBpm(val) {
  const clamped = Math.max(70, Math.min(300, Math.round(Number(val) || 128)));
  settings.customBpm = clamped;
  saveSettings();
  updateMenuMetadata();
}

function updateMenuMetadata() {
  const best = settings.highScores[settings.mode] || 0;
  document.getElementById('modeBestScore').textContent = `Best Score: ${best.toLocaleString()}`;
  document.getElementById('menuMultiplierBadge').textContent = `${computeScoreMultiplier().toFixed(2)}x Score`;
  document.getElementById('menuEffectiveBpm').textContent = `Effective: ${getEffectiveBaseBpm()} BPM`;

  document.getElementById('customBpmSlider').value = settings.customBpm;
  document.getElementById('customBpmInput').value = settings.customBpm;

  const sec = settings.timerSeconds;
  const isTimed = sec > 0;
  const formatted = formatMMSS(sec);

  document.getElementById('timerMinInput').value = Math.floor(sec / 60);
  document.getElementById('timerSecInput').value = sec % 60;
  document.getElementById('timerFormattedBox').textContent = isTimed ? formatted : '∞';
  document.getElementById('timerSummaryBadge').textContent = isTimed
    ? (sec === 180 ? '03:00 (Default)' : formatted)
    : 'Endless ∞';

  const modeObj = GAME_MODES[settings.mode] || GAME_MODES.standard;
  document.getElementById('menuModeSummary').textContent = isTimed
    ? `${modeObj.name} (${formatted}) • ${settings.customBpm} BPM`
    : `${modeObj.name} (∞) • ${settings.customBpm} BPM`;

  const kb = settings.keybinds;
  const keysText = `${formatKeyCode(kb.primary)} • ${formatKeyCode(kb.secondary)} • ${formatKeyCode(kb.pause)} • ${formatKeyCode(kb.restart)}`;
  document.getElementById('menuKeysPreview').textContent = keysText;
  DOM.hudKeysSummary.textContent = `${formatKeyCode(kb.primary)} / ${formatKeyCode(kb.secondary)} / CLICK`;
}

function buildMenuUI() {
  const modeContainer = document.getElementById('modeSelector');
  modeContainer.innerHTML = '';
  Object.values(GAME_MODES).forEach(m => {
    const active = settings.mode === m.id;
    const btn = document.createElement('button');
    btn.className = `glass-card rounded-2xl p-2.5 text-left cursor-pointer ${active ? 'border-cyan-400 bg-cyan-500/15' : ''}`;
    btn.innerHTML = `
      <div class="flex items-center justify-between gap-1">
        <span class="font-bold text-[11px] text-white">${m.name}</span>
        <span class="font-mono-num text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-cyan-300 whitespace-nowrap">${m.badge}</span>
      </div>
      <p class="text-[10px] text-slate-400 mt-1 leading-snug">${m.desc}</p>
    `;
    btn.onclick = () => {
      settings.mode = m.id;
      saveSettings();
      buildMenuUI();
      updateMenuMetadata();
    };
    modeContainer.appendChild(btn);
  });

  const presets = [
    { label: '01:00', sec: 60 },
    { label: '03:00', sec: 180 },
    { label: '05:00', sec: 300 },
    { label: '10:00', sec: 600 },
    { label: '∞ ENDLESS', sec: 0 }
  ];
  const presetRow = document.getElementById('timerPresetsRow');
  presetRow.innerHTML = '';
  presets.forEach(p => {
    const active = settings.timerSeconds === p.sec;
    const btn = document.createElement('button');
    btn.className = `glass-card rounded-xl py-1 font-mono-num text-[11px] font-extrabold cursor-pointer ${active ? 'border-cyan-400 text-cyan-300 bg-cyan-500/20' : 'text-slate-300'}`;
    btn.textContent = p.label;
    btn.onclick = () => {
      settings.timerSeconds = p.sec;
      saveSettings();
      buildMenuUI();
      updateMenuMetadata();
    };
    presetRow.appendChild(btn);
  });

  const trackContainer = document.getElementById('trackSelector');
  trackContainer.innerHTML = '';
  Object.values(SYNTH_TRACKS).forEach(tr => {
    const active = settings.track === tr.id;
    const btn = document.createElement('button');
    btn.className = `glass-card rounded-xl px-3 py-1.5 flex items-center justify-between text-left cursor-pointer ${active ? 'border-cyan-400 bg-cyan-500/15' : ''}`;
    btn.innerHTML = `
      <span class="text-xs font-bold text-white">${tr.name}</span>
      <span class="font-mono-num text-[11px] font-extrabold text-cyan-300 whitespace-nowrap">${tr.bpm} BPM</span>
    `;
    btn.onclick = () => {
      settings.track = tr.id;
      settings.customBpm = tr.bpm;
      saveSettings();
      buildMenuUI();
      updateMenuMetadata();
    };
    trackContainer.appendChild(btn);
  });

  const modsGrid = document.getElementById('modsGrid');
  modsGrid.innerHTML = '';
  Object.values(GAME_MODS).forEach(mod => {
    const active = settings.activeMods.includes(mod.id);
    const isSuperDual = mod.id === 'SDU';
    const isCompact = mod.id === 'CMP';
    const card = document.createElement('button');
    card.className = `mod-card glass-card rounded-xl p-2.5 text-left cursor-pointer ${isSuperDual ? 'super-dual' : ''} ${isCompact ? 'compact-mod' : ''} ${active ? 'active' : ''}`;

    let badgeClass = 'bg-white/10 text-slate-200';
    if (isSuperDual) badgeClass = 'bg-gradient-to-r from-pink-500/30 to-amber-500/30 text-amber-200 border border-pink-400/50';
    else if (isCompact) badgeClass = 'bg-sky-500/25 text-sky-200 border border-sky-400/50';

    let titleClass = 'text-white';
    if (active) {
      titleClass = isSuperDual ? 'text-fuchsia-300' : (isCompact ? 'text-sky-300' : 'text-cyan-300');
    } else if (isSuperDual) {
      titleClass = 'text-amber-200';
    } else if (isCompact) {
      titleClass = 'text-sky-200';
    }

    card.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <span class="text-xs font-extrabold leading-snug ${titleClass}">${mod.icon} ${mod.name} (${mod.code})</span>
        <span class="font-mono-num text-[9.5px] font-bold px-1.5 py-0.5 rounded flex-shrink-0 whitespace-nowrap ${badgeClass}">${mod.badgeText}</span>
      </div>
      <p class="text-[10px] text-slate-400 mt-1 leading-tight">${mod.desc}</p>
    `;
    card.onclick = () => {
      const set = new Set(settings.activeMods);
      if (set.has(mod.id)) {
        set.delete(mod.id);
      } else {
        if (mod.id === 'DT') set.delete('HT');
        if (mod.id === 'HT') set.delete('DT');
        if (mod.id === 'HR') set.delete('EZ');
        if (mod.id === 'EZ') set.delete('HR');
        if (mod.id === 'NF') set.delete('SD');
        if (mod.id === 'SD') set.delete('NF');
        set.add(mod.id);
      }
      settings.activeMods = Array.from(set);
      saveSettings();
      buildMenuUI();
      updateMenuMetadata();
    };
    modsGrid.appendChild(card);
  });
}

function buildStudioUI() {
  const themeGrid = document.getElementById('themePresetsGrid');
  themeGrid.innerHTML = '';
  Object.entries(THEME_PRESETS).forEach(([key, t]) => {
    const active = settings.theme === key;
    const btn = document.createElement('button');
    btn.className = `glass-card rounded-xl p-2.5 flex items-center justify-between text-left cursor-pointer ${active ? 'border-cyan-400 bg-white/10' : ''}`;
    btn.innerHTML = `
      <span class="text-xs font-bold text-white">${t.name}</span>
      <span class="flex items-center gap-1.5">
        <span class="w-3.5 h-3.5 rounded-full" style="background:${t.primary}"></span>
        <span class="w-3.5 h-3.5 rounded-full" style="background:${t.secondary}"></span>
        <span class="w-3.5 h-3.5 rounded-full" style="background:${t.slider}"></span>
        <span class="w-3.5 h-3.5 rounded-full" style="background:${t.hazard}"></span>
      </span>
    `;
    btn.onclick = () => {
      settings.theme = key;
      settings.primaryColor = t.primary;
      settings.secondaryColor = t.secondary;
      settings.sliderColor = t.slider;
      settings.accentColor = t.accent;
      settings.hazardColor = t.hazard;
      settings.gridColor = t.grid;
      applyThemeCSS();
      rebuildOffscreenGrid();
      saveSettings();
      buildStudioUI();
    };
    themeGrid.appendChild(btn);
  });

  document.getElementById('pickerPrimary').value = settings.primaryColor;
  document.getElementById('pickerSecondary').value = settings.secondaryColor;
  document.getElementById('pickerSlider').value = settings.sliderColor;
  document.getElementById('pickerHazard').value = settings.hazardColor;
  document.getElementById('pickerGrid').value = settings.gridColor;

  document.getElementById('masterVolSlider').value = Math.round(settings.masterVolume * 100);
  document.getElementById('masterVolVal').textContent = `${Math.round(settings.masterVolume * 100)}%`;

  document.getElementById('trailLenSlider').value = settings.trailLength;
  document.getElementById('trailLenVal').textContent = `${settings.trailLength} pts`;

  document.getElementById('audioOffsetSlider').value = settings.audioOffsetMs;
  document.getElementById('audioOffsetVal').textContent = `${settings.audioOffsetMs} ms`;
  document.getElementById('toggleShake').checked = settings.screenShake;

  updateKeybindSlotLabels();
}

function formatKeyCode(code) {
  if (!code) return 'NONE';
  if (code === 'Space') return 'SPACE';
  if (code === 'Escape') return 'ESC';
  return code.replace('Key', '').replace('Digit', '').toUpperCase();
}

function updateKeybindSlotLabels() {
  document.getElementById('lbl_primary').textContent = formatKeyCode(settings.keybinds.primary);
  document.getElementById('lbl_secondary').textContent = formatKeyCode(settings.keybinds.secondary);
  document.getElementById('lbl_pause').textContent = formatKeyCode(settings.keybinds.pause);
  document.getElementById('lbl_restart').textContent = formatKeyCode(settings.keybinds.restart);
  updateMenuMetadata();
}

// =========================================================================
// 13. KEYBOARD, MOUSE, TOUCH & CUSTOM BPM / TIMER EVENT LISTENERS
// =========================================================================

let activeRebindSlot = null;

window.addEventListener('keydown', (e) => {
  audio.ensureContext();
  if (activeRebindSlot !== null) {
    e.preventDefault();
    // Esc cancels (it always pauses, so it cannot be a hit key); a key already used by another slot swaps with it
    if (e.code !== 'Escape') {
      const old = settings.keybinds[activeRebindSlot];
      for (const k of Object.keys(settings.keybinds)) if (k !== activeRebindSlot && settings.keybinds[k] === e.code) settings.keybinds[k] = old;
      settings.keybinds[activeRebindSlot] = e.code;
      saveSettings();
    }
    activeRebindSlot = null;
    updateKeybindSlotLabels();
    return;
  }

  const kb = settings.keybinds;

  if (e.code === kb.pause || e.code === 'Escape') {
    if (!DOM.customizeModal.classList.contains('hidden')) {
      DOM.customizeModal.classList.add('hidden');
      return;
    }
    if (state.screen === 'playing') pauseGame();
    else if (state.screen === 'paused') resumeGame();
    return;
  }

  if (!DOM.customizeModal.classList.contains('hidden')) return;   // the studio is open over the pause menu

  if (e.code === kb.restart && (state.screen === 'playing' || state.screen === 'paused')) {
    e.preventDefault();
    startSession(false);
    return;
  }

  if (state.screen !== 'playing') return;

  if (e.code === kb.primary) {
    e.preventDefault();
    if (!state.heldInputClaims.has(e.code)) handleBoundInputPress(e.code, 'UPPER');
  } else if (e.code === kb.secondary) {
    e.preventDefault();
    if (!state.heldInputClaims.has(e.code)) handleBoundInputPress(e.code, 'LOWER');
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (!state.heldInputClaims.has(e.code)) handleBoundInputPress(e.code, 'ANY');
  }
});

// Leaving the tab or clicking outside the game pauses it: the key-ups would be lost and the run would go on unseen.
window.addEventListener('blur', () => pauseGame());
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

window.addEventListener('keyup', (e) => {
  if (state.heldInputClaims.has(e.code)) {
    handleBoundInputRelease(e.code);
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('mousedown', (e) => {
  audio.ensureContext();
  if (state.screen !== 'playing' || activeRebindSlot !== null) return;
  const mouseCode = `Mouse${e.button}`;
  const lane = e.button === 2 ? 'LOWER' : (e.button === 0 ? 'UPPER' : 'ANY');
  handleBoundInputPress(mouseCode, lane);
});

window.addEventListener('mouseup', (e) => {
  const mouseCode = `Mouse${e.button}`;
  if (state.heldInputClaims.has(mouseCode)) {
    handleBoundInputRelease(mouseCode);
  }
});

canvas.addEventListener('touchstart', (e) => {
  audio.ensureContext();
  if (state.screen !== 'playing') return;
  e.preventDefault();
  for (let i = 0; i < e.changedTouches.length; i++) {
    const touch = e.changedTouches[i];
    const touchCode = `Touch${touch.identifier}`;
    const lane = touch.clientY < viewportHeight * 0.5 ? 'UPPER' : 'LOWER';
    handleBoundInputPress(touchCode, lane);
  }
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
  if (state.screen !== 'playing') return;
  e.preventDefault();
  for (let i = 0; i < e.changedTouches.length; i++) {
    const touchCode = `Touch${e.changedTouches[i].identifier}`;
    if (state.heldInputClaims.has(touchCode)) {
      handleBoundInputRelease(touchCode);
    }
  }
}, { passive: false });

// Custom BPM Slider & Input (Menu + Pause Menu: 70 - 300 BPM)
document.getElementById('customBpmSlider').addEventListener('input', (e) => {
  setCustomBpm(e.target.value);
});
document.getElementById('customBpmInput').addEventListener('change', (e) => {
  setCustomBpm(e.target.value);
});

document.getElementById('pauseBpmSlider').addEventListener('input', (e) => {
  const val = Math.max(70, Math.min(300, parseInt(e.target.value, 10) || 128));
  settings.customBpm = val;
  saveSettings();
  // the nodes ahead were laid out for this run's tempo, so a new BPM starts with the next run (Restart applies it now)
  document.getElementById('pauseBpmLabel').textContent = `${val} BPM`;
  updateMenuMetadata();
});

document.getElementById('minMinusBtn').addEventListener('click', () => {
  const mins = Math.floor(settings.timerSeconds / 60);
  const secs = settings.timerSeconds % 60;
  clampTimerInputs(Math.max(0, mins - 1), secs);
});
document.getElementById('minPlusBtn').addEventListener('click', () => {
  const mins = Math.floor(settings.timerSeconds / 60);
  const secs = settings.timerSeconds % 60;
  clampTimerInputs(Math.min(30, mins + 1), secs);
});
document.getElementById('secMinusBtn').addEventListener('click', () => {
  clampTimerInputs(0, Math.max(0, settings.timerSeconds - 15));
});
document.getElementById('secPlusBtn').addEventListener('click', () => {
  clampTimerInputs(0, settings.timerSeconds + 15);
});
document.getElementById('timerMinInput').addEventListener('change', (e) => {
  const m = Math.max(0, Math.min(30, parseInt(e.target.value, 10) || 0));
  const s = settings.timerSeconds % 60;
  clampTimerInputs(m, s);
});
document.getElementById('timerSecInput').addEventListener('change', (e) => {
  const m = Math.floor(settings.timerSeconds / 60);
  const s = Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0));
  clampTimerInputs(m, s);
});

document.getElementById('clearModsBtn').addEventListener('click', () => {
  settings.activeMods = [];
  saveSettings();
  buildMenuUI();
  updateMenuMetadata();
});

document.getElementById('startGameBtn').addEventListener('click', () => startSession(false));

document.querySelectorAll('.studio-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.studio-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.studio-pane').forEach(p => p.classList.add('hidden'));
    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.remove('hidden');
  });
});

document.getElementById('pickerPrimary').addEventListener('input', (e) => {
  settings.primaryColor = e.target.value;
  applyThemeCSS();
  rebuildOffscreenGrid();
  saveSettings();
});
document.getElementById('pickerSecondary').addEventListener('input', (e) => {
  settings.secondaryColor = e.target.value;
  applyThemeCSS();
  saveSettings();
});
document.getElementById('pickerSlider').addEventListener('input', (e) => {
  settings.sliderColor = e.target.value;
  applyThemeCSS();
  saveSettings();
});
document.getElementById('pickerHazard').addEventListener('input', (e) => {
  settings.hazardColor = e.target.value;
  applyThemeCSS();
  saveSettings();
});
document.getElementById('pickerGrid').addEventListener('input', (e) => {
  settings.gridColor = e.target.value;
  applyThemeCSS();
  rebuildOffscreenGrid();
  saveSettings();
});

document.getElementById('resetColorsBtn').addEventListener('click', () => {
  const t = THEME_PRESETS.cyber;
  settings.theme = 'cyber';
  settings.primaryColor = t.primary;
  settings.secondaryColor = t.secondary;
  settings.sliderColor = t.slider;
  settings.accentColor = t.accent;
  settings.hazardColor = t.hazard;
  settings.gridColor = t.grid;
  applyThemeCSS();
  rebuildOffscreenGrid();
  saveSettings();
  buildStudioUI();
});

document.querySelectorAll('.keybind-slot').forEach(slotBtn => {
  slotBtn.addEventListener('click', () => {
    const slotName = slotBtn.dataset.bind;
    activeRebindSlot = slotName;
    document.getElementById(`lbl_${slotName}`).textContent = 'PRESS ANY KEY...';
  });
});

document.getElementById('resetKeybindsBtn').addEventListener('click', () => {
  settings.keybinds = { ...defaultSettings.keybinds };
  saveSettings();
  updateKeybindSlotLabels();
});

document.getElementById('masterVolSlider').addEventListener('input', (e) => {
  settings.masterVolume = parseInt(e.target.value, 10) / 100;
  document.getElementById('masterVolVal').textContent = `${Math.round(settings.masterVolume * 100)}%`;
  audio.setMasterVolume(settings.masterVolume);
  saveSettings();
});

document.getElementById('trailLenSlider').addEventListener('input', (e) => {
  settings.trailLength = parseInt(e.target.value, 10);
  document.getElementById('trailLenVal').textContent = `${settings.trailLength} pts`;
  saveSettings();
});

document.getElementById('audioOffsetSlider').addEventListener('input', (e) => {
  settings.audioOffsetMs = parseInt(e.target.value, 10);
  document.getElementById('audioOffsetVal').textContent = `${settings.audioOffsetMs} ms`;
  saveSettings();
});

document.getElementById('toggleShake').addEventListener('change', (e) => {
  settings.screenShake = e.target.checked;
  saveSettings();
});

document.getElementById('openCustomizeBtn').addEventListener('click', () => {
  buildStudioUI();
  DOM.customizeModal.classList.remove('hidden');
});
document.getElementById('pauseCustomizeBtn').addEventListener('click', () => {
  buildStudioUI();
  DOM.customizeModal.classList.remove('hidden');
});
document.getElementById('closeCustomizeBtn').addEventListener('click', () => {
  activeRebindSlot = null;
  DOM.customizeModal.classList.add('hidden');
});

document.getElementById('hudPauseBtn').addEventListener('click', pauseGame);
document.getElementById('resumeBtn').addEventListener('click', resumeGame);
document.getElementById('pauseRestartBtn').addEventListener('click', () => startSession(false));
document.getElementById('pauseMenuBtn').addEventListener('click', () => startSession(true));
document.getElementById('resReplayBtn').addEventListener('click', () => startSession(false));
document.getElementById('resMenuBtn').addEventListener('click', () => startSession(true));

// =========================================================================
// 14. BOOTSTRAP & LIVE BACKGROUND AUTO-PILOT PREVIEW
// =========================================================================

applyThemeCSS();
rebuildOffscreenGrid();
buildMenuUI();
updateKeybindSlotLabels();
startSession(true);
requestAnimationFrame(mainLoop);

// debug hook for tests (tools/tests): read the run, drive inputs
window.__pulsepath = {
  state, get settings() { return settings; }, audio, startSession, pauseGame, resumeGame, endRun,
  press: (code, lane) => handleBoundInputPress(code, lane), release: code => handleBoundInputRelease(code),
  ensureStreamAhead, saveSettings, buildMenuUI, GAME_MODS
};

