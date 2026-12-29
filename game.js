(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI elements
  const hud = document.getElementById('hud');
  const bottomHint = document.getElementById('bottomHint');
  const titleOverlay = document.getElementById('titleOverlay');
  const levelsOverlay = document.getElementById('levelsOverlay');
  const instructionsOverlay = document.getElementById('instructionsOverlay');
  const settingsOverlay = document.getElementById('settingsOverlay');
  const exitOverlay = document.getElementById('exitOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const winOverlay = document.getElementById('winOverlay');

  const startBtn = document.getElementById('startBtn');
  const levelsBtn = document.getElementById('levelsBtn');
  const instructionsBtn = document.getElementById('instructionsBtn');
  const settingsBtn = document.getElementById('settingsBtn');
  const exitBtn = document.getElementById('exitBtn');
  const resumeFromExitBtn = document.getElementById('resumeFromExitBtn');
  const restartBtn = document.getElementById('restartBtn');
  const gameOverMenuBtn = document.getElementById('gameOverMenuBtn');
  const muteBtn = document.getElementById('muteBtn');
  const menuIconBtn = document.getElementById('menuIconBtn');
  const switchPanel = document.getElementById('switchPanel');
  const switchButtons = document.querySelectorAll('.pole-switch');

  const levelsGrid = document.getElementById('levelsGrid');
  const menuBestScoreEl = document.getElementById('menuBestScore');
  const hudLevelNameEl = document.getElementById('hudLevelName');

  const settingSound = document.getElementById('settingSound');
  const settingPetals = document.getElementById('settingPetals');
  const settingSensitivity = document.getElementById('settingSensitivity');

  const scoreEl = document.getElementById('scoreValue');
  const comboEl = document.getElementById('comboValue');
  const comboPill = document.getElementById('comboPill');
  const waveEl = document.getElementById('waveValue');
  const countdownEl = document.getElementById('countdownValue');
  const waveProgressFill = document.getElementById('waveProgressFill');
  const waveProgressLabel = document.getElementById('waveProgressLabel');
  const harmonyFill = document.getElementById('harmonyFill');
  const harmonyLabel = document.getElementById('harmonyLabel');
  const livesContainer = document.getElementById('livesContainer');

  const finalScoreEl = document.getElementById('finalScore');
  const bestScoreEl = document.getElementById('bestScore');
  const finalWaveEl = document.getElementById('finalWave');
  const growthSummaryEl = document.getElementById('growthSummary');

  // Seasonal Levels
  const LEVELS = [
    {
      id: 0,
      name: 'Spring Dawn',
      tag: 'BEGINNER',
      desc: 'Simple curved path, gentle pace & forgiving poles.',
      startWave: 1,
      speedMult: 0.72,
      pondColors: ['#c8e4d8', '#9ec9ba', '#6ea295', '#48766c'],
      petalColor: '#ffd5e2'
    },
    {
      id: 1,
      name: 'Summer Koi',
      tag: 'SPLIT LANES',
      desc: 'Dual targets & split winding lanes across koi waters.',
      startWave: 2,
      speedMult: 1.08,
      pondColors: ['#bfe2d4', '#86c1b3', '#56978c', '#366862'],
      petalColor: '#ffe8d2'
    },
    {
      id: 2,
      name: 'Autumn Maple',
      tag: 'BRISK',
      desc: 'Faster thorns sweep across amber waters.',
      startWave: 4,
      speedMult: 1.24,
      pondColors: ['#e3d9c6', '#c5b89e', '#8f8c73', '#5b6150'],
      petalColor: '#f2b17a'
    },
    {
      id: 3,
      name: 'Eternal Sakura',
      tag: 'MASTER',
      desc: 'Relentless harmony for seasoned gardeners.',
      startWave: 6,
      speedMult: 1.4,
      pondColors: ['#ead8e0', '#c9a9b9', '#8f7289', '#5a445d'],
      petalColor: '#ffc2d6'
    }
  ];

  // Settings
  const settings = {
    sound: true,
    petals: true,
    sensitivity: 3.1,
    levelIndex: 0
  };

  function readBestScore() {
    try {
      const saved = Number(localStorage.getItem('bonsai_quad_best'));
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  }

  // Audio synthesizer (pentatonic koto/bell garden tones)
  const Sound = {
    ctx: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    notes: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },
    tone(freq, duration = 0.28, type = 'sine', vol = 0.08, slide = 0) {
      if (this.muted || !settings.sound || !this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + duration);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    },
    catchOrb(combo, isAmber) {
      const idx = Math.min(this.notes.length - 1, Math.floor(combo / 2));
      const base = this.notes[idx] * (isAmber ? 1 : 0.89);
      this.tone(base, 0.34, 'triangle', 0.075);
      this.tone(base * 1.5, 0.22, 'sine', 0.035);
    },
    catchSakura() {
      this.tone(523.25, 0.45, 'sine', 0.07);
      setTimeout(() => this.tone(659.25, 0.45, 'sine', 0.07), 55);
      setTimeout(() => this.tone(783.99, 0.55, 'triangle', 0.06), 110);
    },
    flip() {
      this.tone(330, 0.14, 'sine', 0.045, 90);
    },
    deflect() {
      this.tone(240, 0.18, 'triangle', 0.055, 110);
    },
    hurt() {
      this.tone(135, 0.32, 'sawtooth', 0.05, -55);
    },
    pulse() {
      this.tone(261.63, 0.7, 'sine', 0.08, 120);
      this.tone(392.0, 0.75, 'triangle', 0.06, 160);
      this.tone(523.25, 0.8, 'sine', 0.05, 220);
    },
    gameOver() {
      this.tone(329.63, 0.5, 'sine', 0.06, -40);
      setTimeout(() => this.tone(261.63, 0.7, 'sine', 0.06, -60), 180);
    },
    playMusic() {
      if (this.muted || !settings.sound || !this.ctx) return;
      if (this.musicTimer) clearInterval(this.musicTimer);
      let step = 0;
      const playStep = () => {
        const freq = this.notes[step % this.notes.length];
        this.tone(freq, 2.2, 'sine', 0.04);
        step++;
      };
      playStep();
      this.musicTimer = setInterval(playStep, 2200);
    },
    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  };

  // Game state
  let width = 0;
  let height = 0;
  let dpr = 1;
  let cx = 0;
  let cy = 0;
  let ringRadius = 150;
  let islandRadius = 104;

  const state = {
    mode: 'title', // 'title' | 'playing' | 'gameover'
    score: 0,
    best: readBestScore(),
    combo: 1,
    maxCombo: 1,
    lives: 5,
    maxLives: 5,
    wave: 1,
    harmony: 0,
    growth: 0.25,
    ringAngle: -Math.PI / 4,
    targetAngle: -Math.PI / 4,
    polePolarities: ['amber', 'jade', 'amber', 'jade'],
    lastSwitchedPole: 0,
    switchLocks: [0, 0, 0, 0],
    polarityFlipped: false,
    flipFlash: 0,
    pulseWave: 0,
    shake: 0,
    time: 0,
    spawnTimer: 0.9,
    waveTime: 30,
    waveDuration: 30,
    orbsCaught: 0,
    waveCatches: 0,
    waveTarget: 12,
    rewardFlash: 0,
    keys: { left: false, right: false, up: false, down: false }
  };

  // Player-controlled ion gliding through the winding track
  const playerIon = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    polarity: 'amber',
    radius: 13,
    trail: []
  };

  const orbs = [];
  const particles = [];
  const branchKnots = [];
  const ambientPetals = [];
  const ripples = [];
  const popups = [];
  const koi = [];

  function hideAllOverlays() {
    titleOverlay.classList.add('hidden');
    levelsOverlay.classList.add('hidden');
    instructionsOverlay.classList.add('hidden');
    settingsOverlay.classList.add('hidden');
    exitOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    winOverlay.classList.add('hidden');
  }

  function showMainMenu() {
    state.mode = 'title';
    hideAllOverlays();
    hud.classList.add('hidden');
    switchPanel.classList.add('hidden');
    bottomHint.classList.add('hidden');
    menuBestScoreEl.textContent = state.best.toLocaleString();
    titleOverlay.classList.remove('hidden');
  }

  function renderLevelsGrid() {
    levelsGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const card = document.createElement('div');
      card.className = 'level-card' + (settings.levelIndex === idx ? ' selected' : '');
      card.innerHTML = `
        <div class="level-tag">${lvl.tag}</div>
        <div class="level-name">${lvl.name}</div>
        <div class="level-desc">${lvl.desc}</div>
      `;
      card.addEventListener('click', () => {
        settings.levelIndex = idx;
        renderLevelsGrid();
        resetGame();
      });
      levelsGrid.appendChild(card);
    });
  }

  function initAmbience() {
    ambientPetals.length = 0;
    for (let i = 0; i < 24; i++) {
      ambientPetals.push({
        x: Math.random() * (width || 1200),
        y: Math.random() * (height || 800),
        size: 3 + Math.random() * 4,
        vx: 14 + Math.random() * 18,
        vy: 10 + Math.random() * 16,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.2,
        alpha: 0.45 + Math.random() * 0.4
      });
    }

    koi.length = 0;
    const koiColors = [
      { body: '#e77a4d', spot: '#fff7ea' },
      { body: '#f4f0e4', spot: '#d8573a' },
      { body: '#e4a74b', spot: '#fff6de' }
    ];
    for (let i = 0; i < 3; i++) {
      koi.push({
        angle: (i * Math.PI * 2) / 3,
        dist: 1.45 + i * 0.34,
        speed: (i % 2 === 0 ? 1 : -1) * (0.14 + Math.random() * 0.08),
        size: 13 + i * 2,
        phase: Math.random() * Math.PI * 2,
        colors: koiColors[i]
      });
    }
  }

  function resize() {
    const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
    dpr = Math.min(window.devicePixelRatio || 1, isTouchDevice ? 1.5 : 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = width / 2;
    cy = height * 0.5 + Math.min(12, height * 0.02);
    const minDim = Math.min(width, height);
    ringRadius = Math.max(74, Math.min(182, minDim * (minDim < 500 ? 0.235 : 0.27)));
    islandRadius = ringRadius * 0.66;
    if (playerIon) {
      const angle = playerIon.angle || 0;
      const radius = getTubeRadius(angle);
      playerIon.x = cx + Math.cos(angle) * radius;
      playerIon.y = cy + Math.sin(angle) * radius;
      playerIon.trail.length = 0;
    }
  }

  function renderLives() {
    livesContainer.innerHTML = '';
    for (let i = 0; i < state.maxLives; i++) {
      const dot = document.createElement('span');
      dot.className = 'petal-dot' + (i >= state.lives ? ' lost' : '');
      livesContainer.appendChild(dot);
    }
  }

  function updateHUD() {
    const lvl = LEVELS[settings.levelIndex];
    scoreEl.textContent = Math.floor(state.score).toLocaleString();
    comboEl.textContent = `x${state.combo}`;
    hudLevelNameEl.textContent = lvl.name.split(' ')[0].toUpperCase();
    waveEl.textContent = state.wave;
    if (countdownEl) countdownEl.textContent = Math.max(0, Math.ceil(state.waveTime));

    const progress = Math.min(100, (state.waveCatches / state.waveTarget) * 100);
    if (waveProgressFill) {
      waveProgressFill.style.width = `${progress}%`;
      waveProgressFill.classList.toggle('urgent', state.waveTime <= 8);
    }
    if (waveProgressLabel) {
      waveProgressLabel.textContent = `${Math.min(state.waveCatches, state.waveTarget)} / ${state.waveTarget} CAUGHT`;
    }

    harmonyFill.style.width = `${Math.min(100, state.harmony)}%`;
    if (state.harmony >= 100) {
      harmonyFill.classList.add('ready');
      harmonyLabel.textContent = 'READY [E]';
    } else {
      harmonyFill.classList.remove('ready');
      harmonyLabel.textContent = 'HARMONY';
    }
  }

  function completeWave(reason = 'caught') {
    if (state.mode !== 'playing') return;

    const bonus = 500 * state.wave + state.combo * 75;
    state.score += bonus;
    state.harmony = Math.min(100, state.harmony + 20);
    growGarden(0.08);
    if (state.lives < state.maxLives) state.lives++;
    renderLives();

    state.wave++;
    state.waveCatches = 0;
    state.waveTarget = Math.min(18, state.waveTarget + 2);
    state.waveDuration = Math.max(18, state.waveDuration - 1);
    state.waveTime = state.waveDuration;
    state.rewardFlash = 1;

    const cxp = cx;
    const cyp = cy - islandRadius;
    addPopup(cxp, cyp, `WAVE ${reason === 'caught' ? 'COMPLETE' : 'CLEARED'} +${bonus}`, '#b86e25');
    addRipple(cx, cy, islandRadius * 0.5, ringRadius * 1.25, 'rgba(244, 190, 94, 0.72)');
    spawnBurst(cxp, cyp, '#f4be5e', 22);
    Sound.pulse();
    updateHUD();
  }

  function registerWaveCatch() {
    state.orbsCaught++;
    state.waveCatches++;
    if (state.waveCatches >= state.waveTarget) completeWave();
  }

  function missWave() {
    state.lives = Math.max(0, state.lives - 1);
    state.combo = 1;
    state.waveCatches = 0;
    state.waveTime = state.waveDuration;
    state.shake = 6;
    renderLives();
    addPopup(cx, cy - islandRadius, 'WAVE MISSED −1 BLOOM', '#9c3040');
    Sound.hurt();
    if (state.lives <= 0) triggerGameOver();
    updateHUD();
  }

  function bumpCombo() {
    comboPill.classList.remove('bump');
    void comboPill.offsetWidth;
    comboPill.classList.add('bump');
    setTimeout(() => comboPill.classList.remove('bump'), 160);
  }

  function syncSwitchUI() {
    switchButtons.forEach((btn) => {
      const idx = Number(btn.dataset.pole);
      const pol = state.polePolarities[idx];
      const lockTime = state.switchLocks[idx] || 0;
      btn.classList.toggle('amber', pol === 'amber');
      btn.classList.toggle('jade', pol === 'jade');
      btn.classList.toggle('locked', lockTime > 0);
      const polEl = btn.querySelector('.sw-pol');
      if (polEl) polEl.textContent = lockTime > 0 ? '🔒' : (pol === 'amber' ? '+' : '−');
    });
  }

  function triggerEmpPulse(poleIdx) {
    const idx = poleIdx !== undefined ? poleIdx : state.lastSwitchedPole;
    state.switchLocks[idx] = 3.5;
    const angle = state.ringAngle + (idx * Math.PI) / 2;
    const px = cx + Math.cos(angle) * ringRadius;
    const py = cy + Math.sin(angle) * ringRadius;
    addRipple(px, py, 10, 92, 'rgba(167, 116, 219, 0.85)');
    spawnBurst(px, py, '#b97aff', 14);
    addPopup(px, py - 18, 'EMP LOCK', '#7e4eb3');
    syncSwitchUI();
  }

  function togglePole(index) {
    if (state.mode !== 'playing') return;
    if (index < 0 || index > 3) return;
    if (state.switchLocks[index] > 0) {
      const angle = state.ringAngle + (index * Math.PI) / 2;
      const px = cx + Math.cos(angle) * ringRadius;
      const py = cy + Math.sin(angle) * ringRadius;
      addPopup(px, py - 14, `LOCKED ${state.switchLocks[index].toFixed(1)}s`, '#7e4eb3');
      Sound.hurt();
      return;
    }
    state.lastSwitchedPole = index;
    state.polePolarities[index] = state.polePolarities[index] === 'amber' ? 'jade' : 'amber';
    state.flipFlash = 0.85;
    Sound.flip();
    const angle = state.ringAngle + (index * Math.PI) / 2;
    const px = cx + Math.cos(angle) * ringRadius;
    const py = cy + Math.sin(angle) * ringRadius;
    addRipple(px, py, 10, 48, state.polePolarities[index] === 'amber'
      ? 'rgba(247, 197, 107, 0.7)' : 'rgba(123, 224, 199, 0.7)');
    syncSwitchUI();
  }

  function resetGame() {
    const lvl = LEVELS[settings.levelIndex];
    state.mode = 'playing';
    state.score = 0;
    state.combo = 1;
    state.maxCombo = 1;
    state.lives = state.maxLives;
    state.wave = lvl.startWave;
    state.harmony = 0;
    state.growth = 0.25;
    state.polePolarities = ['amber', 'jade', 'amber', 'jade'];
    state.lastSwitchedPole = 0;
    state.switchLocks = [0, 0, 0, 0];
    state.polarityFlipped = false;
    state.flipFlash = 0;
    state.pulseWave = 0;
    state.shake = 0;
    state.spawnTimer = 0.7;
    state.waveDuration = Math.max(18, 32 - settings.levelIndex * 3 - Math.floor(lvl.startWave / 2));
    state.waveTime = state.waveDuration;
    state.orbsCaught = 0;
    state.waveCatches = 0;
    state.waveTarget = 10 + settings.levelIndex * 2;
    state.rewardFlash = 0;
    state.keys.left = state.keys.right = state.keys.up = state.keys.down = false;
    orbs.length = 0;
    particles.length = 0;
    popups.length = 0;
    ripples.length = 0;
    generateBranchKnots();

    playerIon.angle = 0;
    playerIon.x = cx + ringRadius * 1.38;
    playerIon.y = cy;
    playerIon.vx = 0;
    playerIon.vy = 0;
    playerIon.polarity = 'amber';
    playerIon.trail.length = 0;

    renderLives();
    updateHUD();
    syncSwitchUI();
    hideAllOverlays();
    hud.classList.remove('hidden');
    switchPanel.classList.remove('hidden');
    bottomHint.classList.remove('hidden');
    Sound.init();
    Sound.pulse();
    addRipple(cx, cy, islandRadius * 0.6, ringRadius * 1.4, 'rgba(123, 224, 199, 0.55)');
  }

  function triggerGameOver() {
    state.mode = 'gameover';
    Sound.gameOver();
    if (state.score > state.best) {
      state.best = Math.floor(state.score);
      try {
        localStorage.setItem('bonsai_quad_best', String(state.best));
      } catch {
        // Keep the current score usable when storage is disabled or full.
      }
    }
    menuBestScoreEl.textContent = state.best.toLocaleString();
    finalScoreEl.textContent = Math.floor(state.score).toLocaleString();
    bestScoreEl.textContent = state.best.toLocaleString();
    finalWaveEl.textContent = state.wave;
    if (state.growth >= 0.9) {
      growthSummaryEl.textContent = 'Your miniature bonsai reached full sakura bloom.';
    } else if (state.growth >= 0.6) {
      growthSummaryEl.textContent = 'Lush blossoms crowned your tranquil garden.';
    } else {
      growthSummaryEl.textContent = 'The roots held steady; new buds await next season.';
    }
    hud.classList.add('hidden');
    switchPanel.classList.add('hidden');
    bottomHint.classList.add('hidden');
    gameOverOverlay.classList.remove('hidden');
  }

  function triggerWin() {
    state.mode = 'win';
    const reward = 500 * (settings.levelIndex + 1);
    state.score += reward;
    document.getElementById('winScore').textContent = Math.floor(state.score).toLocaleString();
    document.getElementById('winCombo').textContent = `x${state.maxCombo}`;
    document.getElementById('winReward').textContent = `+${reward.toLocaleString()}`;
    document.getElementById('winSummary').textContent = `${LEVELS[settings.levelIndex].name} has reached full bloom.`;
    if (state.score > state.best) {
      state.best = Math.floor(state.score);
      try {
        localStorage.setItem('bonsai_quad_best', String(state.best));
      } catch {
        // Storage is optional; the run can still finish normally.
      }
    }
    menuBestScoreEl.textContent = state.best.toLocaleString();
    document.getElementById('nextLevelBtn').classList.toggle('hidden', settings.levelIndex >= LEVELS.length - 1);
    hideAllOverlays();
    winOverlay.classList.remove('hidden');
    hud.classList.add('hidden');
    switchPanel.classList.add('hidden');
    bottomHint.classList.add('hidden');
  }

  function growGarden(amount) {
    state.growth = Math.min(1, state.growth + amount);
    if (state.growth >= 1 && state.mode === 'playing') triggerWin();
  }

  function flipPolarity() {
    if (state.mode !== 'playing') return;
    state.polarityFlipped = !state.polarityFlipped;
    state.polePolarities = state.polePolarities.map((p) => (p === 'amber' ? 'jade' : 'amber'));
    playerIon.polarity = playerIon.polarity === 'amber' ? 'jade' : 'amber';
    state.flipFlash = 1;
    Sound.flip();
    syncSwitchUI();
    addRipple(cx, cy, ringRadius * 0.85, ringRadius * 1.28,
      state.polarityFlipped ? 'rgba(123, 224, 199, 0.5)' : 'rgba(247, 197, 107, 0.5)');
  }

  function triggerHarmonyPulse() {
    if (state.mode !== 'playing' || state.harmony < 100) return;
    state.harmony = 0;
    state.pulseWave = 1;
    state.shake = 6;
    Sound.pulse();
    addRipple(cx, cy, islandRadius * 0.7, Math.max(width, height) * 0.55, 'rgba(232, 142, 168, 0.65)');
    addRipple(cx, cy, islandRadius * 0.5, Math.max(width, height) * 0.42, 'rgba(247, 197, 107, 0.5)');

    let cleared = 0;
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const ox = cx + Math.cos(o.angle) * o.dist;
      const oy = cy + Math.sin(o.angle) * o.dist;
      if (o.type === 'thorn') {
        spawnBurst(ox, oy, '#b97aff', 12);
        addPopup(ox, oy, '+40', '#8d5db8');
        state.score += 40;
      } else {
        spawnBurst(ox, oy, o.type === 'amber' ? '#f7c56b' : '#7be0c7', 10);
        addPopup(ox, oy, '+60', '#d9822b');
        state.score += 60;
      }
      orbs.splice(i, 1);
      cleared++;
    }
    if (cleared > 0) growGarden(0.08);
    updateHUD();
  }

  function addRipple(x, y, r, maxR, color) {
    if (ripples.length >= 36) ripples.shift();
    ripples.push({ x, y, r, maxR, color, alpha: 0.9 });
  }

  function spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count && particles.length < 300; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 4,
        color,
        life: 0.5 + Math.random() * 0.45,
        maxLife: 0.95
      });
    }
  }

  function addPopup(x, y, text, color) {
    if (popups.length >= 30) popups.shift();
    popups.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  function spawnOrb() {
    if (orbs.length >= 28) return;
    const lvl = LEVELS[settings.levelIndex];
    const maxDist = Math.hypot(width, height) * 0.54;
    const angle = Math.random() * Math.PI * 2;
    const roll = Math.random();
    let type = 'amber';
    if (roll < 0.09) type = 'sakura';
    else if (roll < 0.09 + Math.min(0.28, 0.12 + state.wave * 0.02)) type = 'thorn';
    else type = Math.random() < 0.5 ? 'amber' : 'jade';

    const baseSpeed = (88 + state.wave * 11 + Math.random() * 24) * lvl.speedMult;
    const startDist = Math.max(ringRadius + 240, maxDist);
    const startX = cx + Math.cos(angle) * startDist;
    const startY = cy + Math.sin(angle) * startDist;
    orbs.push({
      x: startX,
      y: startY,
      vx: -Math.cos(angle) * baseSpeed,
      vy: -Math.sin(angle) * baseSpeed,
      angle,
      dist: startDist,
      speed: baseSpeed,
      spin: (Math.random() - 0.5) * (0.28 + state.wave * 0.03),
      type,
      radius: type === 'sakura' ? 12 : type === 'thorn' ? 11 : 10,
      wobble: Math.random() * Math.PI * 2
    });
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function getPolePolarity(index) {
    return state.polePolarities[index];
  }

  function update(dt) {
    state.time += dt;

    if (state.mode === 'title') {
      state.ringAngle += dt * 0.22;
      state.targetAngle = state.ringAngle;
      playerIon.angle += dt * 0.55;
      const tr = getTubeRadius(playerIon.angle);
      playerIon.x = cx + Math.cos(playerIon.angle) * tr;
      playerIon.y = cy + Math.sin(playerIon.angle) * tr;
    } else if (state.mode === 'playing') {
      if (state.keys.left) state.targetAngle -= dt * settings.sensitivity;
      if (state.keys.right) state.targetAngle += dt * settings.sensitivity;
      const diff = normalizeAngle(state.targetAngle - state.ringAngle);
      state.ringAngle += diff * Math.min(1, dt * 12);

      // Update player-controlled ion smoothly along the winding tube
      const targetR = getTubeRadius(state.targetAngle);
      const tx = cx + Math.cos(state.targetAngle) * targetR;
      const ty = cy + Math.sin(state.targetAngle) * targetR;
      if (state.keys.up) playerIon.vy -= 220 * dt;
      if (state.keys.down) playerIon.vy += 220 * dt;
      playerIon.x += (tx - playerIon.x) * Math.min(1, dt * 8);
      playerIon.y += (ty - playerIon.y) * Math.min(1, dt * 8) + playerIon.vy * dt;
      playerIon.vy *= 0.85;
      playerIon.trail.push({ x: playerIon.x, y: playerIon.y, life: 0.45 });
      if (playerIon.trail.length > 22) playerIon.trail.shift();
      for (let t = playerIon.trail.length - 1; t >= 0; t--) {
        playerIon.trail[t].life -= dt;
        if (playerIon.trail[t].life <= 0) playerIon.trail.splice(t, 1);
      }
    }

    if (state.flipFlash > 0) state.flipFlash = Math.max(0, state.flipFlash - dt * 3.5);
    if (state.pulseWave > 0) state.pulseWave = Math.max(0, state.pulseWave - dt * 1.4);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);

    // Count down EMP switch locks
    let lockChanged = false;
    for (let i = 0; i < 4; i++) {
      if (state.switchLocks[i] > 0) {
        state.switchLocks[i] = Math.max(0, state.switchLocks[i] - dt);
        lockChanged = true;
      }
    }
    if (lockChanged) syncSwitchUI();

    if (settings.petals) {
      for (const p of ambientPetals) {
        p.x += p.vx * dt + Math.sin(state.time * 1.5 + p.rot) * 10 * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.x > width + 20) p.x = -20;
        if (p.y > height + 20) p.y = -20;
      }
    }
    for (const k of koi) k.angle += k.speed * dt;

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * dt * 2.8 + dt * 28;
      rp.alpha -= dt * 0.85;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) ripples.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.y -= 36 * dt;
      pp.life -= dt;
      if (pp.life <= 0) popups.splice(i, 1);
    }

    if (state.mode !== 'playing') return;

    const previousCountdown = Math.ceil(state.waveTime);
    state.waveTime = Math.max(0, state.waveTime - dt);
    if (state.waveTime <= 0) {
      missWave();
      if (state.mode !== 'playing') return;
    } else if (Math.ceil(state.waveTime) !== previousCountdown) {
      updateHUD();
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnOrb();
      const interval = Math.max(0.55, 1.55 - state.wave * 0.11);
      state.spawnTimer = interval * (0.85 + Math.random() * 0.3);
    }

    const lvl = LEVELS[settings.levelIndex];
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.wobble += dt * 4;

      // Smooth 2D velocity steering toward bonsai center
      const dxC = cx - o.x;
      const dyC = cy - o.y;
      const dC = Math.max(1, Math.hypot(dxC, dyC));
      const nxC = dxC / dC;
      const nyC = dyC / dC;
      // Gentle tangential swirl + inward pull
      o.vx += (nxC * o.speed - nyC * o.spin * 110 - o.vx) * Math.min(1, dt * 1.6);
      o.vy += (nyC * o.speed + nxC * o.spin * 110 - o.vy) * Math.min(1, dt * 1.6);

      // Four-pole electrostatic focusing & repelling force
      if (o.type === 'amber' || o.type === 'jade') {
        for (let p = 0; p < 4; p++) {
          const pAngle = state.ringAngle + (p * Math.PI) / 2;
          const px = cx + Math.cos(pAngle) * ringRadius;
          const py = cy + Math.sin(pAngle) * ringRadius;
          const pdx = px - o.x;
          const pdy = py - o.y;
          const pd = Math.hypot(pdx, pdy);
          const fieldRange = settings.levelIndex === 0 ? 270 : 220;
          if (pd < fieldRange && pd > 12) {
            const strength = (1 - pd / fieldRange) * (settings.levelIndex === 0 ? 220 : 180);
            const samePol = getPolePolarity(p) === o.type;
            const sign = samePol ? 1 : -0.7;
            o.vx += (pdx / pd) * strength * sign * dt;
            o.vy += (pdy / pd) * strength * sign * dt;
          }
        }
      }

      // Clamp max velocity for smooth readable motion
      const spd = Math.hypot(o.vx, o.vy);
      const maxSpd = o.speed * 1.75;
      if (spd > maxSpd) {
        o.vx = (o.vx / spd) * maxSpd;
        o.vy = (o.vy / spd) * maxSpd;
      }

      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.dist = Math.hypot(o.x - cx, o.y - cy);
      o.angle = Math.atan2(o.y - cy, o.x - cx);

      // Subtle trailing sparkle particle from glowing ions
      if (Math.random() < dt * 7 && particles.length < 180) {
        particles.push({
          x: o.x + (Math.random() - 0.5) * 6,
          y: o.y + (Math.random() - 0.5) * 6,
          vx: -o.vx * 0.12 + (Math.random() - 0.5) * 18,
          vy: -o.vy * 0.12 + (Math.random() - 0.5) * 18,
          size: 1.8 + Math.random() * 2.2,
          color: o.type === 'amber' ? '#ffe082' : o.type === 'jade' ? '#7be0c7' : o.type === 'sakura' ? '#ffb7cf' : '#c084fc',
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6
        });
      }

      const ox = o.x;
      const oy = o.y;

      let handled = false;
      if (o.dist <= ringRadius + 24 && o.dist >= ringRadius - 24) {
        for (let p = 0; p < 4; p++) {
          const pAngle = state.ringAngle + (p * Math.PI) / 2;
          const px = cx + Math.cos(pAngle) * ringRadius;
          const py = cy + Math.sin(pAngle) * ringRadius;
          const d = Math.hypot(ox - px, oy - py);
          if (d <= 28 + o.radius) {
            const polePol = getPolePolarity(p);
            if (o.type === 'sakura') {
              const pts = 100 * state.combo;
              state.score += pts;
              state.combo = Math.min(12, state.combo + 1);
              state.harmony = Math.min(100, state.harmony + 22);
              growGarden(0.05);
              if (state.lives < state.maxLives) {
                state.lives++;
                renderLives();
              }
              spawnBurst(px, py, '#f4a3bc', 16);
              addPopup(px, py - 10, `+${pts}`, '#c95c82');
              Sound.catchSakura();
              bumpCombo();
              registerWaveCatch();
            } else if (o.type === 'thorn') {
              state.score += 35;
              state.harmony = Math.min(100, state.harmony + 6);
              spawnBurst(px, py, '#a774db', 12);
              addPopup(px, py - 8, 'DEFLECT', '#6f4a99');
              Sound.deflect();
              addRipple(px, py, 8, 42, 'rgba(167, 116, 219, 0.5)');
              registerWaveCatch();
            } else if (o.type === polePol) {
              const pts = 25 * state.combo;
              state.score += pts;
              state.combo = Math.min(12, state.combo + 1);
              state.maxCombo = Math.max(state.maxCombo, state.combo);
              state.harmony = Math.min(100, state.harmony + 10);
              growGarden(0.015);
              spawnBurst(px, py, o.type === 'amber' ? '#f7c56b' : '#7be0c7', 12);
              addPopup(px, py - 8, `+${pts}`, o.type === 'amber' ? '#c8731e' : '#217867');
              Sound.catchOrb(state.combo, o.type === 'amber');
              bumpCombo();
              registerWaveCatch();
            } else {
              state.combo = 1;
              spawnBurst(px, py, '#d97c6c', 8);
              addPopup(px, py - 8, 'OPPOSE', '#a84f40');
              Sound.hurt();
              state.shake = 3.5;
            }
            orbs.splice(i, 1);
            handled = true;
            updateHUD();
            if (state.mode !== 'playing') return;
            break;
          }
        }
      }
      if (handled) continue;

      // Check collision with player-controlled ion on the winding track
      if (Math.hypot(ox - playerIon.x, oy - playerIon.y) <= o.radius + playerIon.radius + 4) {
        if (o.type === 'thorn') {
          state.score += 35;
          spawnBurst(ox, oy, '#a774db', 10);
          addPopup(ox, oy - 8, 'DEFLECT', '#6f4a99');
          Sound.deflect();
          registerWaveCatch();
        } else if (o.type === 'sakura' || o.type === playerIon.polarity) {
          const pts = 30 * state.combo;
          state.score += pts;
          state.combo = Math.min(12, state.combo + 1);
          state.harmony = Math.min(100, state.harmony + 10);
          spawnBurst(ox, oy, o.type === 'amber' ? '#f7c56b' : o.type === 'jade' ? '#7be0c7' : '#f4a3bc', 12);
          addPopup(ox, oy - 8, `+${pts}`, '#217867');
          Sound.catchOrb(state.combo, o.type === 'amber');
          bumpCombo();
          growGarden(o.type === 'sakura' ? 0.05 : 0.015);
          registerWaveCatch();
        } else {
          // Elastic bounce off mismatched player ion
          const nx = (ox - playerIon.x) / Math.max(1, Math.hypot(ox - playerIon.x, oy - playerIon.y));
          const ny = (oy - playerIon.y) / Math.max(1, Math.hypot(ox - playerIon.x, oy - playerIon.y));
          o.vx = nx * o.speed * 1.3;
          o.vy = ny * o.speed * 1.3;
          spawnBurst(ox, oy, '#d97c6c', 6);
          continue;
        }
        orbs.splice(i, 1);
        updateHUD();
        if (state.mode !== 'playing') return;
        continue;
      }

      if (o.dist <= islandRadius * 0.62) {
        if (o.type === 'thorn') {
          state.lives--;
          state.combo = 1;
          state.shake = 8;
          renderLives();
          spawnBurst(ox, oy, '#b94b5b', 18);
          addPopup(ox, oy - 12, '-1 BLOOM', '#9c3040');
          Sound.hurt();
          addRipple(cx, cy, islandRadius * 0.4, islandRadius * 1.4, 'rgba(185, 75, 91, 0.45)');
          triggerEmpPulse(state.lastSwitchedPole);
          if (state.lives <= 0) triggerGameOver();
        } else if (o.type === 'sakura') {
          state.score += 50;
          state.harmony = Math.min(100, state.harmony + 12);
          spawnBurst(ox, oy, '#f4a3bc', 12);
          Sound.catchSakura();
        } else {
          state.combo = 1;
          addRipple(ox, oy, 6, 36, 'rgba(255, 255, 255, 0.5)');
        }
        orbs.splice(i, 1);
        updateHUD();
      }
    }

    // Ion-to-ion elastic collision detection
    for (let i = 0; i < orbs.length; i++) {
      for (let j = i + 1; j < orbs.length; j++) {
        const a = orbs[i];
        const b = orbs[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius + 2;
        if (d > 0 && d < minDist) {
          const nx = dx / d;
          const ny = dy / d;
          const overlap = (minDist - d) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Exchange velocity along collision normal
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const impulse = -0.85 * velAlongNormal;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
          }
        }
      }
    }

    for (const knot of branchKnots) {
      if (knot.hitCooldown > 0) knot.hitCooldown = Math.max(0, knot.hitCooldown - dt);

      if (state.mode === 'playing') {
        const knotR = getTubeRadius(knot.angle) - 4;
        const kx = cx + Math.cos(knot.angle) * knotR;
        const ky = cy + Math.sin(knot.angle) * knotR;
        if (knot.hitCooldown <= 0 && Math.hypot(playerIon.x - kx, playerIon.y - ky) < knot.radius + playerIon.radius - 3) {
          knot.hitCooldown = 1.8;
          state.lives--;
          state.combo = 1;
          state.shake = 7;
          renderLives();
          spawnBurst(kx, ky, '#8d6847', 16);
          addPopup(kx, ky - 18, '-1 BLOOM', '#9c3040');
          Sound.hurt();
          addRipple(kx, ky, 8, 55, 'rgba(125, 92, 61, 0.48)');
          if (state.lives <= 0) triggerGameOver();
          updateHUD();
        }
      }
    }
  }

  function drawTerraceEnvironment() {
    const lvl = LEVELS[settings.levelIndex];
    const sway = Math.sin(state.time * 1.0) * 5;

    // 1. Distant misty hills along the top horizon
    ctx.save();
    ctx.fillStyle = 'rgba(46, 72, 62, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, height * 0.22);
    ctx.quadraticCurveTo(width * 0.78, height * 0.1, width * 0.56, height * 0.18);
    ctx.quadraticCurveTo(width * 0.3, height * 0.08, 0, height * 0.2);
    ctx.closePath();
    ctx.fill();

    // Soft warm sun disc in upper sky
    const sunGrad = ctx.createRadialGradient(width * 0.5, height * 0.11, 10, width * 0.5, height * 0.11, 140);
    sunGrad.addColorStop(0, 'rgba(255, 245, 214, 0.52)');
    sunGrad.addColorStop(1, 'rgba(255, 245, 214, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(width * 0.5, height * 0.11, 140, 0, Math.PI * 2);
    ctx.fill();

    // 2. Stepped stone garden terrace borders (bottom & side ledges)
    const terraceH = Math.max(46, height * 0.09);
    // Upper stone railing / bamboo fence backdrop
    ctx.fillStyle = 'rgba(84, 72, 58, 0.34)';
    ctx.fillRect(0, 0, width, 16);
    ctx.strokeStyle = 'rgba(235, 224, 198, 0.28)';
    ctx.lineWidth = 2;
    for (let x = 24; x < width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 22);
      ctx.stroke();
    }

    // Bottom wooden deck / terrace planks
    ctx.fillStyle = '#6c5340';
    ctx.fillRect(0, height - terraceH, width, terraceH);
    ctx.fillStyle = '#856750';
    ctx.fillRect(0, height - terraceH, width, 10);
    ctx.strokeStyle = 'rgba(42, 30, 22, 0.32)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, height - terraceH + 10);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Side stepped stone ledges (tiered terrace levels)
    const drawSteppedLedge = (isRight) => {
      const lx = isRight ? width : 0;
      const dir = isRight ? -1 : 1;
      const w1 = Math.min(130, width * 0.12);
      const w2 = Math.min(82, width * 0.075);

      ctx.fillStyle = 'rgba(116, 130, 108, 0.5)';
      ctx.beginPath();
      ctx.moveTo(lx, height * 0.26);
      ctx.lineTo(lx + dir * w1, height * 0.3);
      ctx.lineTo(lx + dir * w1, height * 0.86);
      ctx.lineTo(lx, height * 0.9);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(92, 114, 86, 0.65)';
      ctx.beginPath();
      ctx.moveTo(lx, height * 0.34);
      ctx.lineTo(lx + dir * w2, height * 0.38);
      ctx.lineTo(lx + dir * w2, height * 0.82);
      ctx.lineTo(lx, height * 0.85);
      ctx.closePath();
      ctx.fill();
    };
    drawSteppedLedge(false);
    drawSteppedLedge(true);

    // 3. Traditional miniature garden stores / tea stalls on left & right terraces
    const drawGardenStore = (x, y, flip, awningColor) => {
      ctx.save();
      ctx.translate(x, y);
      if (flip) ctx.scale(-1, 1);

      // Shadow
      ctx.fillStyle = 'rgba(20, 32, 26, 0.28)';
      ctx.fillRect(-4, 48, 92, 12);

      // Shoji wood base wall
      ctx.fillStyle = '#efe5d0';
      ctx.strokeStyle = '#5e4532';
      ctx.lineWidth = 2.5;
      ctx.fillRect(0, 14, 82, 40);
      ctx.strokeRect(0, 14, 82, 40);

      // Window lattice
      ctx.strokeStyle = 'rgba(94, 69, 50, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(27, 14); ctx.lineTo(27, 54);
      ctx.moveTo(54, 14); ctx.lineTo(54, 54);
      ctx.moveTo(0, 34); ctx.lineTo(82, 34);
      ctx.stroke();

      // Curved tiled roof
      ctx.fillStyle = '#475953';
      ctx.beginPath();
      ctx.moveTo(-12, 18);
      ctx.quadraticCurveTo(41, -10, 94, 18);
      ctx.lineTo(88, 23);
      ctx.quadraticCurveTo(41, 1, -6, 23);
      ctx.closePath();
      ctx.fill();

      // Noren cloth curtain awning
      ctx.fillStyle = awningColor;
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(8 + i * 23, 21, 19, 13);
      }

      // Warm hanging lantern
      const glow = ctx.createRadialGradient(84, 34, 2, 84, 34, 22);
      glow.addColorStop(0, 'rgba(255, 220, 130, 0.85)');
      glow.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(84, 34, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffd97d';
      ctx.strokeStyle = '#9c5a2a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(84, 34, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    if (width > 680) {
      drawGardenStore(18, height - terraceH - 52, false, '#2f8f7c');
      drawGardenStore(width - 18, height - terraceH - 52, true, '#c96f5b');
    }

    // 4. Decorative stone lanterns (toro) on the terrace deck
    const drawLantern = (x, y) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#7e877e';
      ctx.fillRect(-7, 6, 14, 14);
      ctx.fillRect(-11, 20, 22, 5);
      // Warm firebox
      ctx.fillStyle = '#ffdf8e';
      ctx.fillRect(-6, -4, 12, 10);
      const lg = ctx.createRadialGradient(0, 1, 2, 0, 1, 24);
      lg.addColorStop(0, 'rgba(255, 223, 142, 0.55)');
      lg.addColorStop(1, 'rgba(255, 223, 142, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(0, 1, 24, 0, Math.PI * 2);
      ctx.fill();
      // Pagoda cap
      ctx.fillStyle = '#687368';
      ctx.beginPath();
      ctx.moveTo(-15, -3);
      ctx.lineTo(0, -14);
      ctx.lineTo(15, -3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawLantern(Math.max(130, width * 0.16), height - terraceH - 12);
    drawLantern(Math.min(width - 130, width * 0.84), height - terraceH - 12);

    // 5. Arching corner bonsai branches & foliage framing the scene
    const drawCornerBranch = (isRight) => {
      ctx.save();
      if (isRight) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      ctx.strokeStyle = '#4e392a';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, 62);
      ctx.bezierCurveTo(60, 42, 120 + sway, 82, 178 + sway * 1.2, 56);
      ctx.stroke();

      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(74, 58);
      ctx.quadraticCurveTo(106, 98, 128 + sway, 108);
      ctx.stroke();

      // Foliage & blossom clusters
      const clusters = [
        { x: 54 + sway * 0.4, y: 42, r: 28, c: '#4d7344' },
        { x: 108 + sway * 0.7, y: 66, r: 24, c: '#5c8750' },
        { x: 170 + sway * 1.1, y: 54, r: 22, c: '#669458' },
        { x: 126 + sway * 0.9, y: 104, r: 17, c: '#547c48' }
      ];
      for (const cl of clusters) {
        ctx.fillStyle = cl.c;
        ctx.beginPath();
        ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
        ctx.fill();
        // Seasonal blossoms on branch
        ctx.fillStyle = lvl.petalColor;
        for (let b = 0; b < 3; b++) {
          const ba = b * 2.1 + state.time * 0.1;
          ctx.beginPath();
          ctx.arc(cl.x + Math.cos(ba) * cl.r * 0.55, cl.y + Math.sin(ba) * cl.r * 0.45, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };
    drawCornerBranch(false);
    drawCornerBranch(true);

    ctx.restore();
  }

  function drawPondBackground() {
    const lvl = LEVELS[settings.levelIndex];
    const grad = ctx.createRadialGradient(cx, cy, islandRadius * 0.4, cx, cy, Math.max(width, height) * 0.72);
    grad.addColorStop(0, lvl.pondColors[0]);
    grad.addColorStop(0.35, lvl.pondColors[1]);
    grad.addColorStop(0.7, lvl.pondColors[2]);
    grad.addColorStop(1, lvl.pondColors[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    for (let i = 0; i < 3; i++) {
      const rr = islandRadius + 28 + i * 52 + Math.sin(state.time * 0.9 + i * 1.6) * 8;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.14 - i * 0.035})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();

    for (const k of koi) {
      const dist = ringRadius * k.dist;
      const kx = cx + Math.cos(k.angle) * dist;
      const ky = cy + Math.sin(k.angle) * dist;
      const heading = k.angle + (k.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      const wiggle = Math.sin(state.time * 5 + k.phase) * 0.25;

      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(heading + wiggle * 0.2);
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(-k.size * 0.8, 0);
      ctx.lineTo(-k.size * 1.65, -k.size * 0.45 + Math.sin(state.time * 6 + k.phase) * 4);
      ctx.lineTo(-k.size * 1.65, k.size * 0.45 + Math.sin(state.time * 6 + k.phase) * 4);
      ctx.closePath();
      ctx.fillStyle = k.colors.body;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 0, k.size, k.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = k.colors.body;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(k.size * 0.22, 0, k.size * 0.34, k.size * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = k.colors.spot;
      ctx.fill();
      ctx.restore();
    }
  }

  function getTubeRadius(angle) {
    // Level 1 uses a simple, beginner-friendly curved pathway
    if (settings.levelIndex === 0) {
      return ringRadius * 1.3 + Math.sin(angle * 2) * 8;
    }
    return ringRadius * 1.32 + Math.sin(angle * 3) * 28 + Math.cos(angle * 5) * 14;
  }

  function drawWindingTrackAndPlayer() {
    ctx.save();

    const buildTubePath = () => {
      ctx.beginPath();
      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const r = getTubeRadius(a);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };

    // 1. Tube drop shadow
    ctx.save();
    ctx.translate(0, 6);
    buildTubePath();
    ctx.strokeStyle = 'rgba(20, 38, 30, 0.28)';
    ctx.lineWidth = 28;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // 2. Outer stone/ceramic tube casing
    buildTubePath();
    ctx.strokeStyle = 'rgba(72, 102, 92, 0.82)';
    ctx.lineWidth = 26;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 3. Translucent inner water/glass channel
    buildTubePath();
    ctx.strokeStyle = 'rgba(218, 244, 236, 0.55)';
    ctx.lineWidth = 18;
    ctx.stroke();

    // 4. Inner flowing dashed guide current
    buildTubePath();
    ctx.strokeStyle = 'rgba(255, 244, 204, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 12]);
    ctx.lineDashOffset = -state.time * 28;
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. Glossy specular highlight on the glass tube
    ctx.save();
    ctx.translate(0, -3);
    buildTubePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // 6. Section gate rings at the 4 challenging turns
    const gates = ['I', 'II', 'III', 'IV'];
    for (let g = 0; g < 4; g++) {
      const ga = (g * Math.PI) / 2 + Math.PI / 4;
      const gr = getTubeRadius(ga);
      const gx = cx + Math.cos(ga) * gr;
      const gy = cy + Math.sin(ga) * gr;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.fillStyle = 'rgba(251, 248, 241, 0.85)';
      ctx.strokeStyle = '#5c7d52';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#243028';
      ctx.font = 'bold 10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gates[g], 0, 0.5);
      ctx.restore();
    }

    // Level 2: Split parallel lane & dual targets
    if (settings.levelIndex === 1) {
      ctx.save();
      ctx.beginPath();
      const steps = 140;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const r = getTubeRadius(a) + 34 + Math.cos(a * 4) * 10;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(64, 181, 156, 0.42)';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 250, 236, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 10]);
      ctx.lineDashOffset = state.time * 24;
      ctx.stroke();
      ctx.setLineDash([]);

      // Dual target shrines on opposite curves
      const dualTargets = [
        { a: -Math.PI / 2, offset: 0, color: '#f2a840', sym: '+' },
        { a: Math.PI / 2, offset: 34, color: '#36a890', sym: '−' }
      ];
      for (const dtgt of dualTargets) {
        const tr = getTubeRadius(dtgt.a) + dtgt.offset;
        const tx = cx + Math.cos(dtgt.a) * tr;
        const ty = cy + Math.sin(dtgt.a) * tr;
        ctx.beginPath();
        ctx.arc(tx, ty, 16 + Math.sin(state.time * 4) * 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = dtgt.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = dtgt.color;
        ctx.beginPath();
        ctx.arc(tx, ty, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffdf8';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(dtgt.sym, tx, ty + 0.5);
      }
      ctx.restore();
    }

    // Player ion glowing trail
    const isAmber = playerIon.polarity === 'amber';
    for (const pt of playerIon.trail) {
      const alpha = Math.max(0, pt.life / 0.45) * 0.45;
      ctx.fillStyle = isAmber ? `rgba(247, 197, 107, ${alpha})` : `rgba(123, 224, 199, ${alpha})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7 * (pt.life / 0.45), 0, Math.PI * 2);
      ctx.fill();
    }

    // Player ion aura & core
    const g = ctx.createRadialGradient(playerIon.x, playerIon.y, 2, playerIon.x, playerIon.y, 28);
    g.addColorStop(0, isAmber ? 'rgba(255, 224, 130, 0.95)' : 'rgba(130, 238, 212, 0.95)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(playerIon.x, playerIon.y, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isAmber ? '#f2a840' : '#36a890';
    ctx.strokeStyle = '#fffdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(playerIon.x, playerIon.y, playerIon.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fffdf8';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isAmber ? '+' : '−', playerIon.x, playerIon.y + 0.5);
    ctx.restore();
  }

  function drawQuadrupoleField() {
    ctx.save();
    ctx.translate(cx, cy);

    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 4; i++) {
      const a1 = state.ringAngle + (i * Math.PI) / 2;
      const a2 = a1 + Math.PI / 2;
      const x1 = Math.cos(a1) * ringRadius;
      const y1 = Math.sin(a1) * ringRadius;
      const x2 = Math.cos(a2) * ringRadius;
      const y2 = Math.sin(a2) * ringRadius;
      const midA = a1 + Math.PI / 4;
      const ctrlR = ringRadius * 0.42;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(Math.cos(midA) * ctrlR, Math.sin(midA) * ctrlR, x2, y2);
      ctx.strokeStyle = `rgba(255,250,238, ${0.18 + state.flipFlash * 0.35})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Brass quadrupole coil arms linking central machine to the 4 poles
    for (let i = 0; i < 4; i++) {
      const a = state.ringAngle + (i * Math.PI) / 2;
      const isAmber = getPolePolarity(i) === 'amber';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (islandRadius * 0.72), Math.sin(a) * (islandRadius * 0.72));
      ctx.lineTo(Math.cos(a) * (ringRadius - 18), Math.sin(a) * (ringRadius - 18));
      ctx.strokeStyle = isAmber ? 'rgba(217, 152, 62, 0.72)' : 'rgba(64, 181, 156, 0.72)';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (islandRadius * 0.72), Math.sin(a) * (islandRadius * 0.72));
      ctx.lineTo(Math.cos(a) * (ringRadius - 18), Math.sin(a) * (ringRadius - 18));
      ctx.strokeStyle = 'rgba(255, 250, 236, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    for (let i = 0; i < 4; i++) {
      const angle = state.ringAngle + (i * Math.PI) / 2;
      const px = Math.cos(angle) * ringRadius;
      const py = Math.sin(angle) * ringRadius;
      const isAmber = getPolePolarity(i) === 'amber';
      const coreColor = isAmber ? '#f0a642' : '#40b59c';
      const glowColor = isAmber ? 'rgba(247, 197, 107, 0.48)' : 'rgba(123, 224, 199, 0.48)';

      // Draw live focusing beams from this pole to nearby drifting ions
      for (const o of orbs) {
        if (o.type !== 'amber' && o.type !== 'jade') continue;
        const ox = Math.cos(o.angle) * o.dist;
        const oy = Math.sin(o.angle) * o.dist;
        const d = Math.hypot(ox - px, oy - py);
        if (d < 200) {
          const same = getPolePolarity(i) === o.type;
          const alpha = (1 - d / 200) * 0.42;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(ox, oy);
          ctx.strokeStyle = same
            ? (isAmber ? `rgba(247, 197, 107, ${alpha})` : `rgba(123, 224, 199, ${alpha})`)
            : `rgba(217, 107, 118, ${alpha * 0.7})`;
          ctx.lineWidth = same ? 2.2 : 1.2;
          ctx.setLineDash(same ? [] : [4, 5]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Animated attraction pulse beads flowing along matching focusing beam
          if (same) {
            const t = (state.time * 1.8) % 1;
            const bx = ox + (px - ox) * t;
            const by = oy + (py - oy) * t;
            ctx.beginPath();
            ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = isAmber ? '#ffe49e' : '#a8f5e2';
            ctx.fill();
          }
        }
      }

      const glow = ctx.createRadialGradient(px, py, 6, px, py, 34);
      glow.addColorStop(0, glowColor);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.fillText(isAmber ? '+' : '−', px, py + 0.5);

      // Small numbered switch badge beside each pole
      const bx = Math.cos(angle) * (ringRadius + 29);
      const by = Math.sin(angle) * (ringRadius + 29);
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(36, 48, 40, 0.78)';
      ctx.fill();
      ctx.fillStyle = '#fffdf8';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(String(i + 1), bx, by + 0.5);
    }
    ctx.restore();
  }

  function drawBonsaiIsland() {
    ctx.save();
    ctx.translate(cx, cy);

    ctx.beginPath();
    ctx.arc(0, 8, islandRadius * 0.86, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(25, 48, 38, 0.28)';
    ctx.fill();

    const stoneGrad = ctx.createRadialGradient(-18, -18, 12, 0, 0, islandRadius * 0.82);
    stoneGrad.addColorStop(0, '#97b278');
    stoneGrad.addColorStop(0.68, '#668754');
    stoneGrad.addColorStop(1, '#4a6440');
    ctx.beginPath();
    ctx.arc(0, 0, islandRadius * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = stoneGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(235, 240, 222, 0.35)';
    ctx.stroke();

    ctx.fillStyle = '#5a7870';
    ctx.beginPath();
    ctx.ellipse(0, 18, islandRadius * 0.48, islandRadius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c57a5a';
    ctx.beginPath();
    ctx.ellipse(0, 12, islandRadius * 0.46, islandRadius * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#473d33';
    ctx.beginPath();
    ctx.ellipse(0, 11, islandRadius * 0.39, islandRadius * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();

    const sway = Math.sin(state.time * 1.4) * 3;
    const g = state.growth;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5b4130';
    ctx.lineWidth = 10 + g * 4;
    ctx.beginPath();
    ctx.moveTo(-4, 12);
    ctx.bezierCurveTo(-18, -8, 12 + sway * 0.5, -24, 2 + sway, -44 - g * 12);
    ctx.stroke();

    ctx.lineWidth = 6 + g * 2;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.quadraticCurveTo(-24, -18, -32 - g * 10 + sway * 0.6, -28 - g * 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.quadraticCurveTo(22, -26, 30 + g * 10 + sway * 0.7, -34 - g * 8);
    ctx.stroke();

    const pads = [
      { x: -32 - g * 8 + sway * 0.6, y: -30 - g * 6, r: 17 + g * 9, c1: '#69995a', c2: '#486e3e' },
      { x: 30 + g * 8 + sway * 0.7, y: -36 - g * 8, r: 16 + g * 8, c1: '#6f9f5f', c2: '#4a7040' },
      { x: 2 + sway, y: -50 - g * 12, r: 21 + g * 12, c1: '#78ad65', c2: '#4c7640' }
    ];
    for (const pad of pads) {
      const pg = ctx.createRadialGradient(pad.x - 5, pad.y - 6, 3, pad.x, pad.y, pad.r);
      pg.addColorStop(0, pad.c1);
      pg.addColorStop(1, pad.c2);
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, pad.r, 0, Math.PI * 2);
      ctx.fillStyle = pg;
      ctx.fill();
    }

    const blossomCount = Math.floor(3 + g * 11);
    for (let i = 0; i < blossomCount; i++) {
      const p = pads[i % pads.length];
      const ba = i * 2.3999;
      const br = (p.r * 0.55) * (((i * 37) % 100) / 100);
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(ba) * br, p.y + Math.sin(ba) * br * 0.75, 3.2 + (i % 2) * 1.4, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? '#ffd2e0' : '#f295b3';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOrbs() {
    for (const o of orbs) {
      const x = cx + Math.cos(o.angle) * o.dist;
      const y = cy + Math.sin(o.angle) * o.dist;
      ctx.save();
      ctx.translate(x, y);

      if (o.type === 'amber' || o.type === 'jade') {
        const isAmber = o.type === 'amber';
        const pulse = 1 + Math.sin(state.time * 5 + o.wobble) * 0.16;
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, o.radius * 2.7 * pulse);
        g.addColorStop(0, isAmber ? 'rgba(255, 232, 150, 0.95)' : 'rgba(145, 248, 224, 0.95)');
        g.addColorStop(0.5, isAmber ? 'rgba(242, 168, 64, 0.35)' : 'rgba(54, 168, 144, 0.35)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, o.radius * 2.7 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = isAmber ? '#f7c56b' : '#7be0c7';
        ctx.shadowBlur = 12;
        ctx.fillStyle = isAmber ? '#f2a840' : '#36a890';
        ctx.beginPath();
        ctx.arc(0, 0, o.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fffdf8';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isAmber ? '+' : '−', 0, 0.5);
      } else if (o.type === 'sakura') {
        ctx.rotate(state.time * 2 + o.wobble);
        ctx.fillStyle = '#f59ab7';
        for (let p = 0; p < 5; p++) {
          ctx.rotate((Math.PI * 2) / 5);
          ctx.beginPath();
          ctx.ellipse(0, -o.radius * 0.55, 4.5, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fff5d6';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.rotate(state.time * 3 + o.wobble);
        ctx.fillStyle = '#4e2d5c';
        ctx.strokeStyle = '#d16b86';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const spikes = 6;
        for (let s = 0; s < spikes * 2; s++) {
          const r = s % 2 === 0 ? o.radius + 4 : o.radius - 4;
          const a = (s * Math.PI) / spikes;
          if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawEffects() {
    const lvl = LEVELS[settings.levelIndex];
    for (const rp of ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (settings.petals) {
      for (const p of ambientPetals) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = lvl.petalColor;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    for (const pp of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pp.life / pp.maxLife);
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }
  }

  function drawLevel1Guide() {
    if (state.mode !== 'playing' || settings.levelIndex !== 0) return;

    let tip = '';
    if (state.orbsCaught < 1) {
      tip = 'Guide: Rotate with A/D or Mouse to align poles with incoming ions';
    } else if (state.orbsCaught < 3) {
      tip = 'Guide: Press keys 1–4 (or click bottom switches) to toggle a pole (+ / −)';
    } else if (state.orbsCaught < 5) {
      tip = 'Guide: Match Amber (+) with Amber poles and Jade (−) with Jade poles';
    } else if (state.harmony >= 100) {
      tip = 'Guide: Harmony is full! Press E or W to release a Bloom Pulse';
    }
    if (!tip) return;

    ctx.save();
    ctx.font = '600 12px system-ui, sans-serif';
    const textW = ctx.measureText(tip).width;
    const padX = 16;
    const boxW = textW + padX * 2;
    const bx = cx - boxW / 2;
    const by = 78;

    ctx.fillStyle = 'rgba(251, 248, 241, 0.9)';
    ctx.strokeStyle = 'rgba(47, 143, 124, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(bx, by, boxW, 28, 14) : ctx.rect(bx, by, boxW, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#243028';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tip, cx, by + 14.5);
    ctx.restore();
  }

  function drawBranchKnots() {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const knot of branchKnots) {
      const a = knot.angle;
      const r = getTubeRadius(a) - 4;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      const pulse = 1 + Math.sin(state.time * 2.2 + knot.phase) * 0.055;
      const size = knot.radius * knot.growth * pulse;
      const side = Math.sin(knot.phase) * 0.18;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + side);

      ctx.strokeStyle = 'rgba(58, 45, 34, 0.48)';
      ctx.lineWidth = size * 1.25;
      ctx.beginPath();
      ctx.moveTo(-size * 1.9, 0);
      ctx.quadraticCurveTo(-size * 0.7, -size * 0.65, size * 0.4, -size * 0.18);
      ctx.stroke();

      ctx.strokeStyle = '#5e4834';
      ctx.lineWidth = size * 0.72;
      ctx.beginPath();
      ctx.moveTo(-size * 1.55, 0);
      ctx.quadraticCurveTo(-size * 0.55, -size * 0.48, size * 0.35, 0);
      ctx.stroke();

      ctx.strokeStyle = '#7a6043';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-size * 0.9, -size * 0.48);
      ctx.quadraticCurveTo(-size * 0.15, -size * 0.72, size * 0.22, -size * 0.12);
      ctx.moveTo(-size * 0.95, size * 0.32);
      ctx.quadraticCurveTo(-size * 0.2, size * 0.58, size * 0.38, size * 0.08);
      ctx.stroke();

      const mossPulse = 0.85 + Math.sin(state.time * 1.8 + knot.phase) * 0.15;
      ctx.fillStyle = `rgba(83, 117, 62, ${mossPulse})`;
      ctx.beginPath();
      ctx.arc(-size * 0.22, -size * 0.42, size * 0.58, 0, Math.PI * 2);
      ctx.arc(size * 0.45, size * 0.18, size * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = knot.hitCooldown > 0 ? 'rgba(205, 180, 137, 0.35)' : 'rgba(209, 198, 153, 0.7)';
      ctx.beginPath();
      ctx.arc(-size * 0.2, 0, size * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9a8058';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-size * 0.2, 0, size * 0.26, 0.2, Math.PI * 1.7);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawPondBackground();
    drawTerraceEnvironment();
    drawWindingTrackAndPlayer();
    drawQuadrupoleField();
    drawBonsaiIsland();
    drawOrbs();
    drawEffects();
    drawLevel1Guide();
    drawBranchKnots();
    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Controls
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    if (state.mode !== 'playing') return;
    state.targetAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
  });
  canvas.addEventListener('pointerdown', () => {
    if (state.mode === 'playing') flipPolarity();
  });
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.keys.right = true;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') state.keys.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') state.keys.down = true;
    if (e.repeat) return;
    if (e.code === 'Space' && state.mode === 'playing') flipPolarity();
    if (e.code === 'KeyE') {
      if (state.mode === 'playing') triggerHarmonyPulse();
    }
    if (e.code === 'Digit1') togglePole(0);
    if (e.code === 'Digit2') togglePole(1);
    if (e.code === 'Digit3') togglePole(2);
    if (e.code === 'Digit4') togglePole(3);
    if (e.code === 'Escape' && state.mode === 'playing') {
      showMainMenu();
    }
  });

  switchButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePole(Number(btn.dataset.pole));
    });
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.keys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') state.keys.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') state.keys.down = false;
  });
  window.addEventListener('blur', () => {
    state.keys.left = state.keys.right = state.keys.up = state.keys.down = false;
  });
  document.addEventListener('visibilitychange', () => {
    lastTime = performance.now();
    state.keys.left = state.keys.right = state.keys.up = state.keys.down = false;
  });

  // Menu Navigation
  startBtn.addEventListener('click', resetGame);
  levelsBtn.addEventListener('click', () => {
    hideAllOverlays();
    renderLevelsGrid();
    levelsOverlay.classList.remove('hidden');
  });
  instructionsBtn.addEventListener('click', () => {
    hideAllOverlays();
    instructionsOverlay.classList.remove('hidden');
  });
  settingsBtn.addEventListener('click', () => {
    hideAllOverlays();
    settingsOverlay.classList.remove('hidden');
  });
  exitBtn.addEventListener('click', () => {
    hideAllOverlays();
    exitOverlay.classList.remove('hidden');
  });
  resumeFromExitBtn.addEventListener('click', showMainMenu);
  restartBtn.addEventListener('click', resetGame);
  gameOverMenuBtn.addEventListener('click', showMainMenu);
  menuIconBtn.addEventListener('click', showMainMenu);
  document.getElementById('winRestartBtn').addEventListener('click', resetGame);
  document.getElementById('winMenuBtn').addEventListener('click', showMainMenu);
  document.getElementById('nextLevelBtn').addEventListener('click', () => {
    settings.levelIndex = Math.min(LEVELS.length - 1, settings.levelIndex + 1);
    resetGame();
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', showMainMenu);
  });

  // Settings listeners
  settingSound.addEventListener('change', (e) => {
    settings.sound = e.target.checked;
    Sound.muted = !settings.sound;
    muteBtn.textContent = Sound.muted ? '🔇' : '🔊';
  });
  settingPetals.addEventListener('change', (e) => {
    settings.petals = e.target.checked;
  });
  settingSensitivity.addEventListener('change', (e) => {
    settings.sensitivity = Number(e.target.value);
  });
  muteBtn.addEventListener('click', () => {
    Sound.muted = !Sound.muted;
    settings.sound = !Sound.muted;
    settingSound.checked = settings.sound;
    muteBtn.textContent = Sound.muted ? '🔇' : '🔊';
  });

  resize();
  initAmbience();
  renderLevelsGrid();
  renderLives();
  updateHUD();
  menuBestScoreEl.textContent = state.best.toLocaleString();
  requestAnimationFrame(loop);
})();
