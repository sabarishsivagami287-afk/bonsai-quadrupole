(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI elements
  const hud = document.getElementById('hud');
  const bottomHint = document.getElementById('bottomHint');
  const titleOverlay = document.getElementById('titleOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const startBtn = document.getElementById('startBtn');
  const restartBtn = document.getElementById('restartBtn');
  const muteBtn = document.getElementById('muteBtn');

  const scoreEl = document.getElementById('scoreValue');
  const comboEl = document.getElementById('comboValue');
  const comboPill = document.getElementById('comboPill');
  const waveEl = document.getElementById('waveValue');
  const harmonyFill = document.getElementById('harmonyFill');
  const harmonyLabel = document.getElementById('harmonyLabel');
  const livesContainer = document.getElementById('livesContainer');

  const finalScoreEl = document.getElementById('finalScore');
  const bestScoreEl = document.getElementById('bestScore');
  const finalWaveEl = document.getElementById('finalWave');
  const growthSummaryEl = document.getElementById('growthSummary');

  // Audio synthesizer (pentatonic koto/bell garden tones)
  const Sound = {
    ctx: null,
    muted: false,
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
      if (this.muted || !this.ctx) return;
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
    best: Number(localStorage.getItem('bonsai_quad_best') || 0),
    combo: 1,
    maxCombo: 1,
    lives: 5,
    maxLives: 5,
    wave: 1,
    harmony: 0, // 0..100
    growth: 0.25, // 0.25..1.0 (visually blooms bonsai)
    ringAngle: -Math.PI / 4,
    targetAngle: -Math.PI / 4,
    polarityFlipped: false, // false: 0/2 = +amber, 1/3 = -jade
    flipFlash: 0,
    pulseWave: 0,
    shake: 0,
    time: 0,
    spawnTimer: 0.9,
    orbsCaught: 0,
    useMouse: false,
    keys: { left: false, right: false }
  };

  const orbs = [];
  const particles = [];
  const ambientPetals = [];
  const ripples = [];
  const popups = [];
  const koi = [];

  // Initialize decorative koi & drifting sakura petals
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
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = width / 2;
    cy = height / 2 + 12;
    const minDim = Math.min(width, height);
    ringRadius = Math.max(106, Math.min(182, minDim * 0.27));
    islandRadius = ringRadius * 0.66;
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
    scoreEl.textContent = Math.floor(state.score).toLocaleString();
    comboEl.textContent = `x${state.combo}`;
    waveEl.textContent = state.wave;
    harmonyFill.style.width = `${Math.min(100, state.harmony)}%`;
    if (state.harmony >= 100) {
      harmonyFill.classList.add('ready');
      harmonyLabel.textContent = 'READY [E]';
    } else {
      harmonyFill.classList.remove('ready');
      harmonyLabel.textContent = 'HARMONY';
    }
  }

  function bumpCombo() {
    comboPill.classList.remove('bump');
    void comboPill.offsetWidth;
    comboPill.classList.add('bump');
    setTimeout(() => comboPill.classList.remove('bump'), 160);
  }

  function resetGame() {
    state.mode = 'playing';
    state.score = 0;
    state.combo = 1;
    state.maxCombo = 1;
    state.lives = state.maxLives;
    state.wave = 1;
    state.harmony = 0;
    state.growth = 0.25;
    state.polarityFlipped = false;
    state.flipFlash = 0;
    state.pulseWave = 0;
    state.shake = 0;
    state.spawnTimer = 0.7;
    state.orbsCaught = 0;
    orbs.length = 0;
    particles.length = 0;
    popups.length = 0;
    ripples.length = 0;

    renderLives();
    updateHUD();
    titleOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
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
      localStorage.setItem('bonsai_quad_best', String(state.best));
    }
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
    bottomHint.classList.add('hidden');
    gameOverOverlay.classList.remove('hidden');
  }

  function flipPolarity() {
    if (state.mode !== 'playing') return;
    state.polarityFlipped = !state.polarityFlipped;
    state.flipFlash = 1;
    Sound.flip();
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
    if (cleared > 0) {
      state.growth = Math.min(1, state.growth + 0.08);
    }
    updateHUD();
  }

  function addRipple(x, y, r, maxR, color) {
    ripples.push({ x, y, r, maxR, color, alpha: 0.9 });
  }

  function spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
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
    popups.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  function spawnOrb() {
    const maxDist = Math.hypot(width, height) * 0.54;
    const angle = Math.random() * Math.PI * 2;
    const roll = Math.random();
    let type = 'amber';
    if (roll < 0.09) type = 'sakura';
    else if (roll < 0.09 + Math.min(0.28, 0.12 + state.wave * 0.02)) type = 'thorn';
    else type = Math.random() < 0.5 ? 'amber' : 'jade';

    const baseSpeed = 88 + state.wave * 11 + Math.random() * 24;
    orbs.push({
      angle,
      dist: Math.max(ringRadius + 240, maxDist),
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
    const isEven = index % 2 === 0;
    const positive = state.polarityFlipped ? !isEven : isEven;
    return positive ? 'amber' : 'jade';
  }

  function update(dt) {
    state.time += dt;

    // Gentle ring rotation
    if (state.mode === 'title') {
      state.ringAngle += dt * 0.22;
      state.targetAngle = state.ringAngle;
    } else if (state.mode === 'playing') {
      if (state.keys.left) {
        state.useMouse = false;
        state.targetAngle -= dt * 3.1;
      }
      if (state.keys.right) {
        state.useMouse = false;
        state.targetAngle += dt * 3.1;
      }
      const diff = normalizeAngle(state.targetAngle - state.ringAngle);
      state.ringAngle += diff * Math.min(1, dt * 12);
    }

    if (state.flipFlash > 0) state.flipFlash = Math.max(0, state.flipFlash - dt * 3.5);
    if (state.pulseWave > 0) state.pulseWave = Math.max(0, state.pulseWave - dt * 1.4);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);

    // Ambience: drifting petals & koi
    for (const p of ambientPetals) {
      p.x += p.vx * dt + Math.sin(state.time * 1.5 + p.rot) * 10 * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      if (p.x > width + 20) p.x = -20;
      if (p.y > height + 20) p.y = -20;
    }
    for (const k of koi) {
      k.angle += k.speed * dt;
    }

    // Ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * dt * 2.8 + dt * 28;
      rp.alpha -= dt * 0.85;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) ripples.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.y -= 36 * dt;
      pp.life -= dt;
      if (pp.life <= 0) popups.splice(i, 1);
    }

    if (state.mode !== 'playing') return;

    // Spawner
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnOrb();
      const interval = Math.max(0.55, 1.55 - state.wave * 0.11);
      state.spawnTimer = interval * (0.85 + Math.random() * 0.3);
    }

    // Update orbs & quadrupole interactions
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.dist -= o.speed * dt;
      o.angle += o.spin * dt * (1 + (ringRadius * 1.4) / Math.max(80, o.dist));
      o.wobble += dt * 4;

      const ox = cx + Math.cos(o.angle) * o.dist;
      const oy = cy + Math.sin(o.angle) * o.dist;

      // Check pole collisions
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
              state.growth = Math.min(1, state.growth + 0.05);
              if (state.lives < state.maxLives) {
                state.lives++;
                renderLives();
              }
              spawnBurst(px, py, '#f4a3bc', 16);
              addPopup(px, py - 10, `+${pts}`, '#c95c82');
              Sound.catchSakura();
              bumpCombo();
            } else if (o.type === 'thorn') {
              // Deflected safely by pole!
              state.score += 35;
              state.harmony = Math.min(100, state.harmony + 6);
              spawnBurst(px, py, '#a774db', 12);
              addPopup(px, py - 8, 'DEFLECT', '#6f4a99');
              Sound.deflect();
              addRipple(px, py, 8, 42, 'rgba(167, 116, 219, 0.5)');
            } else if (o.type === polePol) {
              // Matched polarity!
              const pts = 25 * state.combo;
              state.score += pts;
              state.combo = Math.min(12, state.combo + 1);
              state.maxCombo = Math.max(state.maxCombo, state.combo);
              state.harmony = Math.min(100, state.harmony + 10);
              state.orbsCaught++;
              state.growth = Math.min(1, state.growth + 0.015);
              state.wave = 1 + Math.floor(state.orbsCaught / 12);
              spawnBurst(px, py, o.type === 'amber' ? '#f7c56b' : '#7be0c7', 12);
              addPopup(px, py - 8, `+${pts}`, o.type === 'amber' ? '#c8731e' : '#217867');
              Sound.catchOrb(state.combo, o.type === 'amber');
              bumpCombo();
            } else {
              // Mismatched polarity: bounces gently off and resets combo
              state.combo = 1;
              spawnBurst(px, py, '#d97c6c', 8);
              addPopup(px, py - 8, 'OPPOSE', '#a84f40');
              Sound.hurt();
              state.shake = 3.5;
            }
            orbs.splice(i, 1);
            handled = true;
            updateHUD();
            break;
          }
        }
      }
      if (handled) continue;

      // Reached bonsai center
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
          if (state.lives <= 0) {
            triggerGameOver();
          }
        } else if (o.type === 'sakura') {
          state.score += 50;
          state.harmony = Math.min(100, state.harmony + 12);
          spawnBurst(ox, oy, '#f4a3bc', 12);
          Sound.catchSakura();
        } else {
          // Missed the pole: soft splash, combo drops
          state.combo = 1;
          addRipple(ox, oy, 6, 36, 'rgba(255, 255, 255, 0.5)');
        }
        orbs.splice(i, 1);
        updateHUD();
      }
    }
  }

  // Drawing helpers
  function drawPondBackground() {
    const grad = ctx.createRadialGradient(cx, cy, islandRadius * 0.4, cx, cy, Math.max(width, height) * 0.72);
    grad.addColorStop(0, '#c8e4d8');
    grad.addColorStop(0.35, '#9ec9ba');
    grad.addColorStop(0.7, '#6ea295');
    grad.addColorStop(1, '#48766c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle concentric water ripples around island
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

    // Koi fish swimming beneath the surface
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

      // Tail
      ctx.beginPath();
      ctx.moveTo(-k.size * 0.8, 0);
      ctx.lineTo(-k.size * 1.65, -k.size * 0.45 + Math.sin(state.time * 6 + k.phase) * 4);
      ctx.lineTo(-k.size * 1.65, k.size * 0.45 + Math.sin(state.time * 6 + k.phase) * 4);
      ctx.closePath();
      ctx.fillStyle = k.colors.body;
      ctx.fill();

      // Body
      ctx.beginPath();
      ctx.ellipse(0, 0, k.size, k.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = k.colors.body;
      ctx.fill();

      // Pattern spot
      ctx.beginPath();
      ctx.ellipse(k.size * 0.22, 0, k.size * 0.34, k.size * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = k.colors.spot;
      ctx.fill();
      ctx.restore();
    }
  }

  function drawQuadrupoleField() {
    ctx.save();
    ctx.translate(cx, cy);

    // Outer faint ring guide
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Classic hyperbolic quadrupole field lines between poles
    for (let i = 0; i < 4; i++) {
      const a1 = state.ringAngle + (i * Math.PI) / 2;
      const a2 = a1 + Math.PI / 2;
      const x1 = Math.cos(a1) * ringRadius;
      const y1 = Math.sin(a1) * ringRadius;
      const x2 = Math.cos(a2) * ringRadius;
      const y2 = Math.sin(a2) * ringRadius;
      const midA = a1 + Math.PI / 4;
      const ctrlR = ringRadius * 0.42;
      const cx1 = Math.cos(midA) * ctrlR;
      const cy1 = Math.sin(midA) * ctrlR;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx1, cy1, x2, y2);
      ctx.strokeStyle = `rgba(255, 250, 238, ${0.18 + state.flipFlash * 0.35})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Draw the 4 garden poles
    for (let i = 0; i < 4; i++) {
      const angle = state.ringAngle + (i * Math.PI) / 2;
      const px = Math.cos(angle) * ringRadius;
      const py = Math.sin(angle) * ringRadius;
      const pol = getPolePolarity(i);
      const isAmber = pol === 'amber';
      const coreColor = isAmber ? '#f0a642' : '#40b59c';
      const glowColor = isAmber ? 'rgba(247, 197, 107, 0.48)' : 'rgba(123, 224, 199, 0.48)';

      // Outer aura
      const glow = ctx.createRadialGradient(px, py, 6, px, py, 34);
      glow.addColorStop(0, glowColor);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 34, 0, Math.PI * 2);
      ctx.fill();

      // Stone lantern base ring
      ctx.beginPath();
      ctx.arc(px, py, 19, 0, Math.PI * 2);
      ctx.fillStyle = '#fdfaf2';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = coreColor;
      ctx.stroke();

      // Inner jewel
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fillStyle = coreColor;
      ctx.fill();

      // Polarity glyph (+ or −)
      ctx.fillStyle = '#fffdf8';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isAmber ? '+' : '−', px, py + 0.5);
    }

    ctx.restore();
  }

  function drawBonsaiIsland() {
    ctx.save();
    ctx.translate(cx, cy);

    // Island water shadow
    ctx.beginPath();
    ctx.arc(0, 8, islandRadius * 0.86, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(25, 48, 38, 0.28)';
    ctx.fill();

    // Mossy stone base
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

    // Ceramic bonsai pot (seen from angled top-down view)
    ctx.fillStyle = '#5a7870';
    ctx.beginPath();
    ctx.ellipse(0, 18, islandRadius * 0.48, islandRadius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c57a5a'; // warm terracotta rim
    ctx.beginPath();
    ctx.ellipse(0, 12, islandRadius * 0.46, islandRadius * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#473d33'; // rich soil
    ctx.beginPath();
    ctx.ellipse(0, 11, islandRadius * 0.39, islandRadius * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();

    // Swaying miniature bonsai tree
    const sway = Math.sin(state.time * 1.4) * 3;
    const g = state.growth; // 0.25..1.0

    // Trunk
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#5b4130';
    ctx.lineWidth = 10 + g * 4;
    ctx.beginPath();
    ctx.moveTo(-4, 12);
    ctx.bezierCurveTo(-18, -8, 12 + sway * 0.5, -24, 2 + sway, -44 - g * 12);
    ctx.stroke();

    // Left & right branches
    ctx.lineWidth = 6 + g * 2;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.quadraticCurveTo(-24, -18, -32 - g * 10 + sway * 0.6, -28 - g * 6);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.quadraticCurveTo(22, -26, 30 + g * 10 + sway * 0.7, -34 - g * 8);
    ctx.stroke();

    // Foliage pads (layered clouds)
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

    // Sakura blossoms appear as the tree grows
    const blossomCount = Math.floor(3 + g * 11);
    for (let i = 0; i < blossomCount; i++) {
      const p = pads[i % pads.length];
      const ba = i * 2.3999; // golden angle spread
      const br = (p.r * 0.55) * (((i * 37) % 100) / 100);
      const bx = p.x + Math.cos(ba) * br;
      const by = p.y + Math.sin(ba) * br * 0.75;
      ctx.beginPath();
      ctx.arc(bx, by, 3.2 + (i % 2) * 1.4, 0, Math.PI * 2);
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

      if (o.type === 'amber') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, o.radius * 2.1);
        g.addColorStop(0, 'rgba(255, 224, 130, 0.9)');
        g.addColorStop(1, 'rgba(240, 166, 66, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, o.radius * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f2a840';
        ctx.beginPath();
        ctx.arc(0, 0, o.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffdf8';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', 0, 0.5);
      } else if (o.type === 'jade') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, o.radius * 2.1);
        g.addColorStop(0, 'rgba(130, 238, 212, 0.9)');
        g.addColorStop(1, 'rgba(64, 181, 156, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, o.radius * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#36a890';
        ctx.beginPath();
        ctx.arc(0, 0, o.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffdf8';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('−', 0, 0.5);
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
        // Wither thorn hazard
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
    // Ripples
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

    // Particles
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ambient drifting sakura petals
    for (const p of ambientPetals) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = '#ffd5e2';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating score popups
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

  function draw() {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawPondBackground();
    drawQuadrupoleField();
    drawBonsaiIsland();
    drawOrbs();
    drawEffects();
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
  window.addEventListener('mousemove', (e) => {
    if (state.mode !== 'playing') return;
    state.useMouse = true;
    state.targetAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
  });
  window.addEventListener('touchmove', (e) => {
    if (state.mode !== 'playing' || !e.touches[0]) return;
    const t = e.touches[0];
    state.targetAngle = Math.atan2(t.clientY - cy, t.clientX - cx);
  }, { passive: true });
  canvas.addEventListener('mousedown', () => {
    if (state.mode === 'playing') flipPolarity();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.keys.right = true;
    if (e.code === 'Space') {
      e.preventDefault();
      if (state.mode === 'playing') flipPolarity();
    }
    if (e.code === 'KeyE' || e.code === 'KeyW' || e.code === 'ArrowUp') {
      if (state.mode === 'playing') triggerHarmonyPulse();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.keys.right = false;
  });

  startBtn.addEventListener('click', resetGame);
  restartBtn.addEventListener('click', resetGame);
  muteBtn.addEventListener('click', () => {
    Sound.muted = !Sound.muted;
    muteBtn.textContent = Sound.muted ? '🔇' : '🔊';
  });

  resize();
  initAmbience();
  renderLives();
  updateHUD();
  requestAnimationFrame(loop);
})();
