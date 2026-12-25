/**
 * Left, Right, Center — Simple Mobile-First Dice Roller
 */
(function () {
  const soundToggleBtn = document.getElementById('sound-toggle');
  const iconSoundOn = soundToggleBtn.querySelector('.icon-sound-on');
  const iconSoundOff = soundToggleBtn.querySelector('.icon-sound-off');
  const rulesBtn = document.getElementById('rules-btn');

  const countPills = Array.from(document.querySelectorAll('.count-pill'));
  const diceTray = document.getElementById('dice-tray');
  const diceStageEl = document.getElementById('dice-stage');
  const trayHint = document.getElementById('tray-hint');

  const resultBanner = document.getElementById('result-banner');
  const resultHeadline = document.getElementById('result-headline');
  const resultDetails = document.getElementById('result-details');

  const rollBtn = document.getElementById('roll-btn');
  const rollBtnText = document.getElementById('roll-btn-text');

  const rulesModal = document.getElementById('rules-modal');
  const closeRulesBtn = document.getElementById('close-rules-btn');
  const gotItRulesBtn = document.getElementById('got-it-rules-btn');

  const diceStage = new window.LRCDiceStage(diceStageEl, diceTray);

  let soundOn = true;
  let diceCount = 3;

  function updateCountUI() {
    countPills.forEach((pill) => {
      pill.classList.toggle('active', Number(pill.dataset.count) === diceCount);
    });
    rollBtnText.textContent = diceCount === 1 ? 'Roll 1 Die' : `Roll ${diceCount} Dice`;
  }

  function setResultBanner(variant, headline, detailsHtml) {
    resultBanner.className = `result-banner ${variant}`;
    resultHeadline.textContent = headline;
    resultDetails.innerHTML = detailsHtml;
  }

  function buildChipsSummaryHtml(counts) {
    const parts = [];
    if (counts.L > 0) parts.push(`<span class="result-chip chip-L">← Pass ${counts.L} Left</span>`);
    if (counts.R > 0) parts.push(`<span class="result-chip chip-R">Pass ${counts.R} Right →</span>`);
    if (counts.C > 0) parts.push(`<span class="result-chip chip-C">★ Put ${counts.C} Center</span>`);
    if (counts.DOT > 0) parts.push(`<span class="result-chip chip-DOT">• ${counts.DOT} Safe</span>`);
    return parts.join('');
  }

  async function handleRoll() {
    if (diceStage.isRolling) return;

    rollBtn.disabled = true;
    trayHint.textContent = 'Rolling...';
    setResultBanner('idle', 'Rolling...', 'Watch where they land!');

    const outcomes = await diceStage.roll(diceCount);
    if (!outcomes) return;

    trayHint.textContent = 'Tap table, shake, or press Roll';

    const counts = { L: 0, R: 0, C: 0, DOT: 0 };
    outcomes.forEach((o) => {
      counts[o.id] = (counts[o.id] || 0) + 1;
    });

    const totalMoved = counts.L + counts.R + counts.C;
    if (window.LRCSound) {
      window.LRCSound.playSettle(totalMoved > 0);
    }

    if (totalMoved === 0) {
      setResultBanner('all-safe', 'All Safe! Keep your chips 🎉', buildChipsSummaryHtml(counts));
    } else {
      setResultBanner(
        'has-action',
        `Pass ${totalMoved} ${totalMoved === 1 ? 'chip' : 'chips'}!`,
        buildChipsSummaryHtml(counts)
      );
    }

    rollBtn.disabled = false;
  }

  // Event Listeners
  soundToggleBtn.addEventListener('click', () => {
    soundOn = !soundOn;
    if (window.LRCSound) window.LRCSound.setEnabled(soundOn);
    soundToggleBtn.setAttribute('aria-pressed', String(soundOn));
    iconSoundOn.classList.toggle('hidden', !soundOn);
    iconSoundOff.classList.toggle('hidden', soundOn);
  });

  countPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      if (diceStage.isRolling) return;
      diceCount = Number(pill.dataset.count);
      diceStage.setDiceCount(diceCount);
      updateCountUI();
      setResultBanner('idle', 'Ready to roll!', `Rolling ${diceCount} ${diceCount === 1 ? 'die' : 'dice'}.`);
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

  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    if (!rulesModal.classList.contains('hidden')) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'BUTTON') return;
    e.preventDefault();
    handleRoll();
  });

  // Shake-to-roll on mobile phones
  let lastShakeTime = 0;
  window.addEventListener('devicemotion', (e) => {
    const acc = e.accelerationIncludingGravity;
    if (!acc) return;
    const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
    const now = Date.now();
    if (mag > 24 && now - lastShakeTime > 1500) {
      lastShakeTime = now;
      handleRoll();
    }
  });

  // Rules Modal
  rulesBtn.addEventListener('click', () => rulesModal.classList.remove('hidden'));
  closeRulesBtn.addEventListener('click', () => rulesModal.classList.add('hidden'));
  gotItRulesBtn.addEventListener('click', () => rulesModal.classList.add('hidden'));
  rulesModal.addEventListener('click', (e) => {
    if (e.target === rulesModal) rulesModal.classList.add('hidden');
  });

  updateCountUI();
})();
