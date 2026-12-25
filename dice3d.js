/**
 * 3D Left-Right-Center Dice Engine
 * Renders 1–3 true 3D CSS cubes with physics-driven tosses, bounces, shadows,
 * and cryptographically uniform 6-sided LRC outcomes (1 L, 1 R, 1 C, 3 Dots).
 */
(function () {
  // Exact 6 faces of a standard Left, Right, Center die
  const DIE_FACES = [
    { id: 'L', label: '← Left', rx: 0, ry: 0 },       // Front
    { id: 'R', label: 'Right →', rx: 0, ry: -90 },    // Right
    { id: 'C', label: '★ Center', rx: -90, ry: 0 },   // Top
    { id: 'DOT', label: '• Safe', rx: 0, ry: 180 },   // Back
    { id: 'DOT', label: '• Safe', rx: 0, ry: 90 },    // Left
    { id: 'DOT', label: '• Safe', rx: 90, ry: 0 },    // Bottom
  ];

  function randomInt(maxExclusive) {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return arr[0] % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutQuint(t) {
    return 1 - Math.pow(1 - t, 5);
  }

  /** Piecewise 3-bounce height curve in pixels */
  function bounceHeight(t) {
    if (t < 0.5) {
      const p = t / 0.5;
      return Math.sin(p * Math.PI) * 155;
    }
    if (t < 0.77) {
      const p = (t - 0.5) / 0.27;
      return Math.sin(p * Math.PI) * 58;
    }
    if (t < 0.92) {
      const p = (t - 0.77) / 0.15;
      return Math.sin(p * Math.PI) * 18;
    }
    return 0;
  }

  function createDieMarkup() {
    const unit = document.createElement('div');
    unit.className = 'die-unit';

    const shadow = document.createElement('div');
    shadow.className = 'die-shadow';

    const cube = document.createElement('div');
    cube.className = 'die-cube';

    cube.innerHTML = `
      <div class="die-face face-front face-L">
        <div class="die-face-content">
          <span class="die-letter">L</span>
          <span class="die-sub">← Left</span>
        </div>
      </div>
      <div class="die-face face-back face-DOT">
        <div class="die-face-content"><span class="die-pip"></span></div>
      </div>
      <div class="die-face face-right face-R">
        <div class="die-face-content">
          <span class="die-letter">R</span>
          <span class="die-sub">Right →</span>
        </div>
      </div>
      <div class="die-face face-left face-DOT">
        <div class="die-face-content"><span class="die-pip"></span></div>
      </div>
      <div class="die-face face-top face-C">
        <div class="die-face-content">
          <span class="die-letter">C</span>
          <span class="die-sub">Center</span>
        </div>
      </div>
      <div class="die-face face-bottom face-DOT">
        <div class="die-face-content"><span class="die-pip"></span></div>
      </div>
    `;

    const badge = document.createElement('div');
    badge.className = 'die-badge';

    return { unit, shadow, cube, badge };
  }

  class DiceStage {
    constructor(stageEl, trayEl) {
      this.stageEl = stageEl;
      this.trayEl = trayEl;
      this.dice = [];
      this.isRolling = false;
      this.activeCount = 3;
      this.rafId = null;

      this.setDiceCount(3);
      window.addEventListener('resize', () => {
        if (!this.isRolling) {
          this._positionIdleDice();
        }
      });
    }

    _getSlots(count) {
      const width = this.trayEl.clientWidth || 340;
      const height = this.trayEl.clientHeight || 280;
      const spread = Math.min(138, Math.max(76, width * 0.28));
      const yOffset = Math.min(-8, -height * 0.04);

      if (count === 1) {
        return [{ x: 0, y: yOffset }];
      }
      if (count === 2) {
        return [
          { x: -spread * 0.65, y: yOffset },
          { x: spread * 0.65, y: yOffset },
        ];
      }
      // On narrow mobile screens, stagger the middle die slightly so all 3 fit comfortably
      if (width < 360) {
        return [
          { x: -spread * 0.85, y: yOffset - 38 },
          { x: 0, y: yOffset + 40 },
          { x: spread * 0.85, y: yOffset - 38 },
        ];
      }
      return [
        { x: -spread, y: yOffset - 4 },
        { x: 0, y: yOffset + 4 },
        { x: spread, y: yOffset - 4 },
      ];
    }

    setDiceCount(count) {
      if (this.isRolling) return;
      this.activeCount = Math.max(1, Math.min(3, count));
      this.stageEl.innerHTML = '';
      this.dice = [];

      const initialFaces = [DIE_FACES[0], DIE_FACES[2], DIE_FACES[1]]; // L, C, R showcase

      for (let i = 0; i < this.activeCount; i++) {
        const parts = createDieMarkup();
        this.stageEl.appendChild(parts.shadow);
        this.stageEl.appendChild(parts.unit);
        this.stageEl.appendChild(parts.badge);
        parts.unit.appendChild(parts.cube);

        const face = initialFaces[i % initialFaces.length];
        this.dice.push({
          ...parts,
          x: 0,
          y: 0,
          z: 0,
          rx: face.rx,
          ry: face.ry,
          rz: (i - 1) * 4,
          outcome: face,
        });
      }

      this._positionIdleDice();
    }

    _positionIdleDice() {
      const slots = this._getSlots(this.dice.length);
      this.dice.forEach((die, i) => {
        const slot = slots[i];
        die.x = slot.x;
        die.y = slot.y;
        die.z = 0;
        this._applyTransform(die);
        die.badge.classList.remove('visible');
      });
    }

    _applyTransform(die) {
      die.unit.style.transform = `translate3d(${die.x.toFixed(1)}px, ${die.y.toFixed(1)}px, ${die.z.toFixed(1)}px)`;
      die.cube.style.transform = `rotateZ(${die.rz.toFixed(1)}deg) rotateX(${die.rx.toFixed(1)}deg) rotateY(${die.ry.toFixed(1)}deg)`;

      // Ground shadow shifts slightly down-right and softens with altitude z
      const heightFactor = Math.min(1, die.z / 160);
      const sx = die.x + 8 + heightFactor * 22;
      const sy = die.y + 12 + heightFactor * 26;
      const scale = 1 + heightFactor * 0.28;
      const opacity = Math.max(0.18, 0.72 - heightFactor * 0.45);
      die.shadow.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0px) scale(${scale.toFixed(2)})`;
      die.shadow.style.opacity = opacity.toFixed(2);

      // Keep badge anchored beneath resting spot
      die.badge.style.left = `calc(50% + ${die.x.toFixed(1)}px)`;
      die.badge.style.top = `calc(50% + ${die.y.toFixed(1)}px)`;
    }

    /**
     * Rolls the active dice with full 3D physics animation.
     * Resolves with an array of face objects: [{ id: 'L'|'R'|'C'|'DOT', label: ... }]
     */
    roll(countOverride) {
      if (this.isRolling) return Promise.resolve(null);
      if (typeof countOverride === 'number' && countOverride !== this.activeCount) {
        this.setDiceCount(countOverride);
      }

      this.isRolling = true;
      this.trayEl.classList.add('rolling');

      const trayH = this.trayEl.clientHeight || 280;
      const width = this.trayEl.clientWidth || 340;
      const height = trayH;
      const slots = this._getSlots(this.dice.length);

      if (window.LRCSound) {
        window.LRCSound.playShake(this.dice.length);
      }

      const startTime = performance.now();

      const plans = this.dice.map((die, i) => {
        die.badge.classList.remove('visible', 'badge-L', 'badge-R', 'badge-C', 'badge-DOT');

        const outcome = DIE_FACES[randomInt(DIE_FACES.length)];
        const slot = slots[i];

        // Organic resting jitter clamped safely inside tray bounds
        const maxJitterX = width < 380 ? 8 : 14;
        const maxJitterY = height < 260 ? 10 : 18;
        const endX = slot.x + randomRange(-maxJitterX, maxJitterX);
        const endY = slot.y + randomRange(-maxJitterY, maxJitterY);

        // Launch from lower side of tray
        const startX = endX * 0.55 + randomRange(-30, 30);
        const startY = trayH * 0.38 + randomRange(8, 30);

        // Add multiple full 360-degree spins so every roll tumbles vigorously
        const spinsX = (2 + randomInt(3)) * 360 * (Math.random() < 0.5 ? 1 : -1);
        const spinsY = (2 + randomInt(3)) * 360 * (Math.random() < 0.5 ? 1 : -1);
        const endRz = randomRange(-11, 11);
        const startRz = endRz + (1 + randomInt(2)) * 360 * (Math.random() < 0.5 ? 1 : -1);

        const delay = i * 55 + randomRange(0, 35);
        const duration = 1080 + randomRange(0, 240);

        return {
          die,
          outcome,
          delay,
          duration,
          startX,
          startY,
          endX,
          endY,
          startRx: outcome.rx - spinsX,
          startRy: outcome.ry - spinsY,
          endRx: outcome.rx,
          endRy: outcome.ry,
          startRz,
          endRz,
          bouncesPlayed: [false, false, false],
        };
      });

      return new Promise((resolve) => {
        const tick = (now) => {
          let allDone = true;

          plans.forEach((p) => {
            const elapsed = now - startTime - p.delay;
            if (elapsed < 0) {
              allDone = false;
              p.die.x = p.startX;
              p.die.y = p.startY;
              p.die.z = 20;
              p.die.rx = p.startRx;
              p.die.ry = p.startRy;
              p.die.rz = p.startRz;
              this._applyTransform(p.die);
              return;
            }

            const t = Math.min(1, elapsed / p.duration);
            if (t < 1) allDone = false;

            const moveEase = easeOutCubic(t);
            const rotEase = easeOutQuint(t);

            p.die.x = p.startX + (p.endX - p.startX) * moveEase;
            p.die.y = p.startY + (p.endY - p.startY) * moveEase;
            p.die.z = bounceHeight(t);

            p.die.rx = p.startRx + (p.endRx - p.startRx) * rotEase;
            p.die.ry = p.startRy + (p.endRy - p.startRy) * rotEase;
            p.die.rz = p.startRz + (p.endRz - p.startRz) * rotEase;

            this._applyTransform(p.die);

            // Trigger bounce clacks at the exact felt contact frames
            if (window.LRCSound) {
              if (t >= 0.5 && !p.bouncesPlayed[0]) {
                p.bouncesPlayed[0] = true;
                window.LRCSound.playBounce(0.95);
              } else if (t >= 0.77 && !p.bouncesPlayed[1]) {
                p.bouncesPlayed[1] = true;
                window.LRCSound.playBounce(0.5);
              } else if (t >= 0.92 && !p.bouncesPlayed[2]) {
                p.bouncesPlayed[2] = true;
                window.LRCSound.playBounce(0.22);
              }
            }
          });

          if (!allDone) {
            this.rafId = requestAnimationFrame(tick);
          } else {
            this.isRolling = false;
            this.trayEl.classList.remove('rolling');

            // Reveal outcome badges under each die
            const outcomes = plans.map((p) => {
              p.die.outcome = p.outcome;
              p.die.badge.textContent = p.outcome.label;
              p.die.badge.classList.add(`badge-${p.outcome.id}`, 'visible');
              return p.outcome;
            });

            resolve(outcomes);
          }
        };

        this.rafId = requestAnimationFrame(tick);
      });
    }
  }

  window.LRCDiceStage = DiceStage;
})();
