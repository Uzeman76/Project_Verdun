// ============================================================================
// VERDUN 1916 — Séquence de tir façon Duck Hunt : Défense de la Casemate
// ============================================================================

(() => {
  const AUDIO = window.verdunAudio;

  class VerdunShooter {
    constructor(canvas, hud) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.hud = hud;

      this.bgImg = new Image();
      this.bgImg.src = "assets/bg_assault.png";

      this.running = false;
      this.rafId = null;
      this.onComplete = null;
      this.isArcade = false;

      // Gameplay state
      this.duration = 28;
      this.timeLeft = 28;
      this.score = 0;
      this.kills = 0;
      this.headshots = 0;
      this.shotsFired = 0;
      this.shotsHit = 0;
      this.ammo = 8;
      this.maxAmmo = 8;
      this.lives = 3;
      this.maxLives = 3;
      this.reloadingUntil = 0;
      this.recoil = 0;
      this.muzzleFlash = 0;
      this.damageFlash = 0;

      this.mouseX = 0.5;
      this.mouseY = 0.5;
      this.lastTs = 0;
      this.spawnTimer = 0;

      this.targets = [];
      this.effects = [];
      this.popups = [];

      this.bindInputs();
    }

    bindInputs() {
      const updatePos = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        this.mouseX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        this.mouseY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      };

      this.canvas.addEventListener("pointermove", updatePos);
      this.canvas.addEventListener("pointerdown", (e) => {
        if (!this.running) return;
        updatePos(e);
        if (e.button === 2) {
          e.preventDefault();
          this.reload();
          return;
        }
        if (e.button === 0) {
          this.shoot();
        }
      });

      this.canvas.addEventListener("contextmenu", (e) => {
        if (this.running) e.preventDefault();
      });

      window.addEventListener("keydown", (e) => {
        if (!this.running) return;
        if (e.key.toLowerCase() === "r") {
          e.preventDefault();
          this.reload();
        }
      });

      if (this.hud.btnReload) {
        this.hud.btnReload.addEventListener("click", () => {
          if (this.running) this.reload();
        });
      }
    }

    start({ isArcade = false, duration = 28, onComplete = null } = {}) {
      this.isArcade = isArcade;
      this.duration = duration;
      this.timeLeft = duration;
      this.onComplete = onComplete;

      this.score = 0;
      this.kills = 0;
      this.headshots = 0;
      this.shotsFired = 0;
      this.shotsHit = 0;
      this.ammo = this.maxAmmo;
      this.lives = this.maxLives;
      this.reloadingUntil = 0;
      this.recoil = 0;
      this.muzzleFlash = 0;
      this.damageFlash = 0;
      this.targets = [];
      this.effects = [];
      this.popups = [];
      this.spawnTimer = 0.35;

      // Telemetry for Arcade & combat stats
      this.startTs = performance.now();
      this.reactionTimes = [];
      this.reloadReactionTimes = [];
      this.reloadsCount = 0;
      this.emptyAt = 0;

      this.resize();
      this.running = true;
      this.lastTs = performance.now();
      this.hud.resultOverlay.hidden = true;
      this.updateHud();

      // Spawn 2 initial targets immediately
      this.spawnTarget();
      this.spawnTarget();

      const loop = (ts) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        this.update(dt, ts);
        this.draw(ts);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(640, Math.floor(rect.width * dpr));
      const h = Math.max(360, Math.floor(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    reload() {
      const now = performance.now();
      if (this.ammo >= this.maxAmmo || now < this.reloadingUntil) return;
      this.reloadsCount++;
      if (this.emptyAt > 0) {
        this.reloadReactionTimes.push(now - this.emptyAt);
        this.emptyAt = 0;
      }
      this.reloadingUntil = now + 750;
      AUDIO.playSfx("reload");
      this.updateHud();
    }

    shoot() {
      const now = performance.now();
      if (now < this.reloadingUntil) return;
      if (this.ammo <= 0) {
        AUDIO.playSfx("empty_click");
        this.popups.push({
          x: this.mouseX,
          y: this.mouseY - 0.04,
          text: "VIDE ! [R] RECHARGER",
          color: "#ff8c82",
          life: 0.9
        });
        return;
      }

      this.ammo--;
      this.shotsFired++;
      this.recoil = 1.0;
      this.muzzleFlash = 1.0;
      AUDIO.playSfx("gunshot");

      // Eject brass shell casing
      this.effects.push({
        kind: "casing",
        x: 0.56,
        y: 0.88,
        vx: 0.25 + Math.random() * 0.2,
        vy: -0.45 - Math.random() * 0.2,
        rot: 0,
        vrot: 10 + Math.random() * 8,
        life: 0.9
      });

      // Check hit against active targets (front-to-back = highest lane first)
      const sorted = [...this.targets].sort((a, b) => b.lane - a.lane);
      let hitTarget = null;
      let isHeadshot = false;

      for (const t of sorted) {
        if (t.state === "falling") continue;
        const scale = t.lane === 0 ? 0.62 : t.lane === 1 ? 0.84 : 1.08;
        const hw = 0.036 * scale;
        const hh = 0.115 * scale;
        const currentY = t.y + (1 - t.pop) * hh * 1.15;

        if (
          Math.abs(this.mouseX - t.x) <= hw &&
          this.mouseY >= currentY - hh &&
          this.mouseY <= currentY + hh * 0.65
        ) {
          hitTarget = t;
          isHeadshot = this.mouseY <= currentY - hh * 0.22;
          break;
        }
      }

      if (hitTarget) {
        this.shotsHit++;
        this.kills++;
        if (hitTarget.spawnTs) {
          this.reactionTimes.push(now - hitTarget.spawnTs);
        }
        hitTarget.state = "falling";
        hitTarget.fallVy = -0.18;
        AUDIO.playSfx("hit_target");

        let pts = hitTarget.kind === "officer" ? 250 : hitTarget.kind === "runner" ? 150 : 100;
        if (isHeadshot) {
          this.headshots++;
          pts += 100;
        }
        this.score += pts;

        // Helmet pop effect on headshot!
        if (isHeadshot) {
          this.effects.push({
            kind: "helmet",
            x: hitTarget.x,
            y: hitTarget.y - 0.06,
            vx: (Math.random() - 0.5) * 0.3,
            vy: -0.55,
            rot: 0,
            vrot: (Math.random() > 0.5 ? 1 : -1) * 11,
            life: 1.0
          });
        }

        // Dust/smoke puff
        for (let i = 0; i < 6; i++) {
          this.effects.push({
            kind: "smoke",
            x: hitTarget.x + (Math.random() - 0.5) * 0.03,
            y: hitTarget.y,
            vx: (Math.random() - 0.5) * 0.08,
            vy: -0.05 - Math.random() * 0.08,
            r: 8 + Math.random() * 12,
            life: 0.55
          });
        }

        this.popups.push({
          x: hitTarget.x,
          y: hitTarget.y - 0.08,
          text: isHeadshot ? `CASQUE TOUCHÉ ! +${pts}` : `+${pts}`,
          color: isHeadshot ? "#ffd27d" : "#e8dcc8",
          life: 0.95
        });
      } else {
        // Missed shot dust puff on ground
        this.effects.push({
          kind: "smoke",
          x: this.mouseX,
          y: this.mouseY,
          vx: 0,
          vy: -0.04,
          r: 7,
          life: 0.35
        });
      }

      if (this.ammo === 0) {
        this.emptyAt = now;
        // Auto-hint reload
        setTimeout(() => {
          if (this.running && this.ammo === 0) {
            this.popups.push({
              x: 0.5,
              y: 0.78,
              text: "PLUS DE CARTOUCHES — APPUYEZ SUR [R] OU CLIC DROIT",
              color: "#ff9c8a",
              life: 1.1
            });
          }
        }, 120);
      }

      this.updateHud();
    }

    spawnTarget() {
      const activeCount = this.targets.filter((t) => t.state !== "falling").length;
      if (activeCount >= 5) return;

      const lane = Math.random() < 0.35 ? 0 : Math.random() < 0.65 ? 1 : 2;
      const laneY = lane === 0 ? 0.50 : lane === 1 ? 0.62 : 0.75;
      const r = Math.random();
      const kind = r < 0.2 ? "officer" : r < 0.55 ? "runner" : "rifleman";

      const nowTs = performance.now();
      if (kind === "runner") {
        const fromLeft = Math.random() < 0.5;
        this.targets.push({
          kind,
          lane,
          spawnTs: nowTs,
          x: fromLeft ? -0.05 : 1.05,
          y: laneY,
          vx: (fromLeft ? 1 : -1) * (0.16 + Math.random() * 0.09),
          pop: 1,
          state: "running",
          ttl: 5.5,
          bobPhase: Math.random() * 6
        });
      } else {
        const holdTime = kind === "officer" ? 1.85 : 2.65;
        this.targets.push({
          kind,
          lane,
          spawnTs: nowTs,
          x: 0.12 + Math.random() * 0.76,
          y: laneY,
          vx: 0,
          pop: 0,
          state: "rising",
          hold: holdTime,
          holdMax: holdTime,
          ttl: 4.5
        });
      }
    }

    update(dt, now) {
      this.resize();

      if (this.reloadingUntil > 0 && now >= this.reloadingUntil) {
        this.reloadingUntil = 0;
        this.ammo = this.maxAmmo;
        this.updateHud();
      }

      this.timeLeft = Math.max(0, this.timeLeft - dt);
      this.recoil = Math.max(0, this.recoil - dt * 5.5);
      this.muzzleFlash = Math.max(0, this.muzzleFlash - dt * 11);
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTarget();
        this.spawnTimer = 0.75 + Math.random() * 0.7;
      }

      // Update targets
      for (const t of this.targets) {
        if (t.state === "rising") {
          t.pop = Math.min(1, t.pop + dt * 3.4);
          if (t.pop >= 1) t.state = "aiming";
        } else if (t.state === "aiming") {
          t.hold -= dt;
          if (t.hold <= 0) {
            this.enemyFire(t);
            t.state = "ducking";
          }
        } else if (t.state === "ducking") {
          t.pop = Math.max(0, t.pop - dt * 2.8);
          if (t.pop <= 0) t.dead = true;
        } else if (t.state === "running") {
          t.x += t.vx * dt;
          t.bobPhase += dt * 11;
          if (t.x < -0.1 || t.x > 1.1) t.dead = true;
        } else if (t.state === "falling") {
          t.fallVy += dt * 1.4;
          t.y += t.fallVy * dt;
          t.pop = Math.max(0, t.pop - dt * 1.8);
          if (t.y > 1.05 || t.pop <= 0) t.dead = true;
        }
      }
      this.targets = this.targets.filter((t) => !t.dead);

      // Update effects
      for (const ef of this.effects) {
        ef.life -= dt;
        ef.x += (ef.vx || 0) * dt;
        ef.y += (ef.vy || 0) * dt;
        if (ef.kind === "helmet" || ef.kind === "casing") {
          ef.vy += dt * 1.5;
          ef.rot += ef.vrot * dt;
        }
      }
      this.effects = this.effects.filter((ef) => ef.life > 0);

      for (const p of this.popups) {
        p.life -= dt;
        p.y -= dt * 0.055;
      }
      this.popups = this.popups.filter((p) => p.life > 0);

      this.updateHud();

      if (this.lives <= 0 || this.timeLeft <= 0) {
        this.finish();
      }
    }

    enemyFire(t) {
      if (!this.running || this.lives <= 0) return;
      this.lives = Math.max(0, this.lives - 1);
      this.damageFlash = 1.0;
      this.recoil = 1.3;
      AUDIO.playSfx("enemy_shot");

      this.popups.push({
        x: t.x,
        y: t.y - 0.12,
        text: "TIR ENNEMI ! -1 VIE",
        color: "#ff5c52",
        life: 1.05
      });
      this.updateHud();
    }

    finish() {
      this.stop();
      const elapsedSec = Math.max(0.5, (performance.now() - this.startTs) / 1000);
      const accuracy = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
      const livesLost = this.maxLives - this.lives;
      const avgReactionMs = this.reactionTimes.length
        ? Math.round(this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length)
        : null;
      const avgReloadMs = this.reloadReactionTimes.length
        ? Math.round(this.reloadReactionTimes.reduce((a, b) => a + b, 0) / this.reloadReactionTimes.length)
        : null;
      const fireRate = (this.shotsFired / elapsedSec).toFixed(2);

      let outcome = "held";
      let rankTitle = "DÉFENSEUR DE FLEURY";
      if (this.lives <= 0) {
        outcome = "dead";
        rankTitle = "MORT AU CHAMP D'HONNEUR";
      } else if (this.kills >= 12 || this.score >= 1600) {
        outcome = "ace";
        rankTitle = "TIREUR D'ÉLITE DU 151e R.I.";
      } else if (this.kills < 5) {
        outcome = "overrun";
        rankTitle = "CASEMATE SUBMERGÉE";
      }

      const summary = {
        score: this.score,
        kills: this.kills,
        headshots: this.headshots,
        livesLeft: this.lives,
        livesLost,
        accuracy,
        avgReactionMs,
        avgReloadMs,
        reloadsCount: this.reloadsCount,
        fireRate,
        outcome,
        rankTitle
      };

      const reactionLabel = avgReactionMs !== null ? `${(avgReactionMs / 1000).toFixed(2)} s (${fireRate} tirs/s)` : "—";
      const reloadLabel = avgReloadMs !== null
        ? `${(avgReloadMs / 1000).toFixed(2)} s (${this.reloadsCount}×)`
        : this.reloadsCount > 0
        ? `Anticipé (${this.reloadsCount}×)`
        : "Aucun (0×)";

      this.hud.resultTitle.textContent = rankTitle;
      this.hud.resultStats.innerHTML = `
        <div><span>Score total</span><strong>${this.score} pts</strong></div>
        <div><span>Assaillants neutralisés</span><strong>${this.kills} (${this.headshots} au casque)</strong></div>
        <div><span>Précision</span><strong>${accuracy}%</strong></div>
        <div><span>Rapidité de tir (réaction)</span><strong>${reactionLabel}</strong></div>
        <div><span>Rapidité de rechargement</span><strong>${reloadLabel}</strong></div>
        <div><span>Vies perdues</span><strong>${livesLost} / ${this.maxLives}</strong></div>
      `;

      if (this.hud.onFinishRender) {
        this.hud.onFinishRender(summary, this.isArcade);
      }

      this.hud.resultOverlay.hidden = false;

      if (this.onComplete) {
        this.hud.btnContinueAfterShoot.onclick = () => {
          this.hud.resultOverlay.hidden = true;
          this.onComplete(summary);
        };
      }
    }

    updateHud() {
      this.hud.score.textContent = this.score;
      this.hud.kills.textContent = this.kills;
      this.hud.timer.textContent = `${Math.ceil(this.timeLeft)}s`;

      const now = performance.now();
      if (now < this.reloadingUntil) {
        this.hud.ammoText.textContent = "RECHARGEMENT...";
      } else {
        this.hud.ammoText.textContent = `${this.ammo} / ${this.maxAmmo}`;
      }

      if (this.hud.livesWrap) {
        let hearts = "";
        for (let i = 0; i < this.maxLives; i++) {
          hearts += `<span class="life-heart ${i < this.lives ? "alive" : "lost"}">♥</span>`;
        }
        this.hud.livesWrap.innerHTML = hearts;
      }

      if (this.hud.bulletsWrap) {
        let html = "";
        for (let i = 0; i < this.maxAmmo; i++) {
          html += `<span class="bullet-pip ${i < this.ammo ? "loaded" : "spent"}"></span>`;
        }
        this.hud.bulletsWrap.innerHTML = html;
      }
    }

    draw() {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;

      ctx.clearRect(0, 0, W, H);

      // Background with subtle recoil shake
      const shakeY = this.recoil * 10;
      const shakeX = (Math.random() - 0.5) * this.recoil * 6;
      ctx.save();
      ctx.translate(shakeX, shakeY);
      if (this.bgImg.complete && this.bgImg.naturalWidth > 0) {
        ctx.drawImage(this.bgImg, -16, -16, W + 32, H + 32);
      } else {
        ctx.fillStyle = "#181210";
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();

      // Draw 3 depth lanes (back-to-front) with cover ridges so soldiers pop from behind cover!
      for (let lane = 0; lane <= 2; lane++) {
        // Targets in this lane
        for (const t of this.targets) {
          if (t.lane === lane) this.drawGermanTarget(ctx, t, W, H);
        }
        // Cover ridge in front of this lane
        this.drawCoverLane(ctx, lane, W, H);
      }

      // Effects (helmets, casings, smoke)
      for (const ef of this.effects) {
        const ex = ef.x * W;
        const ey = ef.y * H;
        if (ef.kind === "smoke") {
          ctx.fillStyle = `rgba(215, 205, 190, ${Math.min(0.6, ef.life)})`;
          ctx.beginPath();
          ctx.arc(ex, ey, ef.r * (1.5 - ef.life * 0.5), 0, Math.PI * 2);
          ctx.fill();
        } else if (ef.kind === "helmet") {
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(ef.rot);
          ctx.fillStyle = "#3c463e";
          ctx.strokeStyle = "#060606";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 16, Math.PI, 0);
          ctx.lineTo(20, 6);
          ctx.lineTo(-20, 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (ef.kind === "casing") {
          ctx.save();
          ctx.translate(ex, ey);
          ctx.rotate(ef.rot);
          ctx.fillStyle = "#d9a441";
          ctx.strokeStyle = "#080706";
          ctx.lineWidth = 2;
          ctx.fillRect(-4, -10, 8, 20);
          ctx.strokeRect(-4, -10, 8, 20);
          ctx.restore();
        }
      }

      // Floating score popups
      ctx.textAlign = "center";
      ctx.font = `800 ${Math.round(W * 0.016)}px "Segoe UI", sans-serif`;
      for (const p of this.popups) {
        ctx.globalAlpha = Math.min(1, p.life * 1.4);
        ctx.fillStyle = "#000";
        ctx.fillText(p.text, p.x * W + 2, p.y * H + 2);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x * W, p.y * H);
      }
      ctx.globalAlpha = 1;

      // Casemate firing-slit vignette frame + Lebel barrel & muzzle flash
      this.drawCasemateFrame(ctx, W, H);

      // Red blood/damage flash when hit by enemy fire
      if (this.damageFlash > 0) {
        const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.22, W / 2, H / 2, W * 0.65);
        grad.addColorStop(0, "rgba(180, 20, 18, 0)");
        grad.addColorStop(1, `rgba(195, 22, 18, ${(this.damageFlash * 0.72).toFixed(2)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      this.drawReticle(ctx, this.mouseX * W, this.mouseY * H, W);
    }

    drawCoverLane(ctx, lane, W, H) {
      const yBase = lane === 0 ? H * 0.53 : lane === 1 ? H * 0.66 : H * 0.80;
      const col = lane === 0 ? "#241d19" : lane === 1 ? "#1b1613" : "#120f0d";
      ctx.fillStyle = col;
      ctx.strokeStyle = "#050505";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, yBase);
      for (let x = 0; x <= W; x += W / 8) {
        const wave = Math.sin(x * 0.012 + lane * 2.1) * (lane === 2 ? 18 : 12);
        ctx.lineTo(x, yBase + wave);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sandbags on foreground lane
      if (lane === 2) {
        for (let sx = 40; sx < W; sx += 130) {
          const sy = yBase - 8 + Math.sin(sx * 0.02) * 10;
          ctx.fillStyle = "#4f463a";
          ctx.strokeStyle = "#070606";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(sx, sy, 98, 32, 10);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    drawGermanTarget(ctx, t, W, H) {
      const scale = (t.lane === 0 ? 0.62 : t.lane === 1 ? 0.84 : 1.08) * (W / 1280);
      const bob = t.state === "running" ? Math.abs(Math.sin(t.bobPhase)) * 8 * scale : 0;
      const x = t.x * W;
      const y = t.y * H + (1 - t.pop) * 105 * scale - bob;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Feldgrau torso
      const tunicCol = t.kind === "officer" ? "#3b473e" : "#4a564c";
      ctx.fillStyle = tunicCol;
      ctx.strokeStyle = "#050505";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-32, 78);
      ctx.lineTo(-28, 12);
      ctx.lineTo(0, 4);
      ctx.lineTo(28, 12);
      ctx.lineTo(32, 78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Officer red collar tabs or rifleman straps
      if (t.kind === "officer") {
        ctx.fillStyle = "#a3332d";
        ctx.fillRect(-14, 10, 28, 10);
      } else {
        ctx.strokeStyle = "#221a14";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-14, 10);
        ctx.lineTo(-14, 65);
        ctx.moveTo(14, 10);
        ctx.lineTo(14, 65);
        ctx.stroke();
      }

      // Face
      ctx.fillStyle = "#cfb49c";
      ctx.strokeStyle = "#050505";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, -16, 18, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes
      ctx.fillStyle = "#090909";
      ctx.fillRect(-8, -20, 5, 5);
      ctx.fillRect(3, -20, 5, 5);

      // Authentic M1916 Stahlhelm or Officer Pickelhaube/Cap
      if (t.kind === "officer") {
        ctx.fillStyle = "#333d36";
        ctx.beginPath();
        ctx.ellipse(0, -34, 24, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#a3332d";
        ctx.fillRect(-20, -33, 40, 5);
      } else {
        ctx.fillStyle = "#3a453c";
        ctx.beginPath();
        ctx.arc(0, -28, 22, Math.PI, 0);
        ctx.lineTo(28, -20);
        ctx.lineTo(-28, -20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Rifle barrel pointing when aiming + urgency warning!
      if (t.state === "aiming") {
        const ratio = Math.max(0, t.hold / (t.holdMax || 2.4));
        const urgent = ratio < 0.45;
        ctx.strokeStyle = "#161210";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(14, 24);
        ctx.lineTo(22, -6);
        ctx.stroke();

        // Danger glint grows & turns crimson right before firing
        ctx.fillStyle = urgent ? "rgba(255, 68, 56, 0.95)" : "rgba(255, 196, 92, 0.85)";
        ctx.beginPath();
        ctx.arc(22, -8, urgent ? 9 : 5, 0, Math.PI * 2);
        ctx.fill();

        if (urgent) {
          ctx.fillStyle = "#ff4d42";
          ctx.strokeStyle = "#000";
          ctx.lineWidth = 3;
          ctx.font = '900 22px "Segoe UI", sans-serif';
          ctx.textAlign = "center";
          ctx.strokeText("!", 0, -56);
          ctx.fillText("!", 0, -56);
        }
      }

      ctx.restore();
    }

    drawCasemateFrame(ctx, W, H) {
      // Concrete bunker slit silhouette at top & bottom corners
      ctx.fillStyle = "rgba(8, 7, 7, 0.72)";
      ctx.fillRect(0, 0, W, H * 0.09);
      ctx.fillRect(0, H * 0.89, W, H * 0.11);

      // Lebel rifle silhouette pointing toward crosshair
      const rx = W * 0.52 + (this.mouseX - 0.5) * 140;
      const ry = H + this.recoil * 36;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate((this.mouseX - 0.5) * 0.28);

      if (this.muzzleFlash > 0) {
        ctx.fillStyle = `rgba(255, 200, 95, ${this.muzzleFlash})`;
        ctx.beginPath();
        ctx.arc(0, -H * 0.20, 38 * this.muzzleFlash, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = "#3a291c";
      ctx.strokeStyle = "#050505";
      ctx.lineWidth = 4;
      ctx.fillRect(-14, -H * 0.14, 28, H * 0.18);
      ctx.strokeRect(-14, -H * 0.14, 28, H * 0.18);

      ctx.fillStyle = "#24272a";
      ctx.fillRect(-6, -H * 0.21, 12, H * 0.09);
      ctx.strokeRect(-6, -H * 0.21, 12, H * 0.09);
      ctx.restore();
    }

    drawReticle(ctx, x, y, W) {
      const r = Math.max(18, W * 0.019) + this.recoil * 12;
      ctx.save();
      ctx.strokeStyle = this.ammo > 0 ? "#f0be6e" : "#ff6b6b";
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();

      const tick = r * 0.55;
      ctx.beginPath();
      ctx.moveTo(x - r - tick, y);
      ctx.lineTo(x - r * 0.45, y);
      ctx.moveTo(x + r * 0.45, y);
      ctx.lineTo(x + r + tick, y);
      ctx.moveTo(x, y - r - tick);
      ctx.lineTo(x, y - r * 0.45);
      ctx.moveTo(x, y + r * 0.45);
      ctx.lineTo(x, y + r + tick);
      ctx.stroke();

      ctx.fillStyle = "#ff4e42";
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  window.VerdunShooter = VerdunShooter;
})();
