// ============================================================================
// VERDUN 1916 : CEUX QUI RESTENT — Moteur Narratif, Romance & Portrait 3D
// ============================================================================

(() => {
  const STORY = window.VERDUN_STORY;
  const AUDIO = window.verdunAudio;
  const AVATAR = window.VerdunAvatar;
  const SAVE_KEY = "verdun1916_save_v2";
  const AVATAR_KEY = "verdun1916_avatar_v1";

  let state = STORY.initialState();
  let avatarConfig = loadSavedAvatar();
  let draftAvatarConfig = { ...avatarConfig };
  let settings = {
    timersEnabled: true,
    particlesEnabled: true,
    volume: 65
  };

  let typewriterInterval = null;
  let fullCurrentText = "";
  let isTyping = false;
  let activeTimerId = null;
  let activeBgSlot = "a";
  let currentBgUrl = "";

  const el = {
    titleScreen: document.getElementById("title-screen"),
    gameScreen: document.getElementById("game-screen"),
    shooterScreen: document.getElementById("shooter-screen"),
    tankScreen: document.getElementById("tank-screen"),
    summaryScreen: document.getElementById("summary-screen"),
    bgA: document.getElementById("bg-layer-a"),
    bgB: document.getElementById("bg-layer-b"),
    weatherCanvas: document.getElementById("weather-canvas"),
    memoryToasts: document.getElementById("memory-toasts"),
    nameInput: document.getElementById("player-name-input"),
    titleAvatarThumb: document.getElementById("title-avatar-thumb"),
    titleAvatarTrigger: document.getElementById("title-avatar-trigger"),
    btnTitleAvatar: document.getElementById("btn-title-avatar"),
    btnNewGame: document.getElementById("btn-new-game"),
    btnContinue: document.getElementById("btn-continue-game"),
    btnArcadeShooter: document.getElementById("btn-arcade-shooter"),
    btnArcadeTank: document.getElementById("btn-arcade-tank"),
    btnTitleLeaderboard: document.getElementById("btn-title-leaderboard"),
    btnTitleCodex: document.getElementById("btn-title-codex"),
    btnTitleSettings: document.getElementById("btn-title-settings"),
    btnQuit: document.getElementById("btn-quit"),

    hudAct: document.getElementById("hud-act"),
    hudLocation: document.getElementById("hud-location"),
    hudDate: document.getElementById("hud-date"),
    playerCard: document.getElementById("player-card"),
    playerCanvas3d: document.getElementById("player-canvas-3d"),
    playerPortrait: document.getElementById("player-portrait"),
    playerSpeakingBadge: document.getElementById("player-speaking-badge"),
    playerStageName: document.getElementById("player-stage-name"),
    speakerCard: document.getElementById("speaker-card"),
    speakerCanvas3d: document.getElementById("speaker-canvas-3d"),
    speakerPortrait: document.getElementById("speaker-portrait"),
    speakerSpeakingBadge: document.getElementById("speaker-speaking-badge"),
    speakerName: document.getElementById("speaker-name"),
    speakerRole: document.getElementById("speaker-role"),
    speakerRelPill: document.getElementById("speaker-relation-pill"),

    timerWrap: document.getElementById("timer-bar-wrap"),
    timerFill: document.getElementById("timer-fill"),
    dialoguePanel: document.getElementById("dialogue-panel"),
    dialogueSpeakerTag: document.getElementById("dialogue-speaker-tag"),
    dialogueText: document.getElementById("dialogue-text"),
    btnNext: document.getElementById("btn-next"),

    letterComposer: document.getElementById("letter-composer"),
    letterTitle: document.getElementById("letter-title"),
    letterSections: document.getElementById("letter-sections"),
    letterPreview: document.getElementById("letter-preview"),
    btnSendLetter: document.getElementById("btn-send-letter"),

    choicesContainer: document.getElementById("choices-container"),

    btnOpenAvatar: document.getElementById("btn-open-avatar"),
    btnOpenRomance: document.getElementById("btn-open-romance"),
    btnOpenCodex: document.getElementById("btn-open-codex"),
    btnOpenHistory: document.getElementById("btn-open-history"),
    btnToggleParticles: document.getElementById("btn-toggle-particles"),
    particlesLabel: document.getElementById("particles-label"),
    btnToggleAudio: document.getElementById("btn-toggle-audio"),
    audioLabel: document.getElementById("audio-label"),
    btnOpenSettings: document.getElementById("btn-open-settings"),
    btnReturnMenu: document.getElementById("btn-return-menu"),

    avatarDialog: document.getElementById("avatar-dialog"),
    avatarPreviewCanvas: document.getElementById("avatar-preview-canvas"),
    avatarPreviewImg: document.getElementById("avatar-preview-img"),
    avatarNameInput: document.getElementById("avatar-name-input"),
    avatarControlsPane: document.getElementById("avatar-controls-pane"),
    btnAvatarRandom: document.getElementById("btn-avatar-random"),
    btnAvatarSave: document.getElementById("btn-avatar-save"),

    romanceDialog: document.getElementById("romance-dialog"),
    codexDialog: document.getElementById("codex-dialog"),
    leaderboardDialog: document.getElementById("leaderboard-dialog"),
    modalLeaderboardWrap: document.getElementById("modal-leaderboard-wrap"),
    btnClearLeaderboard: document.getElementById("btn-clear-leaderboard"),
    historyDialog: document.getElementById("history-dialog"),
    settingsDialog: document.getElementById("settings-dialog"),
    optVolume: document.getElementById("opt-volume"),
    optTimers: document.getElementById("opt-timers"),
    optParticles: document.getElementById("opt-particles"),
    btnFullscreen: document.getElementById("btn-fullscreen"),

    btnReplay: document.getElementById("btn-replay"),
    btnSummaryMenu: document.getElementById("btn-summary-menu"),

    shooterCanvas: document.getElementById("shooter-canvas"),
    shooterLives: document.getElementById("shooter-lives"),
    shooterScore: document.getElementById("shooter-score"),
    shooterKills: document.getElementById("shooter-kills"),
    shooterTimer: document.getElementById("shooter-timer"),
    shooterBullets: document.getElementById("shooter-bullets"),
    shooterAmmoText: document.getElementById("shooter-ammo-text"),
    btnShooterReload: document.getElementById("btn-shooter-reload"),
    btnShooterQuit: document.getElementById("btn-shooter-quit"),
    shooterResultOverlay: document.getElementById("shooter-result-overlay"),
    shooterResultTitle: document.getElementById("shooter-result-title"),
    shooterResultStats: document.getElementById("shooter-result-stats"),
    shooterLeaderboardBox: document.getElementById("shooter-leaderboard-box"),
    shooterLeaderboardTableWrap: document.getElementById("shooter-leaderboard-table-wrap"),
    btnShooterReplay: document.getElementById("btn-shooter-replay"),
    btnShooterContinue: document.getElementById("btn-shooter-continue"),

    tankGlCanvas: document.getElementById("tank-gl-canvas"),
    tankOverlayCanvas: document.getElementById("tank-overlay-canvas"),
    tankEnemiesLeft: document.getElementById("tank-enemies-left"),
    tankPlayerHp: document.getElementById("tank-player-hp"),
    tankReloadText: document.getElementById("tank-reload-text"),
    btnTankQuit: document.getElementById("btn-tank-quit"),
    tankResultOverlay: document.getElementById("tank-result-overlay"),
    tankResultTitle: document.getElementById("tank-result-title"),
    tankResultDesc: document.getElementById("tank-result-desc"),
    btnTankContinue: document.getElementById("btn-tank-continue")
  };

  const tank3d = window.VerdunTank3D
    ? new window.VerdunTank3D(el.tankGlCanvas, el.tankOverlayCanvas, {
        enemiesLeft: el.tankEnemiesLeft,
        playerHp: el.tankPlayerHp,
        reloadText: el.tankReloadText,
        resultOverlay: el.tankResultOverlay,
        resultTitle: el.tankResultTitle,
        resultDesc: el.tankResultDesc,
        btnContinue: el.btnTankContinue
      })
    : null;

  const ARCADE_SCORES_KEY = "verdun1916_arcade_scores_v1";

  function loadArcadeScores() {
    try {
      const raw = localStorage.getItem(ARCADE_SCORES_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function recordArcadeScore(summary) {
    const entry = {
      id: Date.now(),
      player: (el.nameInput.value || "").trim() || "Julien",
      score: summary.score,
      kills: summary.kills,
      accuracy: summary.accuracy,
      avgReactionMs: summary.avgReactionMs,
      avgReloadMs: summary.avgReloadMs,
      reloadsCount: summary.reloadsCount,
      livesLost: summary.livesLost,
      outcome: summary.outcome
    };
    const scores = loadArcadeScores();
    scores.push(entry);
    scores.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.livesLost !== b.livesLost) return a.livesLost - b.livesLost;
      return (a.avgReactionMs || 99999) - (b.avgReactionMs || 99999);
    });
    const top10 = scores.slice(0, 10);
    try {
      localStorage.setItem(ARCADE_SCORES_KEY, JSON.stringify(top10));
    } catch (_) {}
    return entry.id;
  }

  function renderLeaderboardTable(container, currentRunId = null) {
    if (!container) return;
    const scores = loadArcadeScores();
    if (!scores.length) {
      container.innerHTML = '<p style="padding:14px;margin:0;font-family:var(--font-sans);color:var(--parchment-dim);">Aucun score enregistré en mode Arcade pour le moment. Lancez « Tir de défense (Arcade) » !</p>';
      return;
    }

    const rowsHtml = scores
      .map((s, idx) => {
        const react = s.avgReactionMs !== null && s.avgReactionMs !== undefined ? `${(s.avgReactionMs / 1000).toFixed(2)} s` : "—";
        const reload = s.avgReloadMs !== null && s.avgReloadMs !== undefined
          ? `${(s.avgReloadMs / 1000).toFixed(2)} s (${s.reloadsCount || 0}×)`
          : s.reloadsCount > 0
          ? `Anticipé (${s.reloadsCount}×)`
          : "0×";
        const cls = currentRunId && s.id === currentRunId ? ' class="is-current"' : "";
        return `
          <tr${cls}>
            <td>#${idx + 1}</td>
            <td>${escapeHtml(s.player)}</td>
            <td><strong>${s.score}</strong></td>
            <td>${s.kills} (${s.accuracy}%)</td>
            <td>${react}</td>
            <td>${reload}</td>
            <td>${s.livesLost} / 3</td>
          </tr>
        `;
      })
      .join("");

    container.innerHTML = `
      <table class="leaderboard-table">
        <thead>
          <tr>
            <th>Rang</th>
            <th>Soldat</th>
            <th>Score</th>
            <th>Cibles (Préc.)</th>
            <th>Rapidité tir</th>
            <th>Rechargement</th>
            <th>Vies perdues</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  const portrait3d = window.Portrait3D
    ? new window.Portrait3D(el.speakerCanvas3d, el.speakerPortrait)
    : null;
  const playerPortrait3d = window.Portrait3D
    ? new window.Portrait3D(el.playerCanvas3d, el.playerPortrait)
    : null;
  const avatarPreview3d = window.Portrait3D
    ? new window.Portrait3D(el.avatarPreviewCanvas, el.avatarPreviewImg)
    : null;

  function loadSavedAvatar() {
    try {
      const raw = localStorage.getItem(AVATAR_KEY);
      if (raw && AVATAR) return AVATAR.sanitize(JSON.parse(raw));
    } catch (_) {}
    return AVATAR ? { ...AVATAR.DEFAULTS } : {};
  }

  function saveAvatarToStorage(cfg) {
    try {
      localStorage.setItem(AVATAR_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  function applyPlayerAvatar(cfg, playEntry = false) {
    if (!AVATAR) return;
    avatarConfig = AVATAR.sanitize(cfg);
    state.playerAvatar = { ...avatarConfig };
    const rendered = AVATAR.render(avatarConfig);
    if (playerPortrait3d) {
      playerPortrait3d.setCanvasTextures("player_avatar", rendered.colorCanvas, rendered.depthCanvas, rendered.accent, playEntry, true);
    }
    if (el.titleAvatarThumb) {
      try {
        el.titleAvatarThumb.src = AVATAR.renderBustDataUrl(avatarConfig);
      } catch (_) {}
    }
    syncPlayerStageName();
  }

  function getSceneAmbientTint(bgUrl) {
    const u = String(bgUrl || "");
    if (u.includes("crater")) return [0.86, 0.92, 1.03];
    if (u.includes("assault")) return [1.06, 0.91, 0.83];
    if (u.includes("infirmary") || u.includes("romance")) return [1.04, 0.96, 0.88];
    return [0.95, 0.94, 0.91];
  }

  function syncPlayerStageName() {
    const name = (state.playerName || (el.nameInput ? el.nameInput.value : "") || "Julien").trim() || "Julien";
    if (el.playerStageName) el.playerStageName.textContent = name;
  }

  /**
   * Gère la mise en scène de discussion au centre de l'écran :
   * - "npc"       : l'interlocuteur parle (mis en avant, regarde vers le joueur)
   * - "player"    : le joueur répond / réfléchit à son choix (avatar mis en avant)
   * - "narration" : narration seule (avatar du joueur centré seul)
   */
  function setConversationFocus(mode) {
    const hasNpc = !el.speakerCard.hidden;

    if (!hasNpc || mode === "narration") {
      el.playerCard.classList.remove("is-speaking", "is-listening");
      el.playerSpeakingBadge.hidden = true;
      el.speakerCard.classList.remove("is-speaking", "is-listening");
      el.speakerSpeakingBadge.hidden = true;
      if (playerPortrait3d) {
        playerPortrait3d.setBaseYaw(0);
        playerPortrait3d.setSpeaking(false);
      }
      if (portrait3d) {
        portrait3d.setBaseYaw(0);
        portrait3d.setSpeaking(false);
      }
      return;
    }

    if (mode === "player") {
      el.playerCard.classList.add("is-speaking");
      el.playerCard.classList.remove("is-listening");
      el.playerSpeakingBadge.textContent = "À VOUS DE RÉPONDRE";
      el.playerSpeakingBadge.hidden = false;

      el.speakerCard.classList.remove("is-speaking");
      el.speakerCard.classList.add("is-listening");
      el.speakerSpeakingBadge.hidden = true;

      if (playerPortrait3d) {
        playerPortrait3d.setBaseYaw(0.18);
        playerPortrait3d.setSpeaking(true);
      }
      if (portrait3d) {
        portrait3d.setBaseYaw(-0.18);
        portrait3d.setSpeaking(false);
      }
    } else {
      // mode === "npc"
      el.speakerCard.classList.add("is-speaking");
      el.speakerCard.classList.remove("is-listening");
      el.speakerSpeakingBadge.textContent = "EN TRAIN DE PARLER";
      el.speakerSpeakingBadge.hidden = false;

      el.playerCard.classList.remove("is-speaking");
      el.playerCard.classList.add("is-listening");
      el.playerSpeakingBadge.hidden = true;

      if (playerPortrait3d) {
        playerPortrait3d.setBaseYaw(0.18);
        playerPortrait3d.setSpeaking(false);
      }
      if (portrait3d) {
        portrait3d.setBaseYaw(-0.18);
        portrait3d.setSpeaking(true);
      }
    }
  }

  const shooter = window.VerdunShooter
    ? new window.VerdunShooter(el.shooterCanvas, {
        livesWrap: el.shooterLives,
        score: el.shooterScore,
        kills: el.shooterKills,
        timer: el.shooterTimer,
        bulletsWrap: el.shooterBullets,
        ammoText: el.shooterAmmoText,
        btnReload: el.btnShooterReload,
        resultOverlay: el.shooterResultOverlay,
        resultTitle: el.shooterResultTitle,
        resultStats: el.shooterResultStats,
        btnContinueAfterShoot: el.btnShooterContinue,
        onFinishRender: (summary, isArcade) => {
          if (isArcade) {
            const runId = recordArcadeScore(summary);
            el.shooterLeaderboardBox.hidden = false;
            el.btnShooterReplay.hidden = false;
            renderLeaderboardTable(el.shooterLeaderboardTableWrap, runId);
          } else {
            el.shooterLeaderboardBox.hidden = true;
            el.btnShooterReplay.hidden = true;
          }
        }
      })
    : null;

  // ==========================================================================
  // PONT NATIF C# WEBVIEW2 + LOCALSTORAGE
  // ==========================================================================
  function postHostMessage(msg) {
    if (window.chrome && window.chrome.webview) {
      window.chrome.webview.postMessage(msg);
    }
  }

  if (window.chrome && window.chrome.webview) {
    window.chrome.webview.addEventListener("message", (ev) => {
      const msg = ev.data;
      if (msg && msg.type === "diskSaveLoaded" && msg.data) {
        try {
          const parsed = JSON.parse(msg.data);
          if (parsed && parsed.state && parsed.state.romance) {
            localStorage.setItem(SAVE_KEY, msg.data);
            refreshContinueButton();
          }
        } catch (_) {}
      }
    });
  }

  function saveGame() {
    try {
      const payload = { state, settings, savedAt: new Date().toISOString() };
      const raw = JSON.stringify(payload);
      localStorage.setItem(SAVE_KEY, raw);
      postHostMessage({ action: "saveDisk", payload });
      refreshContinueButton();
    } catch (_) {}
  }

  function loadSavedGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function refreshContinueButton() {
    const saved = loadSavedGame();
    el.btnContinue.hidden = !(saved && saved.state && saved.state.currentNode && saved.state.romance);
  }

  // ==========================================================================
  // DIALOGUES NATIFS (<dialog>) — FALLBACK LIGHT-DISMISS
  // ==========================================================================
  function setupDialogs() {
    const dialogs = document.querySelectorAll('dialog[closedby="any"]');
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dialogs.forEach((dialog) => {
        dialog.addEventListener("click", (event) => {
          if (event.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          const isContent =
            rect.top <= event.clientY &&
            event.clientY <= rect.top + rect.height &&
            rect.left <= event.clientX &&
            event.clientX <= rect.left + rect.width;
          if (!isContent) dialog.close();
        });
      });
    }
  }

  // ==========================================================================
  // TRANSITIONS ENTRE ÉCRANS (VIEW TRANSITIONS API + FOCUS ROUTING)
  // ==========================================================================
  function switchScreen(targetScreen) {
    const applySwitch = () => {
      [el.titleScreen, el.gameScreen, el.shooterScreen, el.tankScreen, el.summaryScreen].forEach((s) => {
        const isTarget = s === targetScreen;
        s.hidden = !isTarget;
        s.classList.toggle("active", isTarget);
      });
    };

    if (portrait3d) portrait3d.setVisible(targetScreen === el.gameScreen && !el.speakerCard.hidden);
    if (playerPortrait3d) playerPortrait3d.setVisible(targetScreen === el.gameScreen);

    if (!document.startViewTransition) {
      applySwitch();
      targetScreen.focus();
      return;
    }
    const vt = document.startViewTransition(applySwitch);
    vt.finished.finally(() => {
      targetScreen.focus();
    });
  }

  // ==========================================================================
  // DÉCORS & PARTICULES MÉTÉO
  // ==========================================================================
  let weatherType = "embers";
  const particles = [];

  function setBackground(url) {
    if (!url || url === currentBgUrl) return;
    currentBgUrl = url;
    const nextLayer = activeBgSlot === "a" ? el.bgB : el.bgA;
    const prevLayer = activeBgSlot === "a" ? el.bgA : el.bgB;
    nextLayer.style.backgroundImage = `url("${url}")`;
    nextLayer.classList.add("active");
    prevLayer.classList.remove("active");
    activeBgSlot = activeBgSlot === "a" ? "b" : "a";
  }

  function initWeatherCanvas() {
    const canvas = el.weatherCanvas;
    const ctx = canvas.getContext("2d");

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    window.addEventListener("resize", resize);
    resize();

    for (let i = 0; i < 85; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 1 + Math.random() * 2.5,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 0.6 + Math.random() * 1.8,
        alpha: 0.25 + Math.random() * 0.6
      });
    }

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (settings.particlesEnabled && !reducedMotionQuery.matches) {
        const w = canvas.width;
        const h = canvas.height;
        for (const p of particles) {
          if (weatherType === "rain") {
            ctx.strokeStyle = `rgba(175, 198, 218, ${p.alpha * 0.55})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - 3, p.y + 14);
            ctx.stroke();
            p.x -= 2.2;
            p.y += 9.5;
          } else if (weatherType === "embers") {
            ctx.fillStyle = `rgba(242, ${120 + Math.floor(p.r * 35)}, 55, ${p.alpha})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
            p.x += Math.sin(p.y * 0.02) * 0.7 + 0.4;
            p.y -= p.vy * 0.9;
          } else if (weatherType === "snow") {
            ctx.fillStyle = `rgba(230, 235, 240, ${p.alpha * 0.75})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
            p.x += Math.sin(p.y * 0.015) * 0.5;
            p.y += p.vy * 0.65;
          } else {
            ctx.fillStyle = `rgba(225, 200, 160, ${p.alpha * 0.35})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 0.8, 0, Math.PI * 2);
            ctx.fill();
            p.x += p.vx * 0.4;
            p.y -= 0.25;
          }

          if (p.y > h + 20) { p.y = -10; p.x = Math.random() * w; }
          if (p.y < -20) { p.y = h + 10; p.x = Math.random() * w; }
          if (p.x > w + 20) p.x = -10;
          if (p.x < -20) p.x = w + 10;
        }
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  // ==========================================================================
  // NOTIFICATIONS TELLTALE & ROMANCE
  // ==========================================================================
  function showMemoryToast(message, isRomance = false) {
    if (!message) return;
    AUDIO.playSfx(isRomance ? "heart" : "memory");

    const toast = document.createElement("div");
    toast.className = "memory-toast";
    if (isRomance) toast.style.borderLeftColor = "#ff9eb0";
    toast.innerHTML = `<span class="memory-icon" aria-hidden="true">${isRomance ? "♥" : "❖"}</span><span>${escapeHtml(message)}</span>`;
    el.memoryToasts.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("fade-out");
      setTimeout(() => toast.remove(), 450);
    }, 4600);
  }

  // ==========================================================================
  // UTILITAIRES DE TEXTE & RELATIONS
  // ==========================================================================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function formatRichText(raw) {
    const interpolated = raw.replace(/\{\{playerName\}\}/g, state.playerName || "Julien");
    return escapeHtml(interpolated)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");
  }

  function getRelationLabel(charId, val) {
    const c = STORY.characters[charId];
    if (c && c.romanceable) {
      const stage = STORY.romance.getStage(val);
      if (state.romance.partner === charId) return `❤ Promesse — ${stage.name}`;
      return `${stage.icon} ${stage.name}`;
    }
    if (val >= 45) return "Lien indéfectible";
    if (val >= 20) return "Confiance solide";
    if (val >= 5) return "Estime prudente";
    if (val > -10) return "Regard neutre";
    if (val > -30) return "Tension marquée";
    return "Rancœur profonde";
  }

  function clampStat(v) {
    return Math.max(0, Math.min(100, v));
  }

  function resolveProp(val) {
    return typeof val === "function" ? val(state) : val;
  }

  // ==========================================================================
  // APPLICATION DES EFFETS (RELATIONS, ROMANCE, STATS, FLAGS)
  // ==========================================================================
  function applyEffects(eff) {
    if (!eff) return;
    if (eff.relations) {
      for (const [k, delta] of Object.entries(eff.relations)) {
        state.relations[k] = (state.relations[k] || 0) + delta;
      }
    }
    if (eff.romance) {
      for (const [k, delta] of Object.entries(eff.romance)) {
        state.relations[k] = (state.relations[k] || 0) + delta;
      }
    }
    if (eff.stats) {
      for (const [k, delta] of Object.entries(eff.stats)) {
        state.stats[k] = clampStat((state.stats[k] || 50) + delta);
      }
    }
    if (eff.flags) {
      Object.assign(state.flags, eff.flags);
    }
    if (eff.romanceState) {
      Object.assign(state.romance, eff.romanceState);
    }
  }

  // ==========================================================================
  // MOTEUR DE RENDU D'UN NOEUD NARRATIF
  // ==========================================================================
  function clearActiveTimer() {
    if (activeTimerId) {
      clearInterval(activeTimerId);
      activeTimerId = null;
    }
    el.timerWrap.hidden = true;
  }

  function renderNode(nodeId) {
    clearActiveTimer();
    if (typewriterInterval) {
      clearInterval(typewriterInterval);
      typewriterInterval = null;
    }

    const node = STORY.nodes[nodeId];
    if (!node) return;
    state.currentNode = nodeId;

    const bgUrl = resolveProp(node.bg);
    const moodVal = resolveProp(node.mood) || "tense";

    if (node.tank && tank3d) {
      if (portrait3d) portrait3d.setVisible(false);
      AUDIO.setMood("combat");
      el.btnTankQuit.hidden = true;
      el.btnTankContinue.innerHTML = '<span class="btn-diamond">◆</span> SORTIR DE LA CARCASSE';
      switchScreen(el.tankScreen);
      tank3d.start({
        isArcade: false,
        onComplete: (summary) => {
          state.flags.tankVictory = summary.victory;
          state.flags.tankDestroyedCount = summary.destroyed;
          if (summary.victory) {
            state.stats.sangFroid = clampStat(state.stats.sangFroid + 14);
            state.relations.henri = (state.relations.henri || 0) + 12;
            state.relations.lieutenant = (state.relations.lieutenant || 0) + 15;
            state.majorChoices.push("Aux commandes du char d'assaut, vous avez détruit les 3 blindés allemands avant que votre char ne soit pulvérisé.");
            showMemoryToast("Toute la section a vu les trois chars allemands exploser sous vos tirs !");
          } else {
            state.majorChoices.push(`Aux commandes du char d'assaut, vous avez détruit ${summary.destroyed}/3 blindés avant d'être mis hors de combat.`);
          }
          switchScreen(el.gameScreen);
          renderNode(resolveProp(node.next));
        }
      });
      return;
    }

    if (node.shooter && shooter) {
      if (portrait3d) portrait3d.setVisible(false);
      AUDIO.setMood("combat");
      el.btnShooterQuit.hidden = true;
      el.btnShooterContinue.innerHTML = '<span class="btn-diamond">◆</span> POURSUIVRE LA BATAILLE';
      switchScreen(el.shooterScreen);
      shooter.start({
        isArcade: false,
        duration: node.shooter.duration || 28,
        onComplete: (summary) => {
          state.flags.shooterOutcome = summary.outcome;
          state.flags.shooterScore = summary.score;
          if (summary.outcome === "dead") {
            state.flags.playerAlive = false;
            state.majorChoices.push("À la casemate de Fleury, vous avez été mortellement touché par les tirs ennemis.");
            switchScreen(el.gameScreen);
            renderNode("epilogue_shooter_death");
            return;
          }
          if (summary.outcome === "ace") {
            state.stats.sangFroid = clampStat(state.stats.sangFroid + 15);
            state.relations.henri = (state.relations.henri || 0) + 10;
            state.relations.lieutenant = (state.relations.lieutenant || 0) + 12;
            state.majorChoices.push(`À la casemate de Fleury, vous avez abattu ${summary.kills} assaillants (${summary.headshots} tirs au casque).`);
            showMemoryToast("Votre escouade n'oubliera jamais votre tir de précision au créneau.");
          } else if (summary.outcome === "overrun") {
            state.stats.sangFroid = clampStat(state.stats.sangFroid - 8);
            state.majorChoices.push(`À la casemate de Fleury, vous n'avez pu stopper que ${summary.kills} assaillants.`);
          } else {
            state.stats.sangFroid = clampStat(state.stats.sangFroid + 6);
            state.majorChoices.push(`À la casemate de Fleury, vous avez repoussé ${summary.kills} assaillants.`);
          }
          switchScreen(el.gameScreen);
          renderNode(resolveProp(node.next));
        }
      });
      return;
    }

    if (node.isEnding) {
      const finalEpilogue = resolveProp(node.text);
      const cleanEpilogue = finalEpilogue.replace(/\{\{playerName\}\}/g, state.playerName || "Julien");
      setBackground(bgUrl);
      weatherType = node.weather || "dust";
      AUDIO.setMood(moodVal);
      if (portrait3d) portrait3d.setVisible(false);
      if (playerPortrait3d) playerPortrait3d.setVisible(false);
      renderSummaryScreen(cleanEpilogue);
      switchScreen(el.summaryScreen);
      return;
    }

    setBackground(bgUrl);
    weatherType = node.weather || "embers";
    AUDIO.setMood(moodVal);
    if (node.sfx) AUDIO.playSfx(node.sfx);

    if (node.shake) {
      document.body.classList.remove("screen-shake");
      void document.body.offsetWidth;
      document.body.classList.add("screen-shake");
      setTimeout(() => document.body.classList.remove("screen-shake"), 650);
    }

    el.hudAct.textContent = node.act || "";
    el.hudLocation.textContent = node.location || "";
    el.hudDate.textContent = node.date || "";

    el.dialoguePanel.classList.toggle("letter-style", node.style === "letter");

    // Interlocuteur & Avatar du joueur — Personnages 3D corps entier intégrés au décor
    syncPlayerStageName();
    el.playerCard.hidden = false;
    const ambientTint = getSceneAmbientTint(bgUrl);
    if (playerPortrait3d) {
      playerPortrait3d.setAmbientTint(ambientTint);
      playerPortrait3d.setVisible(true);
    }

    const speakerId = resolveProp(node.speaker);
    if (speakerId && STORY.characters[speakerId]) {
      const c = STORY.characters[speakerId];
      el.speakerCard.hidden = false;
      el.speakerName.textContent = c.name;
      el.speakerRole.textContent = c.role;
      el.speakerRelPill.textContent = getRelationLabel(speakerId, state.relations[speakerId] || 0);
      el.dialogueSpeakerTag.hidden = false;
      el.dialogueSpeakerTag.textContent = c.shortName.toUpperCase();

      if (portrait3d) {
        const warmth = c.romanceable ? Math.max(0, Math.min(1, (state.relations[speakerId] || 0) / 70)) : 0;
        portrait3d.setAmbientTint(ambientTint);
        portrait3d.setWarmth(warmth);
        if (AVATAR && AVATAR.renderNpc) {
          const npcFull = AVATAR.renderNpc(speakerId, c.accent);
          portrait3d.setCanvasTextures(`npc_${speakerId}`, npcFull.colorCanvas, npcFull.depthCanvas, c.accent, false, false);
        } else {
          portrait3d.setCharacter(c, warmth);
        }
        portrait3d.setVisible(true);
      } else {
        el.speakerPortrait.src = c.portrait;
        el.speakerPortrait.hidden = false;
      }
      setConversationFocus("npc");
    } else {
      el.speakerCard.hidden = true;
      el.dialogueSpeakerTag.hidden = true;
      if (portrait3d) portrait3d.setVisible(false);
      setConversationFocus("narration");
    }

    const rawText = resolveProp(node.text);
    const interpolatedPlain = rawText.replace(/\{\{playerName\}\}/g, state.playerName || "Julien");
    fullCurrentText = formatRichText(rawText);

    state.history.push({
      speaker: speakerId ? STORY.characters[speakerId].shortName : "Narration",
      text: interpolatedPlain.replace(/\*\*/g, "").replace(/\*/g, ""),
      choice: null
    });
    if (state.history.length > 45) state.history.shift();

    el.choicesContainer.innerHTML = "";
    el.letterComposer.hidden = true;
    el.btnNext.hidden = true;

    startTypewriter(fullCurrentText, () => {
      presentNodeActions(node);
    });

    saveGame();
  }

  function startTypewriter(htmlText, onComplete) {
    const tokens = htmlText.match(/<[^>]+>|&[a-zA-Z0-9#]+;|[\s\S]/g) || [];
    let idx = 0;
    isTyping = true;
    el.dialogueText.innerHTML = "";

    typewriterInterval = setInterval(() => {
      for (let step = 0; step < 2 && idx < tokens.length; step++) {
        while (idx < tokens.length && tokens[idx].startsWith("<")) {
          idx++;
        }
        idx++;
      }
      el.dialogueText.innerHTML = tokens.slice(0, idx).join("");
      if (idx >= tokens.length) {
        clearInterval(typewriterInterval);
        typewriterInterval = null;
        isTyping = false;
        onComplete();
      }
    }, 16);

    el.dialoguePanel.onclick = () => {
      if (isTyping) {
        clearInterval(typewriterInterval);
        typewriterInterval = null;
        isTyping = false;
        el.dialogueText.innerHTML = htmlText;
        onComplete();
      } else if (!el.btnNext.hidden) {
        el.btnNext.click();
      }
    };
  }

  function presentNodeActions(node) {
    if (node.letter) {
      setConversationFocus("player");
      renderLetterComposer(node);
      return;
    }

    if (node.choices && node.choices.length > 0) {
      setConversationFocus("player");
      el.btnNext.hidden = true;
      el.choicesContainer.innerHTML = "";

      const visibleChoices = node.choices.filter((ch) => !ch.visible || ch.visible(state));

      visibleChoices.forEach((choice, idx) => {
        const rawLabel = resolveProp(choice.text);
        const interpolated = rawLabel.replace(/\{\{playerName\}\}/g, state.playerName || "Julien");
        const isLocked = choice.requires ? !choice.requires(state) : false;

        let tagHtml = "";
        let cleanLabel = interpolated;
        const tagMatch = interpolated.match(/^\[([^\]]+)\]\s*(.*)$/);
        if (tagMatch) {
          tagHtml = `<span class="choice-tag">${escapeHtml(tagMatch[1])}</span>`;
          cleanLabel = tagMatch[2];
        }

        const isRomantic = Boolean(choice.flirt || choice.kiss || (tagMatch && tagMatch[1].includes("♥")));

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `choice-btn${isRomantic ? " romantic" : ""}${isLocked ? " locked" : ""}`;
        btn.disabled = isLocked;
        btn.innerHTML = `
          <span class="choice-key" aria-hidden="true">${idx + 1}</span>
          <span>
            ${tagHtml}${escapeHtml(cleanLabel)}
            ${isLocked && choice.lockedHint ? `<span class="choice-lock-hint">🔒 ${escapeHtml(choice.lockedHint)}</span>` : ""}
          </span>
        `;

        if (!isLocked) {
          btn.addEventListener("mouseenter", () => AUDIO.playSfx("choice_hover"));
          btn.addEventListener("click", () => selectChoice(choice, cleanLabel));
        }
        el.choicesContainer.appendChild(btn);
      });

      if (node.timer && settings.timersEnabled) {
        startDecisionTimer(node.timer, () => {
          const fallbackIdx = node.timerDefault || 0;
          const fallbackChoice = visibleChoices[fallbackIdx] || visibleChoices[0];
          const rawLabel = resolveProp(fallbackChoice.text);
          showMemoryToast("Le temps vous a manqué sous le feu — l'instinct a tranché !");
          selectChoice(fallbackChoice, rawLabel.replace(/^\[[^\]]+\]\s*/, ""));
        });
      }
    } else if (node.next) {
      el.btnNext.hidden = false;
      el.btnNext.onclick = (e) => {
        e.stopPropagation();
        AUDIO.playSfx("choice_click");
        renderNode(resolveProp(node.next));
      };
    }
  }

  // ==========================================================================
  // ATELIER DE CORRESPONDANCE INTERACTIF (LETTRES DU FRONT)
  // ==========================================================================
  function renderLetterComposer(node) {
    const cfg = node.letter;
    el.letterComposer.hidden = false;
    el.letterTitle.textContent = cfg.title || "Lettre";
    el.letterSections.innerHTML = "";

    const selectedIdx = cfg.sections.map(() => 0);

    function updatePreview() {
      const body = cfg.sections.map((sec, i) => sec.options[selectedIdx[i]].write).join("\n\n");
      el.letterPreview.textContent = `${body}\n— ${state.playerName || "Julien"}`;
    }

    cfg.sections.forEach((sec, sIdx) => {
      const col = document.createElement("div");
      col.className = "letter-section-col";
      col.innerHTML = `<div class="letter-section-label">${escapeHtml(sec.label)}</div>`;

      sec.options.forEach((opt, oIdx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `letter-opt-btn${oIdx === 0 ? " selected" : ""}`;
        btn.textContent = opt.text;
        btn.addEventListener("click", () => {
          AUDIO.playSfx("choice_hover");
          selectedIdx[sIdx] = oIdx;
          col.querySelectorAll(".letter-opt-btn").forEach((b, k) => b.classList.toggle("selected", k === oIdx));
          updatePreview();
        });
        col.appendChild(btn);
      });
      el.letterSections.appendChild(col);
    });

    updatePreview();

    el.btnSendLetter.onclick = () => {
      AUDIO.playSfx("heart");
      let fullText = "";
      cfg.sections.forEach((sec, sIdx) => {
        const opt = sec.options[selectedIdx[sIdx]];
        fullText += (fullText ? "\n\n" : "") + opt.write;
        if (opt.effects) applyEffects(opt.effects);
        if (opt.flirt) {
          state.romance.flirt[opt.flirt] = (state.romance.flirt[opt.flirt] || 0) + 1;
        }
      });
      fullText += `\n— ${state.playerName || "Julien"}`;

      state.romance.letters.push({
        to: cfg.to,
        title: cfg.title,
        text: fullText
      });

      const recipientName = STORY.characters[cfg.to] ? STORY.characters[cfg.to].shortName : "Votre destinataire";
      showMemoryToast(`Votre lettre pour ${recipientName} a été confiée au vaguemestre.`, true);

      el.letterComposer.hidden = true;
      renderNode(resolveProp(node.next));
    };
  }

  function startDecisionTimer(seconds, onExpire) {
    el.timerWrap.hidden = false;
    el.timerFill.style.transform = "scaleX(1)";
    const totalMs = seconds * 1000;
    const startTime = performance.now();
    let lastHeartbeatSec = Math.ceil(seconds);

    activeTimerId = setInterval(() => {
      if (el.codexDialog.open || el.romanceDialog.open || el.historyDialog.open || el.settingsDialog.open || el.avatarDialog.open) return;

      const elapsed = performance.now() - startTime;
      const ratio = Math.max(0, 1 - elapsed / totalMs);
      el.timerFill.style.transform = `scaleX(${ratio.toFixed(3)})`;

      const secLeft = Math.ceil((totalMs - elapsed) / 1000);
      if (secLeft <= 5 && secLeft < lastHeartbeatSec && secLeft > 0) {
        lastHeartbeatSec = secLeft;
        AUDIO.playSfx("tick");
      }

      if (ratio <= 0) {
        clearActiveTimer();
        onExpire();
      }
    }, 60);
  }

  function selectChoice(choice, cleanLabel) {
    clearActiveTimer();
    AUDIO.playSfx("choice_click");

    if (state.history.length > 0) {
      state.history[state.history.length - 1].choice = cleanLabel;
    }

    const eff = resolveProp(choice.effects);
    applyEffects(eff);

    if (choice.flirt) {
      state.romance.flirt[choice.flirt] = (state.romance.flirt[choice.flirt] || 0) + 1;
    }
    if (choice.kiss) {
      state.romance.kissed[choice.kiss] = true;
      state.romance.flirt[choice.kiss] = (state.romance.flirt[choice.kiss] || 0) + 2;
    }

    const rMoment = choice.dynamicMoment ? choice.dynamicMoment(state) : choice.romanceMoment;
    if (rMoment && rMoment.char && state.romance.moments[rMoment.char]) {
      state.romance.moments[rMoment.char].push(rMoment.text);
      showMemoryToast(`${STORY.characters[rMoment.char].shortName} : ${rMoment.text}`, true);
    }

    if (choice.memory) {
      state.memories.push(choice.memory);
      showMemoryToast(choice.memory, false);
    }

    if (choice.majorChoice) {
      state.majorChoices.push(choice.majorChoice);
    }

    renderNode(resolveProp(choice.next));
  }

  // ==========================================================================
  // ÉCRAN DE FIN & BILAN FAÇON TELLTALE
  // ==========================================================================
  function renderSummaryScreen(epilogueText) {
    const endingTitles = {
      heroic_rescued: "FIN HÉROÏQUE — FRÈRES JUSQU'AU BOUT DE LA NUIT",
      noble_sacrifice: "FIN TRAGIQUE & SUBLIME — LE DERNIER REMPART DE FLEURY",
      verdun_victors: "FIN LÉGENDAIRE — « ON NE PASSE PAS ! »",
      bitter_hold: "FIN DOULOUREUSE — LES CENDRES DE LA VICTOIRE",
      humane_retreat: "FIN HUMANISTE — SAUVER LES VIVANTS AVANT LES PIERRES",
      court_martial_survivor: "FIN REBELLE — L'HONNEUR DES HOMMES CONTRE LE DOGME",
      fallen_at_fleury: "FIN TRAGIQUE — TOMBÉ AU CRÉNEAU DE FLEURY"
    };

    const romanceLabel = state.romance.outcome ? ` • ♥ ${state.romance.outcome}` : "";
    document.getElementById("summary-ending-badge").textContent =
      (endingTitles[state.flags.endingId] || "DESTIN ACCOMPLI À VERDUN") + romanceLabel;
    document.getElementById("summary-epilogue-box").textContent = epilogueText;

    const fatesGrid = document.getElementById("summary-fates-grid");
    fatesGrid.innerHTML = "";

    const partner = state.romance.partner;
    const characterSummaries = [
      {
        char: STORY.characters.henri,
        alive: state.flags.henriAlive,
        statusLabel: state.flags.henriAlive ? "Survivant" : "Tombé à Fleury",
        desc: state.flags.henriAlive
          ? "A traversé la fournaise de Verdun à vos côtés et retrouvé ses mines du Nord."
          : "Tombé les armes à la main dans les ruines embrasées de Fleury."
      },
      {
        char: STORY.characters.gaspard,
        alive: state.flags.gaspardAlive,
        statusLabel: state.flags.gaspardFate === "arrested" ? "Bataillon pénitentiaire" : state.flags.gaspardAlive ? "Survivant aguerri" : "Tombé au combat",
        desc: state.flags.gaspardFate === "arrested"
          ? "Condamné aux travaux forcés au Maroc après votre refus de couvrir sa blessure."
          : state.flags.gaspardAlive
          ? "Sauvé du peloton grâce à vous, il est redevenu typographe à Paris."
          : "Fauché dans la casemate de Fleury en couvrant votre avancée."
      },
      {
        char: STORY.characters.claire,
        alive: true,
        statusLabel: partner === "claire" && !state.romance.lied ? (state.flags.playerAlive ? "♥ Réunie à Bar-le-Duc" : "♥ Veuve de cœur") : STORY.romance.getStage(state.relations.claire || 0).name,
        desc: partner === "claire" && !state.romance.lied
          ? "A tenu sa promesse : votre histoire a commencé là où la guerre s'est arrêtée."
          : "A soigné sans relâche sous les voûtes de Verdun jusqu'à l'Armistice."
      },
      {
        char: STORY.characters.margaux,
        alive: true,
        statusLabel: partner === "margaux" && !state.romance.lied ? (state.flags.playerAlive ? "♥ Montparnasse" : "♥ Son dernier portrait") : STORY.romance.getStage(state.relations.margaux || 0).name,
        desc: partner === "margaux" && !state.romance.lied
          ? "A exposé ses fusains à Paris — et gardé votre place sur le siège passager."
          : "A continué de conduire son Berliet sanitaire sur la Voie Sacrée jusqu'en 1918."
      },
      {
        char: STORY.characters.leonie,
        alive: true,
        statusLabel: partner === "leonie" && !state.romance.lied ? (state.flags.playerAlive ? "♥ Salle Gaveau" : "♥ Douaumont") : STORY.romance.getStage(state.relations.leonie || 0).name,
        desc: partner === "leonie" && !state.romance.lied
          ? "A brisé ses fiançailles arrangées pour jouer librement, pour vous."
          : "A continué de jouer pour les soldats du Théâtre aux Armées."
      },
      {
        char: STORY.characters.lieutenant,
        alive: state.flags.lieutenantAlive,
        statusLabel: state.flags.lieutenantAlive ? "Officier survivant" : "Mort au champ d'honneur",
        desc: state.flags.lieutenantAlive
          ? (state.relations.lieutenant >= 15 ? "A salué en vous un soldat d'exception." : "A survécu à sa blessure au genou, toujours inflexible.")
          : "Tombé en tête de sa section sur le glacis de Fleury."
      },
      {
        char: STORY.characters.lukas,
        alive: state.flags.lukasStatus !== "dead",
        statusLabel:
          state.flags.lukasStatus === "ally" || state.flags.lukasStatus === "spared"
            ? "Prisonnier épargné"
            : state.flags.lukasStatus === "hostile"
            ? "Neutralisé à Fleury"
            : "Tué dans l'entonnoir",
        desc:
          state.flags.lukasStatus === "ally" || state.flags.lukasStatus === "spared"
            ? "Grâce à votre humanité dans le cratère, il a déposé les armes à Fleury et revu la Forêt-Noire."
            : state.flags.lukasStatus === "hostile"
            ? "La rancœur née dans l'entonnoir a provoqué une fusillade dans le blockhaus."
            : "Sa vie s'est arrêtée dans la boue glacée de Douaumont."
      }
    ];

    for (const item of characterSummaries) {
      const card = document.createElement("div");
      card.className = `fate-card tilt-card ${item.alive ? "" : "dead"}`;
      card.innerHTML = `
        <img src="${item.char.portrait}" alt="${escapeHtml(item.char.name)}">
        <div class="fate-name">${escapeHtml(item.char.shortName)}</div>
        <div class="fate-status ${item.alive ? "alive" : "fallen"}">${escapeHtml(item.statusLabel)}</div>
        <div class="fate-desc">${escapeHtml(item.desc)}</div>
      `;
      fatesGrid.appendChild(card);
    }

    const choicesUl = document.getElementById("summary-choices-list");
    choicesUl.innerHTML = "";
    (state.majorChoices.length ? state.majorChoices : ["Vous avez traversé Verdun selon votre conscience."]).forEach((c) => {
      const li = document.createElement("li");
      li.textContent = c;
      choicesUl.appendChild(li);
    });

    document.getElementById("summary-stats-box").innerHTML = renderStatsBarsHtml();

    localStorage.removeItem(SAVE_KEY);
    refreshContinueButton();
  }

  function renderStatsBarsHtml() {
    const items = [
      { label: "Sang-froid sous le feu", val: state.stats.sangFroid },
      { label: "Humanité & Compassion", val: state.stats.humanite },
      { label: "Discipline militaire", val: state.stats.discipline }
    ];
    return items
      .map(
        (it) => `
      <div>
        <div class="stat-item-label">
          <span>${escapeHtml(it.label)}</span>
          <strong>${it.val}%</strong>
        </div>
        <div class="stat-bar-bg">
          <div class="stat-bar-fill" style="width:${it.val}%"></div>
        </div>
      </div>
    `
      )
      .join("");
  }

  // ==========================================================================
  // CARNET DES CŒURS (ROMANCES) & CARNET DE CAMPAGNE & JOURNAL
  // ==========================================================================
  function openRomanceModal() {
    const banner = document.getElementById("romance-summary-banner");
    const jealousyCount = STORY.romance.jealousyCandidates(state).length;
    if (state.romance.partner) {
      const p = STORY.characters[state.romance.partner];
      banner.textContent = state.romance.lied
        ? `❤ Promesse engagée avec ${p.name} — mais un mensonge pèse sur votre parole.`
        : `❤ Votre cœur est promis à ${p.name}.`;
    } else if (jealousyCount >= 2) {
      banner.textContent = "⚠ Vous entretenez des liens tendres avec plusieurs femmes à la fois. Les chemins finissent toujours par se croiser à Verdun...";
    } else {
      banner.textContent = "Trois destins féminins croisent le vôtre entre les lignes. Vos mots, vos lettres et votre honnêteté décideront de la suite.";
    }

    const grid = document.getElementById("romance-cards-grid");
    grid.innerHTML = "";

    for (const id of STORY.romance.ids) {
      const c = STORY.characters[id];
      const val = state.relations[id] || 0;
      const stage = STORY.romance.getStage(val);
      const pct = Math.max(0, Math.min(100, val));
      const moments = state.romance.moments[id] || [];
      const isPartner = state.romance.partner === id;

      const card = document.createElement("div");
      card.className = `romance-card tilt-card${isPartner ? " is-partner" : ""}`;
      card.innerHTML = `
        <div class="romance-card-head">
          <img src="${c.portrait}" alt="${escapeHtml(c.name)}">
          <div>
            <h3>${escapeHtml(c.name)}</h3>
            <div class="romance-archetype">${escapeHtml(c.archetype)}</div>
          </div>
        </div>
        <div class="romance-meter-wrap">
          <div class="romance-meter-label">
            <span>${stage.icon} ${escapeHtml(stage.name)}${state.romance.kissed[id] ? " • Baiser" : ""}</span>
            <span>${pct}%</span>
          </div>
          <div class="romance-meter-bg">
            <div class="romance-meter-fill" style="width:${pct}%"></div>
          </div>
        </div>
        <ul class="romance-moments-list">
          ${moments.length ? moments.map((m) => `<li>${escapeHtml(m)}</li>`).join("") : "<li>Aucun moment partagé pour l'instant.</li>"}
        </ul>
      `;
      grid.appendChild(card);
    }

    const lettersBox = document.getElementById("romance-letters-list");
    lettersBox.innerHTML = "";
    if (!state.romance.letters.length) {
      lettersBox.innerHTML = "<p class=\"codex-card-bio\">Aucune lettre envoyée pour le moment.</p>";
    } else {
      state.romance.letters.forEach((l) => {
        const div = document.createElement("div");
        div.className = "sent-letter-card";
        div.innerHTML = `<strong>${escapeHtml(l.title)}</strong><br><br>${escapeHtml(l.text)}`;
        lettersBox.appendChild(div);
      });
    }

    el.romanceDialog.showModal();
  }

  function openCodexModal() {
    document.getElementById("codex-stats-strip").innerHTML = renderStatsBarsHtml();

    const grid = document.getElementById("codex-characters-list");
    grid.innerHTML = "";
    for (const [id, c] of Object.entries(STORY.characters)) {
      const rel = state.relations[id] || 0;
      const card = document.createElement("div");
      card.className = "codex-card tilt-card";
      card.innerHTML = `
        <img src="${c.portrait}" alt="${escapeHtml(c.name)}">
        <div class="codex-card-body">
          <h3>${escapeHtml(c.name)}</h3>
          <div class="codex-card-role">${escapeHtml(c.role)}</div>
          <p class="codex-card-bio">${escapeHtml(c.bio)}</p>
          <span class="relation-pill">${escapeHtml(getRelationLabel(id, rel))}</span>
        </div>
      `;
      grid.appendChild(card);
    }

    const memUl = document.getElementById("codex-memories-list");
    memUl.innerHTML = "";
    if (state.memories.length === 0) {
      memUl.innerHTML = "<li>Vos choix n'ont pas encore marqué la mémoire des personnages.</li>";
    } else {
      state.memories.slice().reverse().forEach((m) => {
        const li = document.createElement("li");
        li.textContent = m;
        memUl.appendChild(li);
      });
    }

    el.codexDialog.showModal();
  }

  function openHistoryModal() {
    const container = document.getElementById("history-entries");
    container.innerHTML = "";
    if (state.history.length === 0) {
      container.innerHTML = "<p>Aucune scène enregistrée pour le moment.</p>";
    } else {
      state.history.forEach((h) => {
        const div = document.createElement("div");
        div.className = "history-item";
        div.innerHTML = `
          <div class="history-speaker">${escapeHtml(h.speaker)}</div>
          <div>${escapeHtml(h.text)}</div>
          ${h.choice ? `<div class="history-choice">▸ Votre choix : ${escapeHtml(h.choice)}</div>` : ""}
        `;
        container.appendChild(div);
      });
    }
    el.historyDialog.showModal();
    container.scrollTop = container.scrollHeight;
  }

  // ==========================================================================
  // ATELIER DE CRÉATION D'AVATAR 3D DU JOUEUR
  // ==========================================================================
  const AVATAR_GROUPS = [
    { key: "skin", label: "Teint", swatchProp: "base" },
    { key: "faceShape", label: "Forme du visage" },
    { key: "eyeColor", label: "Couleur des yeux", swatchProp: "color" },
    { key: "expression", label: "Regard & Expression" },
    { key: "hairStyle", label: "Coiffure" },
    { key: "hairColor", label: "Couleur des cheveux", swatchProp: "color" },
    { key: "facialHair", label: "Moustache & Barbe" },
    { key: "headgear", label: "Coiffe / Casque" },
    { key: "uniform", label: "Uniforme 1916", swatchProp: "coat" },
    { key: "accessory", label: "Marque & Accessoire" }
  ];

  function refreshAvatarPreview(playEntry = false) {
    if (!AVATAR || !avatarPreview3d) return;
    const rendered = AVATAR.render(draftAvatarConfig);
    avatarPreview3d.setCanvasTextures("avatar_preview", rendered.colorCanvas, rendered.depthCanvas, rendered.accent, playEntry, true);
  }

  function renderAvatarControls() {
    if (!AVATAR || !el.avatarControlsPane) return;
    el.avatarControlsPane.innerHTML = "";

    for (const grp of AVATAR_GROUPS) {
      const opts = AVATAR.OPTIONS[grp.key];
      if (!opts) continue;
      const section = document.createElement("div");
      section.className = "avatar-group";
      section.innerHTML = `<div class="avatar-group-label">${escapeHtml(grp.label)}</div>`;

      const row = document.createElement("div");
      row.className = "avatar-options-row";

      opts.forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `avatar-opt-btn${draftAvatarConfig[grp.key] === opt.id ? " selected" : ""}`;
        const swatch = grp.swatchProp && opt[grp.swatchProp]
          ? `<span class="color-swatch" style="background:${opt[grp.swatchProp]}"></span>`
          : "";
        btn.innerHTML = `${swatch}<span>${escapeHtml(opt.label)}</span>`;
        btn.addEventListener("click", () => {
          AUDIO.init();
          AUDIO.playSfx("choice_hover");
          draftAvatarConfig[grp.key] = opt.id;
          row.querySelectorAll(".avatar-opt-btn").forEach((b) => b.classList.remove("selected"));
          btn.classList.add("selected");
          refreshAvatarPreview(false);
        });
        row.appendChild(btn);
      });

      section.appendChild(row);
      el.avatarControlsPane.appendChild(section);
    }
  }

  function openAvatarModal() {
    if (!AVATAR || !el.avatarDialog) return;
    draftAvatarConfig = { ...avatarConfig };
    const currentName = (!el.gameScreen.hidden ? state.playerName : el.nameInput.value) || "Julien";
    el.avatarNameInput.value = currentName;
    renderAvatarControls();
    el.avatarDialog.showModal();
    if (avatarPreview3d) {
      avatarPreview3d.setVisible(true);
      refreshAvatarPreview(true);
    }
  }

  // ==========================================================================
  // ÉVÉNEMENTS CLAVIER & BOUTONS
  // ==========================================================================
  function bindEvents() {
    el.btnTitleAvatar.addEventListener("click", () => {
      AUDIO.init();
      AUDIO.playSfx("choice_click");
      openAvatarModal();
    });

    el.titleAvatarTrigger.addEventListener("click", () => {
      AUDIO.init();
      AUDIO.playSfx("choice_click");
      openAvatarModal();
    });

    el.btnOpenAvatar.addEventListener("click", () => {
      AUDIO.init();
      AUDIO.playSfx("choice_click");
      openAvatarModal();
    });

    el.btnAvatarRandom.addEventListener("click", () => {
      AUDIO.init();
      AUDIO.playSfx("choice_click");
      draftAvatarConfig = AVATAR.randomize();
      renderAvatarControls();
      refreshAvatarPreview(true);
    });

    el.btnAvatarSave.addEventListener("click", () => {
      AUDIO.init();
      AUDIO.playSfx("choice_click");
      const chosenName = (el.avatarNameInput.value || "").trim() || "Julien";
      el.nameInput.value = chosenName;
      state.playerName = chosenName;
      saveAvatarToStorage(draftAvatarConfig);
      applyPlayerAvatar(draftAvatarConfig, true);
      if (!el.gameScreen.hidden) {
        saveGame();
      }
      el.avatarDialog.close();
      showMemoryToast(`Avatar de ${chosenName} enregistré.`);
    });

    el.avatarDialog.addEventListener("close", () => {
      if (avatarPreview3d) avatarPreview3d.setVisible(false);
    });

    el.btnNewGame.addEventListener("click", () => {
      AUDIO.init();
      AUDIO.playSfx("choice_click");
      const chosenName = (el.nameInput.value || "").trim() || "Julien";
      state = STORY.initialState();
      state.playerName = chosenName;
      applyPlayerAvatar(avatarConfig, true);
      switchScreen(el.gameScreen);
      renderNode("act1_arrival");
    });

    el.btnContinue.addEventListener("click", () => {
      AUDIO.init();
      AUDIO.playSfx("choice_click");
      const saved = loadSavedGame();
      if (saved && saved.state && saved.state.romance) {
        state = saved.state;
        if (saved.settings) Object.assign(settings, saved.settings);
        if (state.playerAvatar) {
          applyPlayerAvatar(state.playerAvatar, true);
        } else {
          applyPlayerAvatar(avatarConfig, true);
        }
        switchScreen(el.gameScreen);
        renderNode(state.currentNode || "act1_arrival");
      }
    });

    el.btnTitleCodex.addEventListener("click", () => {
      AUDIO.init();
      openCodexModal();
    });

    if (el.btnTitleLeaderboard) {
      el.btnTitleLeaderboard.addEventListener("click", () => {
        AUDIO.init();
        renderLeaderboardTable(el.modalLeaderboardWrap, null);
        el.leaderboardDialog.showModal();
      });
    }

    if (el.btnClearLeaderboard) {
      el.btnClearLeaderboard.addEventListener("click", () => {
        localStorage.removeItem(ARCADE_SCORES_KEY);
        renderLeaderboardTable(el.modalLeaderboardWrap, null);
      });
    }

    if (el.btnArcadeShooter && shooter) {
      const startArcadeRound = () => {
        AUDIO.init();
        AUDIO.playSfx("whistle_explosion");
        AUDIO.setMood("combat");
        el.btnShooterQuit.hidden = false;
        el.btnShooterContinue.innerHTML = '<span class="btn-diamond">◆</span> RETOUR AU MENU';
        switchScreen(el.shooterScreen);
        shooter.start({
          isArcade: true,
          duration: 28,
          onComplete: () => {
            setBackground("assets/bg_menu.png");
            AUDIO.setMood("emotional");
            switchScreen(el.titleScreen);
          }
        });
      };

      el.btnArcadeShooter.addEventListener("click", startArcadeRound);

      if (el.btnShooterReplay) {
        el.btnShooterReplay.addEventListener("click", () => {
          el.shooterResultOverlay.hidden = true;
          startArcadeRound();
        });
      }

      el.btnShooterQuit.addEventListener("click", () => {
        shooter.stop();
        setBackground("assets/bg_menu.png");
        AUDIO.setMood("emotional");
        switchScreen(el.titleScreen);
      });
    }

    if (el.btnArcadeTank && tank3d) {
      el.btnArcadeTank.addEventListener("click", () => {
        AUDIO.init();
        AUDIO.playSfx("whistle_explosion");
        AUDIO.setMood("combat");
        el.btnTankQuit.hidden = false;
        el.btnTankContinue.innerHTML = '<span class="btn-diamond">◆</span> RETOUR AU MENU';
        switchScreen(el.tankScreen);
        tank3d.start({
          isArcade: true,
          onComplete: () => {
            setBackground("assets/bg_menu.png");
            AUDIO.setMood("emotional");
            switchScreen(el.titleScreen);
          }
        });
      });

      el.btnTankQuit.addEventListener("click", () => {
        tank3d.stop();
        setBackground("assets/bg_menu.png");
        AUDIO.setMood("emotional");
        switchScreen(el.titleScreen);
      });
    }

    el.btnTitleSettings.addEventListener("click", () => {
      AUDIO.init();
      el.settingsDialog.showModal();
    });

    el.btnQuit.addEventListener("click", () => {
      postHostMessage({ action: "quit" });
      window.close();
    });

    el.btnOpenRomance.addEventListener("click", openRomanceModal);
    el.btnOpenCodex.addEventListener("click", openCodexModal);
    el.btnOpenHistory.addEventListener("click", openHistoryModal);
    el.btnOpenSettings.addEventListener("click", () => el.settingsDialog.showModal());

    el.btnToggleParticles.addEventListener("click", () => {
      settings.particlesEnabled = !settings.particlesEnabled;
      el.optParticles.checked = settings.particlesEnabled;
      el.particlesLabel.textContent = settings.particlesEnabled ? "Météo : Active" : "Météo : Pause";
      saveGame();
    });

    el.btnToggleAudio.addEventListener("click", () => {
      AUDIO.init();
      const on = AUDIO.toggleMute();
      el.audioLabel.textContent = on ? "Son : Activé" : "Son : Coupé";
    });

    el.btnReturnMenu.addEventListener("click", () => {
      clearActiveTimer();
      saveGame();
      setBackground("assets/bg_menu.png");
      weatherType = "embers";
      AUDIO.setMood("emotional");
      refreshContinueButton();
      switchScreen(el.titleScreen);
    });

    el.btnReplay.addEventListener("click", () => {
      const keepName = state.playerName || "Julien";
      state = STORY.initialState();
      state.playerName = keepName;
      applyPlayerAvatar(avatarConfig, true);
      switchScreen(el.gameScreen);
      renderNode("act1_arrival");
    });

    el.btnSummaryMenu.addEventListener("click", () => {
      setBackground("assets/bg_menu.png");
      weatherType = "embers";
      refreshContinueButton();
      switchScreen(el.titleScreen);
    });

    el.optVolume.addEventListener("input", () => {
      settings.volume = Number(el.optVolume.value);
      AUDIO.init();
      AUDIO.setVolume(settings.volume / 100);
    });

    el.optTimers.addEventListener("change", () => {
      settings.timersEnabled = el.optTimers.checked;
    });

    el.optParticles.addEventListener("change", () => {
      settings.particlesEnabled = el.optParticles.checked;
      el.particlesLabel.textContent = settings.particlesEnabled ? "Météo : Active" : "Météo : Pause";
    });

    el.btnFullscreen.addEventListener("click", () => {
      postHostMessage({ action: "toggleFullscreen" });
      if (!window.chrome || !window.chrome.webview) {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
        else document.exitFullscreen?.();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (document.activeElement === el.nameInput) {
        if (e.key === "Enter") el.btnNewGame.click();
        return;
      }
      if (document.activeElement === el.avatarNameInput) {
        if (e.key === "Enter") el.btnAvatarSave.click();
        return;
      }
      if (el.codexDialog.open || el.romanceDialog.open || el.historyDialog.open || el.settingsDialog.open || el.avatarDialog.open) return;
      if (el.gameScreen.hidden) return;

      if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const btns = el.choicesContainer.querySelectorAll(".choice-btn");
        if (btns[idx] && !btns[idx].disabled) {
          e.preventDefault();
          btns[idx].click();
        }
      } else if (e.key === " " || e.key === "Enter") {
        if (document.activeElement && document.activeElement.tagName === "BUTTON") return;
        if (!el.letterComposer.hidden) return;
        e.preventDefault();
        el.dialoguePanel.click();
      } else if (e.key.toLowerCase() === "a") {
        openAvatarModal();
      } else if (e.key.toLowerCase() === "c") {
        openRomanceModal();
      } else if (e.key.toLowerCase() === "r") {
        openCodexModal();
      } else if (e.key.toLowerCase() === "h") {
        openHistoryModal();
      } else if (e.key.toLowerCase() === "m") {
        el.btnToggleAudio.click();
      }
    });
  }

  setupDialogs();
  initWeatherCanvas();
  bindEvents();
  applyPlayerAvatar(avatarConfig, false);
  setBackground("assets/bg_menu.png");
  weatherType = "embers";
  refreshContinueButton();
  postHostMessage({ action: "requestDiskSave" });
})();
