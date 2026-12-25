/**
 * Left, Right, Center — Application Controller
 * Supports both "Dice Only" mode (for playing with physical chips/dollars)
 * and "Family Game" mode (full turn, chip, and center-pot tracker).
 */
(function () {
  const AVATAR_COLORS = [
    '#2563eb', '#dc2626', '#059669', '#d97706',
    '#7c3aed', '#db2777', '#0891b2', '#65a30d',
    '#ea580c', '#4f46e5', '#be123c', '#0d9488',
  ];

  const STORAGE_KEY = 'lrc_family_settings_v1';

  // DOM References
  const mainGrid = document.querySelector('.main-grid');
  const modeDiceBtn = document.getElementById('mode-dice-btn');
  const modeGameBtn = document.getElementById('mode-game-btn');
  const soundToggleBtn = document.getElementById('sound-toggle');
  const iconSoundOn = soundToggleBtn.querySelector('.icon-sound-on');
  const iconSoundOff = soundToggleBtn.querySelector('.icon-sound-off');
  const rulesBtn = document.getElementById('rules-btn');

  const turnBanner = document.getElementById('turn-banner');
  const turnAvatar = document.getElementById('turn-avatar');
  const turnPlayerName = document.getElementById('turn-player-name');
  const turnPlayerChips = document.getElementById('turn-player-chips');
  const headerPotCount = document.getElementById('header-pot-count');

  const diceCountBar = document.getElementById('dice-count-bar');
  const countPills = Array.from(document.querySelectorAll('.count-pill'));

  const diceTray = document.getElementById('dice-tray');
  const diceStageEl = document.getElementById('dice-stage');
  const trayHint = document.getElementById('tray-hint');

  const resultBanner = document.getElementById('result-banner');
  const resultHeadline = document.getElementById('result-headline');
  const resultDetails = document.getElementById('result-details');

  const rollBtn = document.getElementById('roll-btn');
  const rollBtnText = document.getElementById('roll-btn-text');
  const undoBtn = document.getElementById('undo-btn');
  const newGameBtn = document.getElementById('new-game-btn');

  const historyPanel = document.getElementById('history-panel');
  const historyList = document.getElementById('history-list');
  const clearHistoryBtn = document.getElementById('clear-history-btn');

  const gameSidebar = document.getElementById('game-sidebar');
  const potChipsDisplay = document.getElementById('pot-chips-display');
  const playersListEl = document.getElementById('players-list');
  const gameLogListEl = document.getElementById('game-log-list');

  // Modals
  const setupModal = document.getElementById('setup-modal');
  const closeSetupBtn = document.getElementById('close-setup-btn');
  const cancelSetupBtn = document.getElementById('cancel-setup-btn');
  const startGameBtn = document.getElementById('start-game-btn');
  const chipsMinusBtn = document.getElementById('chips-minus');
  const chipsPlusBtn = document.getElementById('chips-plus');
  const startingChipsInput = document.getElementById('starting-chips-input');
  const addPlayerBtn = document.getElementById('add-player-btn');
  const setupPlayersList = document.getElementById('setup-players-list');

  const rulesModal = document.getElementById('rules-modal');
  const closeRulesBtn = document.getElementById('close-rules-btn');
  const gotItRulesBtn = document.getElementById('got-it-rules-btn');

  const winnerModal = document.getElementById('winner-modal');
  const winnerTitle = document.getElementById('winner-title');
  const winnerSubtitle = document.getElementById('winner-subtitle');
  const winnerPotAmount = document.getElementById('winner-pot-amount');
  const playAgainBtn = document.getElementById('play-again-btn');
  const changePlayersBtn = document.getElementById('change-players-btn');

  // Initialize 3D Dice Engine
  const diceStage = new window.LRCDiceStage(diceStageEl, diceTray);

  // App State
  const state = {
    mode: 'dice', // 'dice' | 'game'
    soundOn: true,
    diceOnlyCount: 3,
    rollHistory: [],

    // Family Game State
    startingChips: 3,
    savedNames: ['Mom', 'Dad', 'Alex', 'Sam'],
    players: [],
    currentPlayerIndex: 0,
    pot: 0,
    gameLog: [],
    undoStack: [],
    winner: null,
    gameInitialized: false,
  };

  // Load saved family names if available
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.names) && saved.names.length >= 3) {
      state.savedNames = saved.names.slice(0, 12);
    }
    if (saved && typeof saved.startingChips === 'number') {
      state.startingChips = Math.max(1, Math.min(10, saved.startingChips));
    }
  } catch (_) {}

  function savePreferences() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          names: state.savedNames,
          startingChips: state.startingChips,
        })
      );
    } catch (_) {}
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function countOutcomes(outcomes) {
    const counts = { L: 0, R: 0, C: 0, DOT: 0 };
    outcomes.forEach((o) => {
      counts[o.id] = (counts[o.id] || 0) + 1;
    });
    return counts;
  }

  // --- Mode Switching ---
  function setMode(newMode) {
    if (diceStage.isRolling) return;
    state.mode = newMode;

    modeDiceBtn.classList.toggle('active', newMode === 'dice');
    modeDiceBtn.setAttribute('aria-selected', String(newMode === 'dice'));
    modeGameBtn.classList.toggle('active', newMode === 'game');
    modeGameBtn.setAttribute('aria-selected', String(newMode === 'game'));

    const isGame = newMode === 'game';
    mainGrid.classList.toggle('game-active', isGame);
    turnBanner.classList.toggle('hidden', !isGame);
    gameSidebar.classList.toggle('hidden', !isGame);
    undoBtn.classList.toggle('hidden', !isGame);
    newGameBtn.classList.toggle('hidden', !isGame);

    diceCountBar.classList.toggle('hidden', isGame);
    historyPanel.classList.toggle('hidden', isGame);

    if (isGame) {
      if (!state.gameInitialized) {
        startNewGame(state.savedNames, state.startingChips);
      } else {
        renderGameUI();
      }
    } else {
      diceStage.setDiceCount(state.diceOnlyCount);
      updateDiceOnlyUI();
      setResultBanner('idle', 'Ready to roll!', 'Choose how many dice to roll, then hit Roll Dice.');
    }
  }

  // --- Dice Only Mode ---
  function updateDiceOnlyUI() {
    countPills.forEach((pill) => {
      pill.classList.toggle('active', Number(pill.dataset.count) === state.diceOnlyCount);
    });
    const label = state.diceOnlyCount === 1 ? 'Roll 1 Die' : `Roll ${state.diceOnlyCount} Dice`;
    rollBtnText.textContent = label;
    rollBtn.disabled = false;
  }

  function renderHistory() {
    if (state.rollHistory.length === 0) {
      historyList.innerHTML = '<span class="history-empty">No rolls yet</span>';
      return;
    }

    historyList.innerHTML = state.rollHistory
      .map((entry) => {
        const diceHtml = entry
          .map((id) => {
            const symbol = id === 'DOT' ? '•' : id;
            return `<span class="history-die ${id}">${symbol}</span>`;
          })
          .join('');
        return `<div class="history-entry">${diceHtml}</div>`;
      })
      .join('');
  }

  // --- Family Game Mode ---
  function startNewGame(names, startingChips) {
    state.savedNames = names.map((n, i) => n.trim() || `Player ${i + 1}`);
    state.startingChips = Math.max(1, Math.min(10, startingChips));
    savePreferences();

    state.players = state.savedNames.map((name, i) => ({
      name,
      chips: state.startingChips,
      color: AVATAR_COLORS[i % AVATAR_COLORS.length],
    }));
    state.currentPlayerIndex = 0;
    state.pot = 0;
    state.gameLog = [];
    state.undoStack = [];
    state.winner = null;
    state.gameInitialized = true;

    winnerModal.classList.add('hidden');
    stopConfetti();

    const first = state.players[0];
    const firstDice = Math.max(1, Math.min(3, first.chips));
    diceStage.setDiceCount(firstDice);
    setResultBanner(
      'idle',
      `${first.name} rolls first!`,
      `Rolling ${firstDice} ${firstDice === 1 ? 'die' : 'dice'} — tap the table or hit Roll.`
    );
    renderGameUI();
  }

  function getLeftIndex(idx) {
    return (idx + 1) % state.players.length;
  }

  function getRightIndex(idx) {
    return (idx - 1 + state.players.length) % state.players.length;
  }

  function renderGameUI() {
    if (!state.players.length) return;
    const current = state.players[state.currentPlayerIndex];
    const leftIdx = getLeftIndex(state.currentPlayerIndex);
    const rightIdx = getRightIndex(state.currentPlayerIndex);

    // Turn Banner
    turnAvatar.textContent = current.name.charAt(0).toUpperCase();
    turnAvatar.style.background = current.color;
    turnPlayerName.textContent = current.name;
    turnPlayerChips.textContent = current.chips;
    headerPotCount.textContent = state.pot;
    potChipsDisplay.textContent = state.pot;

    // Dice Count based on current player's chips (keep rolled dice visible until next roll)
    const diceCount = Math.max(1, Math.min(3, current.chips));

    if (state.winner) {
      rollBtnText.textContent = `${state.winner.name} Wins!`;
      rollBtn.disabled = true;
    } else {
      rollBtnText.textContent = `Roll ${diceCount} ${diceCount === 1 ? 'Die' : 'Dice'} (${current.name})`;
      rollBtn.disabled = false;
    }

    undoBtn.disabled = state.undoStack.length === 0;

    // Players List
    playersListEl.innerHTML = state.players
      .map((p, idx) => {
        const isTurn = idx === state.currentPlayerIndex && !state.winner;
        const isZero = p.chips === 0;
        let tagHtml = '';
        if (isTurn) {
          tagHtml = '<span class="player-tag is-turn">Rolling now</span>';
        } else if (idx === leftIdx && !state.winner) {
          tagHtml = `<span class="player-tag is-left">← Left of ${escapeHtml(current.name)}</span>`;
        } else if (idx === rightIdx && !state.winner) {
          tagHtml = `<span class="player-tag is-right">Right of ${escapeHtml(current.name)} →</span>`;
        } else if (isZero) {
          tagHtml = '<span class="player-tag">0 chips (still in!)</span>';
        }

        return `
          <li class="player-row ${isTurn ? 'active-turn' : ''} ${isZero ? 'zero-chips' : ''}">
            <div class="player-row-left">
              <span class="player-avatar" style="background:${p.color}">${escapeHtml(p.name.charAt(0).toUpperCase())}</span>
              <div class="player-name-wrap">
                <span class="player-name">${escapeHtml(p.name)}</span>
                ${tagHtml}
              </div>
            </div>
            <div class="player-chips-badge">
              <span class="chip-dot"></span>
              <span>${p.chips}</span>
            </div>
          </li>
        `;
      })
      .join('');

    // Game Log
    if (state.gameLog.length === 0) {
      gameLogListEl.innerHTML = '<li class="log-empty">Roll the dice to start the game!</li>';
    } else {
      gameLogListEl.innerHTML = state.gameLog.map((line) => `<li>${line}</li>`).join('');
    }
  }

  function setResultBanner(variant, headline, detailsHtml) {
    resultBanner.className = `result-banner ${variant}`;
    resultHeadline.textContent = headline;
    resultDetails.innerHTML = detailsHtml;
  }

  function buildChipsSummaryHtml(counts, leftName, rightName) {
    const parts = [];
    if (counts.L > 0) {
      const target = leftName ? ` to ${escapeHtml(leftName)}` : ' Left';
      parts.push(`<span class="result-chip chip-L">← Pass ${counts.L}${target}</span>`);
    }
    if (counts.R > 0) {
      const target = rightName ? ` to ${escapeHtml(rightName)}` : ' Right';
      parts.push(`<span class="result-chip chip-R">Pass ${counts.R}${target} →</span>`);
    }
    if (counts.C > 0) {
      parts.push(`<span class="result-chip chip-C">★ Put ${counts.C} in Center</span>`);
    }
    if (counts.DOT > 0) {
      parts.push(`<span class="result-chip chip-DOT">• ${counts.DOT} Safe</span>`);
    }
    return parts.join('');
  }

  // --- Perform Roll ---
  async function handleRoll() {
    if (diceStage.isRolling) return;
    if (state.mode === 'game' && state.winner) return;

    rollBtn.disabled = true;
    trayHint.textContent = 'Rolling...';

    const countToRoll =
      state.mode === 'dice'
        ? state.diceOnlyCount
        : Math.max(1, Math.min(3, state.players[state.currentPlayerIndex].chips));

    setResultBanner('idle', 'Rolling the dice...', 'Watch where they land!');

    const outcomes = await diceStage.roll(countToRoll);
    if (!outcomes) return;

    trayHint.textContent = 'Tap the table or press Space to roll';
    const counts = countOutcomes(outcomes);
    const totalMoved = counts.L + counts.R + counts.C;

    if (window.LRCSound) {
      window.LRCSound.playSettle(totalMoved > 0);
    }

    if (state.mode === 'dice') {
      // Dice Only Mode
      state.rollHistory.unshift(outcomes.map((o) => o.id));
      if (state.rollHistory.length > 10) state.rollHistory.pop();
      renderHistory();

      if (totalMoved === 0) {
        setResultBanner(
          'all-safe',
          'All Safe! Keep your chips 🎉',
          buildChipsSummaryHtml(counts)
        );
      } else {
        setResultBanner(
          'has-action',
          `Pass ${totalMoved} ${totalMoved === 1 ? 'chip' : 'chips'}!`,
          buildChipsSummaryHtml(counts)
        );
      }
      rollBtn.disabled = false;
      return;
    }

    // Family Game Mode: Save snapshot for Undo
    state.undoStack.push({
      players: state.players.map((p) => ({ ...p })),
      currentPlayerIndex: state.currentPlayerIndex,
      pot: state.pot,
      gameLog: [...state.gameLog],
    });
    if (state.undoStack.length > 25) state.undoStack.shift();

    const rollerIdx = state.currentPlayerIndex;
    const roller = state.players[rollerIdx];
    const leftPlayer = state.players[getLeftIndex(rollerIdx)];
    const rightPlayer = state.players[getRightIndex(rollerIdx)];

    // Transfer chips
    roller.chips -= totalMoved;
    leftPlayer.chips += counts.L;
    rightPlayer.chips += counts.R;
    state.pot += counts.C;

    // Log the roll
    const actionBits = [];
    if (counts.L > 0) actionBits.push(`${counts.L} → ${escapeHtml(leftPlayer.name)} (L)`);
    if (counts.R > 0) actionBits.push(`${counts.R} → ${escapeHtml(rightPlayer.name)} (R)`);
    if (counts.C > 0) actionBits.push(`${counts.C} → Center`);
    const logSummary = actionBits.length ? actionBits.join(', ') : 'All Safe!';
    state.gameLog.unshift(`<strong>${escapeHtml(roller.name)}</strong> rolled: ${logSummary}`);
    if (state.gameLog.length > 40) state.gameLog.pop();

    // Check for winner (exactly 1 player still holding chips)
    const playersWithChips = state.players.filter((p) => p.chips > 0);
    if (playersWithChips.length === 1) {
      const champ = playersWithChips[0];
      state.winner = champ;
      setResultBanner(
        'has-action',
        `🏆 ${champ.name} wins the game!`,
        `${escapeHtml(champ.name)} is the last player with chips and takes the ${state.pot}-chip Center Pot!`
      );
      renderGameUI();
      showWinnerModal(champ, state.pot);
      return;
    }

    // Advance to next player with chips > 0
    let nextIdx = (rollerIdx + 1) % state.players.length;
    const skippedNames = [];
    let guard = 0;
    while (state.players[nextIdx].chips === 0 && guard < state.players.length) {
      skippedNames.push(state.players[nextIdx].name);
      nextIdx = (nextIdx + 1) % state.players.length;
      guard++;
    }
    state.currentPlayerIndex = nextIdx;

    if (skippedNames.length > 0) {
      state.gameLog.unshift(
        `<em>Skipped (0 chips): ${skippedNames.map(escapeHtml).join(', ')}</em>`
      );
    }

    const headline =
      totalMoved === 0
        ? `${roller.name} is All Safe! Next up: ${state.players[nextIdx].name}`
        : `${roller.name}'s Roll — Next up: ${state.players[nextIdx].name}`;

    setResultBanner(
      totalMoved === 0 ? 'all-safe' : 'has-action',
      headline,
      buildChipsSummaryHtml(counts, leftPlayer.name, rightPlayer.name)
    );

    renderGameUI();
  }

  function handleUndo() {
    if (diceStage.isRolling || state.undoStack.length === 0) return;
    const prev = state.undoStack.pop();
    state.players = prev.players;
    state.currentPlayerIndex = prev.currentPlayerIndex;
    state.pot = prev.pot;
    state.gameLog = prev.gameLog;
    state.winner = null;
    winnerModal.classList.add('hidden');
    stopConfetti();

    const current = state.players[state.currentPlayerIndex];
    diceStage.setDiceCount(Math.max(1, Math.min(3, current.chips)));
    setResultBanner('idle', 'Last roll undone', `It is ${current.name}'s turn again.`);
    renderGameUI();
  }

  // --- Setup Modal ---
  let draftNames = [];
  let draftStartingChips = 3;

  function openSetupModal() {
    draftNames = [...state.savedNames];
    draftStartingChips = state.startingChips;
    startingChipsInput.value = draftStartingChips;
    renderSetupPlayers();
    setupModal.classList.remove('hidden');
  }

  function closeSetupModal() {
    setupModal.classList.add('hidden');
  }

  function renderSetupPlayers() {
    setupPlayersList.innerHTML = draftNames
      .map(
        (name, idx) => `
        <div class="setup-player-item">
          <span class="setup-seat-num">${idx + 1}.</span>
          <input
            type="text"
            class="setup-player-input"
            value="${escapeHtml(name)}"
            placeholder="Player ${idx + 1}"
            maxlength="20"
            data-idx="${idx}"
          />
          <button
            type="button"
            class="remove-player-btn"
            data-remove="${idx}"
            title="Remove player"
            ${draftNames.length <= 3 ? 'disabled' : ''}
          >✕</button>
        </div>
      `
      )
      .join('');

    addPlayerBtn.disabled = draftNames.length >= 12;

    setupPlayersList.querySelectorAll('.setup-player-input').forEach((input) => {
      input.addEventListener('input', (e) => {
        draftNames[Number(e.target.dataset.idx)] = e.target.value;
      });
    });

    setupPlayersList.querySelectorAll('.remove-player-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        if (draftNames.length <= 3) return;
        draftNames.splice(Number(e.currentTarget.dataset.remove), 1);
        renderSetupPlayers();
      });
    });
  }

  // --- Winner Modal & Confetti ---
  function showWinnerModal(champ, potCount) {
    winnerTitle.textContent = `${champ.name} Wins!`;
    winnerSubtitle.textContent = `Last player holding chips (${champ.chips} in hand)`;
    winnerPotAmount.textContent = `${potCount} ${potCount === 1 ? 'chip' : 'chips'}`;
    winnerModal.classList.remove('hidden');

    if (window.LRCSound) {
      window.LRCSound.playWinFanfare();
    }
    startConfetti();
  }

  let confettiRaf = null;
  function startConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#fbbf24', '#34d399', '#60a5fa', '#f87171', '#f472b6', '#ffffff'];
    const pieces = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.5,
      w: 7 + Math.random() * 6,
      h: 10 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 3.5,
      vy: 2.8 + Math.random() * 3.5,
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 10,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let active = false;
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        if (p.y < canvas.height + 30) active = true;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (active) {
        confettiRaf = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    cancelAnimationFrame(confettiRaf);
    confettiRaf = requestAnimationFrame(draw);
  }

  function stopConfetti() {
    cancelAnimationFrame(confettiRaf);
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // --- Event Listeners ---
  modeDiceBtn.addEventListener('click', () => setMode('dice'));
  modeGameBtn.addEventListener('click', () => setMode('game'));

  soundToggleBtn.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    if (window.LRCSound) window.LRCSound.setEnabled(state.soundOn);
    soundToggleBtn.setAttribute('aria-pressed', String(state.soundOn));
    iconSoundOn.classList.toggle('hidden', !state.soundOn);
    iconSoundOff.classList.toggle('hidden', state.soundOn);
  });

  countPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      if (diceStage.isRolling) return;
      state.diceOnlyCount = Number(pill.dataset.count);
      diceStage.setDiceCount(state.diceOnlyCount);
      updateDiceOnlyUI();
    });
  });

  rollBtn.addEventListener('click', handleRoll);
  diceTray.addEventListener('click', handleRoll);
  diceTray.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      handleRoll();
    }
  });

  // Global Spacebar shortcut to roll when no modal/input is focused
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
    if (
      !setupModal.classList.contains('hidden') ||
      !rulesModal.classList.contains('hidden') ||
      !winnerModal.classList.contains('hidden')
    ) {
      return;
    }
    e.preventDefault();
    handleRoll();
  });

  // Shake-to-roll support on mobile devices
  let lastShakeTime = 0;
  window.addEventListener('devicemotion', (e) => {
    const acc = e.accelerationIncludingGravity;
    if (!acc) return;
    const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
    const now = Date.now();
    if (mag > 25 && now - lastShakeTime > 1500) {
      lastShakeTime = now;
      handleRoll();
    }
  });

  undoBtn.addEventListener('click', handleUndo);
  newGameBtn.addEventListener('click', openSetupModal);

  clearHistoryBtn.addEventListener('click', () => {
    state.rollHistory = [];
    renderHistory();
  });

  // Setup modal controls
  closeSetupBtn.addEventListener('click', closeSetupModal);
  cancelSetupBtn.addEventListener('click', closeSetupModal);
  chipsMinusBtn.addEventListener('click', () => {
    draftStartingChips = Math.max(1, draftStartingChips - 1);
    startingChipsInput.value = draftStartingChips;
  });
  chipsPlusBtn.addEventListener('click', () => {
    draftStartingChips = Math.min(10, draftStartingChips + 1);
    startingChipsInput.value = draftStartingChips;
  });
  addPlayerBtn.addEventListener('click', () => {
    if (draftNames.length >= 12) return;
    draftNames.push(`Player ${draftNames.length + 1}`);
    renderSetupPlayers();
  });
  startGameBtn.addEventListener('click', () => {
    closeSetupModal();
    startNewGame(draftNames, draftStartingChips);
  });

  // Rules modal controls
  rulesBtn.addEventListener('click', () => rulesModal.classList.remove('hidden'));
  closeRulesBtn.addEventListener('click', () => rulesModal.classList.add('hidden'));
  gotItRulesBtn.addEventListener('click', () => rulesModal.classList.add('hidden'));

  // Winner modal controls
  playAgainBtn.addEventListener('click', () => {
    startNewGame(state.savedNames, state.startingChips);
  });
  changePlayersBtn.addEventListener('click', () => {
    winnerModal.classList.add('hidden');
    stopConfetti();
    openSetupModal();
  });

  // Close modals on backdrop click
  [setupModal, rulesModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  });

  // Initial render
  updateDiceOnlyUI();
  renderHistory();
})();
