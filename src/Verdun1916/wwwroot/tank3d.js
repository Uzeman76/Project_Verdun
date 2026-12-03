// ============================================================================
// VERDUN 1916 — Séquence Pilote de Char 3D (WebGL pur, contrôles ZQSD)
// Vous pilotez un char d'assaut français, détruisez 3 chars allemands (3 PV
// chacun), puis votre char est détruit sous un tir d'artillerie final pour
// enchaîner sur la suite du scénario.
// ============================================================================

(() => {
  const AUDIO = window.verdunAudio;

  // ---------------------------- Maths 3D -----------------------------------
  function mat4Perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  function mat4TRS(tx, ty, tz, ry, sx, sy, sz) {
    const c = Math.cos(ry), s = Math.sin(ry);
    return new Float32Array([
      c * sx, 0, -s * sx, 0,
      0, sy, 0, 0,
      s * sz, 0, c * sz, 0,
      tx, ty, tz, 1
    ]);
  }

  function projectPoint(mvp, x, y, z, w, h) {
    const cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
    const cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
    const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
    if (cw <= 0.1) return null;
    return {
      x: (cx / cw * 0.5 + 0.5) * w,
      y: (1 - (cy / cw * 0.5 + 0.5)) * h,
      w: cw
    };
  }

  // ---------------------------- Shaders WebGL ------------------------------
  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    uniform mat4 uMVP;
    uniform mat4 uModel;
    varying vec3 vNorm;
    varying vec3 vWorld;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorld = wp.xyz;
      vNorm = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm;
      gl_Position = uMVP * vec4(aPos, 1.0);
    }
  `;

  const FS = `
    precision mediump float;
    uniform vec3 uColor;
    uniform vec3 uCamPos;
    varying vec3 vNorm;
    varying vec3 vWorld;
    void main() {
      vec3 n = normalize(vNorm);
      vec3 lightDir = normalize(vec3(0.45, 0.85, 0.35));
      float diff = max(dot(n, lightDir), 0.0);
      vec3 col = uColor * (0.42 + 0.68 * diff);
      float dist = length(vWorld - uCamPos);
      float fog = clamp((dist - 22.0) / 58.0, 0.0, 1.0);
      vec3 fogCol = vec3(0.18, 0.11, 0.09);
      gl_FragColor = vec4(mix(col, fogCol, fog), 1.0);
    }
  `;

  class VerdunTank3D {
    constructor(glCanvas, overlayCanvas, hud) {
      this.glCanvas = glCanvas;
      this.overlayCanvas = overlayCanvas;
      this.octx = overlayCanvas.getContext("2d");
      this.hud = hud;

      this.gl = null;
      this.running = false;
      this.rafId = null;
      this.onComplete = null;
      this.isArcade = false;

      this.keys = {};
      this.mouseX = 0.5;
      this.lastTs = 0;

      // Player tank
      this.player = {
        x: 0, z: 24,
        yaw: 0,           // 0 faces -Z
        turretYaw: 0,
        hp: 5, maxHp: 5,
        reload: 0,
        recoil: 0,
        alive: true
      };

      this.enemies = [];
      this.shells = [];
      this.particles = [];
      this.craters = [];
      this.cameraShake = 0;
      this.phase = "combat"; // "combat" | "final_blast" | "ended"
      this.phaseTimer = 0;

      this.initGL();
      this.bindInputs();
    }

    initGL() {
      const gl = this.glCanvas.getContext("webgl", { antialias: true });
      if (!gl) return;
      this.gl = gl;

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        return sh;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      this.prog = prog;
      this.loc = {
        aPos: gl.getAttribLocation(prog, "aPos"),
        aNorm: gl.getAttribLocation(prog, "aNorm"),
        uMVP: gl.getUniformLocation(prog, "uMVP"),
        uModel: gl.getUniformLocation(prog, "uModel"),
        uColor: gl.getUniformLocation(prog, "uColor"),
        uCamPos: gl.getUniformLocation(prog, "uCamPos")
      };

      // Build unit cube mesh (pos + norm)
      const cubeVerts = new Float32Array([
        // +Z
        -0.5,-0.5, 0.5, 0,0,1,  0.5,-0.5, 0.5, 0,0,1,  0.5, 0.5, 0.5, 0,0,1,
        -0.5,-0.5, 0.5, 0,0,1,  0.5, 0.5, 0.5, 0,0,1, -0.5, 0.5, 0.5, 0,0,1,
        // -Z
         0.5,-0.5,-0.5, 0,0,-1, -0.5,-0.5,-0.5, 0,0,-1, -0.5, 0.5,-0.5, 0,0,-1,
         0.5,-0.5,-0.5, 0,0,-1, -0.5, 0.5,-0.5, 0,0,-1,  0.5, 0.5,-0.5, 0,0,-1,
        // +Y
        -0.5, 0.5, 0.5, 0,1,0,  0.5, 0.5, 0.5, 0,1,0,  0.5, 0.5,-0.5, 0,1,0,
        -0.5, 0.5, 0.5, 0,1,0,  0.5, 0.5,-0.5, 0,1,0, -0.5, 0.5,-0.5, 0,1,0,
        // -Y
        -0.5,-0.5,-0.5, 0,-1,0,  0.5,-0.5,-0.5, 0,-1,0,  0.5,-0.5, 0.5, 0,-1,0,
        -0.5,-0.5,-0.5, 0,-1,0,  0.5,-0.5, 0.5, 0,-1,0, -0.5,-0.5, 0.5, 0,-1,0,
        // +X
         0.5,-0.5, 0.5, 1,0,0,  0.5,-0.5,-0.5, 1,0,0,  0.5, 0.5,-0.5, 1,0,0,
         0.5,-0.5, 0.5, 1,0,0,  0.5, 0.5,-0.5, 1,0,0,  0.5, 0.5, 0.5, 1,0,0,
        // -X
        -0.5,-0.5,-0.5,-1,0,0, -0.5,-0.5, 0.5,-1,0,0, -0.5, 0.5, 0.5,-1,0,0,
        -0.5,-0.5,-0.5,-1,0,0, -0.5, 0.5, 0.5,-1,0,0, -0.5, 0.5,-0.5,-1,0,0
      ]);
      this.cubeVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVBO);
      gl.bufferData(gl.ARRAY_BUFFER, cubeVerts, gl.STATIC_DRAW);
      this.cubeCount = 36;

      // Build Verdun terrain mesh (muddy hills & craters)
      const N = 48;
      const size = 110;
      const tVerts = [];
      const hAt = (x, z) => {
        const d = Math.hypot(x, z);
        const rim = Math.max(0, (d - 34) * 0.25);
        return Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.55 + rim;
      };
      for (let iz = 0; iz < N; iz++) {
        for (let ix = 0; ix < N; ix++) {
          const x0 = -size / 2 + (ix / N) * size;
          const z0 = -size / 2 + (iz / N) * size;
          const x1 = -size / 2 + ((ix + 1) / N) * size;
          const z1 = -size / 2 + ((iz + 1) / N) * size;
          const p00 = [x0, hAt(x0, z0), z0];
          const p10 = [x1, hAt(x1, z0), z0];
          const p01 = [x0, hAt(x0, z1), z1];
          const p11 = [x1, hAt(x1, z1), z1];
          const addTri = (a, b, c) => {
            const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
            const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            const l = Math.hypot(nx, ny, nz) || 1;
            nx /= l; ny /= l; nz /= l;
            if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
            tVerts.push(a[0], a[1], a[2], nx, ny, nz);
            tVerts.push(b[0], b[1], b[2], nx, ny, nz);
            tVerts.push(c[0], c[1], c[2], nx, ny, nz);
          };
          addTri(p00, p01, p10);
          addTri(p10, p01, p11);
        }
      }
      this.terrainVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.terrainVBO);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tVerts), gl.STATIC_DRAW);
      this.terrainCount = tVerts.length / 6;

      gl.enable(gl.DEPTH_TEST);
    }

    bindInputs() {
      window.addEventListener("keydown", (e) => {
        if (!this.running) return;
        const k = e.key.toLowerCase();
        this.keys[k] = true;
        if (k === " " || e.code === "Space") {
          e.preventDefault();
          this.firePlayerCannon();
        }
      });
      window.addEventListener("keyup", (e) => {
        this.keys[e.key.toLowerCase()] = false;
      });
      this.overlayCanvas.addEventListener("pointermove", (e) => {
        if (!this.running) return;
        const r = this.overlayCanvas.getBoundingClientRect();
        if (r.width) this.mouseX = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      });
      this.overlayCanvas.addEventListener("pointerdown", (e) => {
        if (!this.running || e.button !== 0) return;
        this.firePlayerCannon();
      });
    }

    start({ isArcade = false, onComplete = null } = {}) {
      this.isArcade = isArcade;
      this.onComplete = onComplete;
      this.keys = {};
      this.phase = "combat";
      this.phaseTimer = 0;
      this.cameraShake = 0;
      this.shells = [];
      this.particles = [];

      this.player = {
        x: 0, z: 22,
        yaw: 0,
        turretYaw: 0,
        hp: 5, maxHp: 5,
        reload: 0,
        recoil: 0,
        alive: true
      };

      // 3 German tanks, each with 3 HP (= 3x player cannon damage!)
      this.enemies = [
        { id: 1, name: "Panzer I", x: -16, z: -12, yaw: 0.4, hp: 3, maxHp: 3, fireCd: 2.8, alive: true, patrolDir: 1, speed: 3.6 },
        { id: 2, name: "Panzer II", x: 0, z: -24, yaw: 0, hp: 3, maxHp: 3, fireCd: 3.8, alive: true, patrolDir: -1, speed: 3.1 },
        { id: 3, name: "Panzer III", x: 17, z: -10, yaw: -0.4, hp: 3, maxHp: 3, fireCd: 4.5, alive: true, patrolDir: 1, speed: 3.9 }
      ];

      // Scattered ruined pillars / rocks for 3D depth
      this.craters = [];
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const dist = 12 + (i % 3) * 9;
        this.craters.push({
          x: Math.cos(ang) * dist,
          z: Math.sin(ang) * dist,
          s: 1.1 + (i % 3) * 0.6
        });
      }

      this.hud.resultOverlay.hidden = true;
      this.resize();
      this.running = true;
      this.lastTs = performance.now();
      this.updateHud();

      const loop = (ts) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
        this.lastTs = ts;
        this.update(dt);
        this.draw();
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
      const rect = this.glCanvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(640, Math.floor(rect.width * dpr));
      const h = Math.max(360, Math.floor(rect.height * dpr));
      if (this.glCanvas.width !== w || this.glCanvas.height !== h) {
        this.glCanvas.width = w;
        this.glCanvas.height = h;
        this.overlayCanvas.width = w;
        this.overlayCanvas.height = h;
      }
    }

    firePlayerCannon() {
      if (this.phase !== "combat" || !this.player.alive || this.player.reload > 0) return;
      this.player.reload = 1.05;
      this.player.recoil = 1.0;
      this.cameraShake = 0.55;
      AUDIO.playSfx("explosion");

      const aimYaw = this.player.yaw + this.player.turretYaw;
      const dx = -Math.sin(aimYaw);
      const dz = -Math.cos(aimYaw);

      this.shells.push({
        fromPlayer: true,
        x: this.player.x + dx * 2.6,
        y: 1.55,
        z: this.player.z + dz * 2.6,
        vx: dx * 42,
        vy: 0,
        vz: dz * 42,
        life: 2.2
      });

      this.spawnExplosion(this.player.x + dx * 2.7, 1.55, this.player.z + dz * 2.7, 6, [1.0, 0.72, 0.25]);
    }

    spawnExplosion(x, y, z, count, col) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x, y, z,
          vx: (Math.random() - 0.5) * 9,
          vy: 1.5 + Math.random() * 6,
          vz: (Math.random() - 0.5) * 9,
          s: 0.35 + Math.random() * 0.55,
          col,
          life: 0.45 + Math.random() * 0.45
        });
      }
    }

    update(dt) {
      this.resize();
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.8);
      this.player.reload = Math.max(0, this.player.reload - dt);
      this.player.recoil = Math.max(0, this.player.recoil - dt * 3.5);

      if (this.phase === "combat" && this.player.alive) {
        // ZQSD + Arrow keys movement
        const turnSpeed = 1.85;
        const moveSpeed = 9.5;
        if (this.keys["q"] || this.keys["arrowleft"]) this.player.yaw += turnSpeed * dt;
        if (this.keys["d"] || this.keys["arrowright"]) this.player.yaw -= turnSpeed * dt;

        let forward = 0;
        if (this.keys["z"] || this.keys["arrowup"]) forward += 1;
        if (this.keys["s"] || this.keys["arrowdown"]) forward -= 0.75;

        if (forward !== 0) {
          this.player.x += -Math.sin(this.player.yaw) * forward * moveSpeed * dt;
          this.player.z += -Math.cos(this.player.yaw) * forward * moveSpeed * dt;
          // Arena bounds
          this.player.x = Math.max(-32, Math.min(32, this.player.x));
          this.player.z = Math.max(-32, Math.min(32, this.player.z));
        }

        // Turret offset controlled smoothly by mouse X
        const targetTurret = (0.5 - this.mouseX) * 1.35;
        this.player.turretYaw += (targetTurret - this.player.turretYaw) * 0.16;

        // Update 3 enemy tanks
        let aliveCount = 0;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          aliveCount++;

          const toPlayerX = this.player.x - e.x;
          const toPlayerZ = this.player.z - e.z;
          const dist = Math.hypot(toPlayerX, toPlayerZ) || 1;
          const desiredYaw = Math.atan2(-toPlayerX, -toPlayerZ);
          e.yaw = desiredYaw;

          // Strafe / patrol around battlefield
          e.x += Math.cos(desiredYaw) * e.patrolDir * e.speed * dt;
          if (dist > 26) {
            e.x += (toPlayerX / dist) * 2.2 * dt;
            e.z += (toPlayerZ / dist) * 2.2 * dt;
          }
          if (Math.abs(e.x) > 28) e.patrolDir *= -1;
          e.z = Math.max(-30, Math.min(18, e.z));

          // Enemy fires back periodically
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            e.fireCd = 3.2 + Math.random() * 2.2;
            const sx = toPlayerX / dist;
            const sz = toPlayerZ / dist;
            this.shells.push({
              fromPlayer: false,
              x: e.x + sx * 2.4,
              y: 1.4,
              z: e.z + sz * 2.4,
              vx: sx * 25,
              vy: 0,
              vz: sz * 25,
              life: 2.5
            });
            AUDIO.playSfx("gunshot");
          }
        }

        if (aliveCount === 0) {
          // All 3 enemy tanks destroyed! Trigger scripted final artillery destruction of player's tank!
          this.phase = "final_blast";
          this.phaseTimer = 2.1;
          this.player.alive = false;
          this.player.hp = 0;
          this.cameraShake = 1.6;
          AUDIO.playSfx("whistle_explosion");
          this.spawnExplosion(this.player.x, 1.8, this.player.z, 34, [1.0, 0.45, 0.12]);
        }
      } else if (this.phase === "final_blast") {
        this.phaseTimer -= dt;
        if (Math.random() < 0.35) {
          this.spawnExplosion(
            this.player.x + (Math.random() - 0.5) * 2,
            1.4 + Math.random(),
            this.player.z + (Math.random() - 0.5) * 2,
            4,
            [0.95, 0.35, 0.1]
          );
        }
        if (this.phaseTimer <= 0) {
          this.finish(true);
        }
      }

      // Update shells
      for (const sh of this.shells) {
        sh.life -= dt;
        sh.x += sh.vx * dt;
        sh.z += sh.vz * dt;

        if (sh.fromPlayer) {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (Math.hypot(sh.x - e.x, sh.z - e.z) < 2.35) {
              sh.life = 0;
              e.hp = Math.max(0, e.hp - 1); // 1 cannon shot = 1/3 of enemy HP!
              this.cameraShake = 0.7;
              AUDIO.playSfx("hit_target");
              this.spawnExplosion(e.x, 1.5, e.z, e.hp === 0 ? 28 : 12, [1.0, 0.55, 0.18]);
              if (e.hp <= 0) {
                e.alive = false;
                AUDIO.playSfx("explosion");
              }
              break;
            }
          }
        } else if (this.phase === "combat" && this.player.alive) {
          if (Math.hypot(sh.x - this.player.x, sh.z - this.player.z) < 2.2) {
            sh.life = 0;
            this.player.hp = Math.max(0, this.player.hp - 1);
            this.cameraShake = 0.9;
            AUDIO.playSfx("explosion");
            this.spawnExplosion(this.player.x, 1.4, this.player.z, 12, [1.0, 0.3, 0.15]);
            if (this.player.hp <= 0) {
              // Destroyed in combat -> still transitions after explosion!
              this.phase = "final_blast";
              this.phaseTimer = 1.8;
              this.player.alive = false;
              this.spawnExplosion(this.player.x, 1.8, this.player.z, 28, [1.0, 0.45, 0.12]);
            }
          }
        }
      }
      this.shells = this.shells.filter((s) => s.life > 0);

      // Update particles
      for (const p of this.particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 9.8 * dt;
        if (p.y < 0.2) { p.y = 0.2; p.vy *= -0.2; }
      }
      this.particles = this.particles.filter((p) => p.life > 0);

      this.updateHud();
    }

    finish(victory) {
      this.stop();
      const destroyed = this.enemies.filter((e) => !e.alive).length;
      const summary = {
        destroyed,
        totalEnemies: this.enemies.length,
        victory
      };

      this.hud.resultTitle.textContent = victory
        ? "3 CHARS ENNEMIS DÉTRUITS — VOTRE CHAR EST PULVÉRISÉ !"
        : "CHAR HORS DE COMBAT !";
      this.hud.resultDesc.textContent = victory
        ? "Vous avez abattu les trois blindés allemands devant Fleury avant qu'un obus de 210 ne fasse exploser votre propre char. Vous parvenez à vous extraire de la carcasse en flammes..."
        : "Votre char s'est embrasé sous les tirs croisés avant d'avoir détruit toute la colonne. Vous rampez hors de la tourelle fumante vers les lignes françaises...";
      this.hud.resultOverlay.hidden = false;

      if (this.onComplete) {
        this.hud.btnContinue.onclick = () => {
          this.hud.resultOverlay.hidden = true;
          this.onComplete(summary);
        };
      }
    }

    updateHud() {
      const aliveEnemies = this.enemies.filter((e) => e.alive).length;
      this.hud.enemiesLeft.textContent = `${3 - aliveEnemies} / 3 détruits`;
      this.hud.playerHp.textContent = `${this.player.hp} / ${this.player.maxHp}`;
      this.hud.reloadText.textContent = this.player.reload > 0
        ? `RECHARGEMENT (${this.player.reload.toFixed(1)}s)`
        : "CANON 75mm PRÊT [CLIC / ESPACE]";
    }

    drawBox(mvp, tx, ty, tz, ry, sx, sy, sz, col) {
      const gl = this.gl;
      const model = mat4TRS(tx, ty, tz, ry, sx, sy, sz);
      const full = mat4Mul(mvp, model);
      gl.uniformMatrix4fv(this.loc.uMVP, false, full);
      gl.uniformMatrix4fv(this.loc.uModel, false, model);
      gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
      gl.drawArrays(gl.TRIANGLES, 0, this.cubeCount);
    }

    drawTankModel(mvp, x, z, bodyYaw, turretYaw, colHull, colTurret, recoil = 0, alive = true) {
      const hullCol = alive ? colHull : [0.14, 0.12, 0.11];
      const turCol = alive ? colTurret : [0.18, 0.14, 0.12];
      // Left & Right armored tracks
      const c = Math.cos(bodyYaw), s = Math.sin(bodyYaw);
      this.drawBox(mvp, x - c * 1.15, 0.45, z + s * 1.15, bodyYaw, 0.55, 0.9, 3.8, [0.12, 0.11, 0.10]);
      this.drawBox(mvp, x + c * 1.15, 0.45, z - s * 1.15, bodyYaw, 0.55, 0.9, 3.8, [0.12, 0.11, 0.10]);
      // Main armored hull
      this.drawBox(mvp, x, 0.85, z, bodyYaw, 2.0, 0.95, 3.5, hullCol);
      // Turret
      const tyaw = bodyYaw + turretYaw;
      this.drawBox(mvp, x, 1.6, z, tyaw, 1.35, 0.72, 1.5, turCol);
      // 75mm cannon barrel
      const bx = -Math.sin(tyaw) * (1.75 - recoil * 0.45);
      const bz = -Math.cos(tyaw) * (1.75 - recoil * 0.45);
      this.drawBox(mvp, x + bx, 1.62, z + bz, tyaw, 0.24, 0.24, 2.2, [0.18, 0.19, 0.20]);
    }

    draw() {
      const gl = this.gl;
      const W = this.glCanvas.width;
      const H = this.glCanvas.height;
      if (!gl) return;

      gl.viewport(0, 0, W, H);
      gl.clearColor(0.18, 0.11, 0.09, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Chase camera behind player tank
      const camYaw = this.player.yaw + this.player.turretYaw * 0.45;
      const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.9;
      const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.7;
      const eye = [
        this.player.x + Math.sin(camYaw) * 10.5 + shakeX,
        5.2 + shakeY,
        this.player.z + Math.cos(camYaw) * 10.5
      ];
      const target = [
        this.player.x - Math.sin(camYaw) * 8,
        1.5,
        this.player.z - Math.cos(camYaw) * 8
      ];

      const proj = mat4Perspective((52 * Math.PI) / 180, W / H, 0.2, 140);
      const view = mat4LookAt(eye, target, [0, 1, 0]);
      const vp = mat4Mul(proj, view);

      gl.useProgram(this.prog);
      gl.uniform3f(this.loc.uCamPos, eye[0], eye[1], eye[2]);

      // Draw terrain
      gl.bindBuffer(gl.ARRAY_BUFFER, this.terrainVBO);
      gl.enableVertexAttribArray(this.loc.aPos);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(this.loc.aNorm);
      gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 24, 12);
      const id = mat4TRS(0, 0, 0, 0, 1, 1, 1);
      gl.uniformMatrix4fv(this.loc.uMVP, false, vp);
      gl.uniformMatrix4fv(this.loc.uModel, false, id);
      gl.uniform3f(this.loc.uColor, 0.24, 0.19, 0.15);
      gl.drawArrays(gl.TRIANGLES, 0, this.terrainCount);

      // Bind cube for tanks, ruins, shells, explosions
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeVBO);
      gl.enableVertexAttribArray(this.loc.aPos);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(this.loc.aNorm);
      gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 24, 12);

      // Ruined concrete blocks / cover
      for (const c of this.craters) {
        this.drawBox(vp, c.x, c.s * 0.45, c.z, c.x * 0.3, c.s * 1.4, c.s * 0.9, c.s * 1.4, [0.22, 0.20, 0.19]);
      }

      // Player French Tank (Horizon-Blue)
      this.drawTankModel(
        vp,
        this.player.x,
        this.player.z,
        this.player.yaw,
        this.player.turretYaw,
        [0.28, 0.39, 0.48],
        [0.34, 0.46, 0.56],
        this.player.recoil,
        this.player.alive
      );

      // 3 German Enemy Tanks (Feldgrau)
      for (const e of this.enemies) {
        this.drawTankModel(
          vp,
          e.x,
          e.z,
          e.yaw,
          0,
          [0.30, 0.34, 0.29],
          [0.36, 0.40, 0.34],
          0,
          e.alive
        );
      }

      // Shells
      for (const sh of this.shells) {
        this.drawBox(vp, sh.x, sh.y, sh.z, 0, 0.35, 0.35, 0.35, sh.fromPlayer ? [1.0, 0.85, 0.35] : [1.0, 0.35, 0.25]);
      }

      // Explosion particles
      for (const p of this.particles) {
        this.drawBox(vp, p.x, p.y, p.z, p.life * 4, p.s, p.s, p.s, p.col);
      }

      // 2D Overlay: 3-segment HP bars above each enemy tank + aiming reticle
      const octx = this.octx;
      octx.clearRect(0, 0, W, H);

      for (const e of this.enemies) {
        const sp = projectPoint(vp, e.x, 3.1, e.z, W, H);
        if (!sp) continue;

        const barW = 78;
        const barH = 11;
        const bx = sp.x - barW / 2;
        const by = sp.y - 18;

        octx.fillStyle = "rgba(10, 9, 8, 0.88)";
        octx.fillRect(bx - 3, by - 3, barW + 6, barH + 6);

        if (e.alive) {
          const segW = (barW - 4) / 3;
          for (let i = 0; i < 3; i++) {
            octx.fillStyle = i < e.hp ? "#d94336" : "#2b2422";
            octx.fillRect(bx + i * (segW + 2), by, segW, barH);
          }
          octx.fillStyle = "#f0e4d0";
          octx.font = '700 12px "Segoe UI", sans-serif';
          octx.textAlign = "center";
          octx.fillText(`${e.name} (${e.hp}/3)`, sp.x, by - 6);
        } else {
          octx.fillStyle = "#9a8d7d";
          octx.font = '800 11px "Segoe UI", sans-serif';
          octx.textAlign = "center";
          octx.fillText("DÉTRUIT", sp.x, by + 9);
        }
      }

      // Reticle at mouseX
      if (this.phase === "combat") {
        const rx = this.mouseX * W;
        const ry = H * 0.44;
        octx.strokeStyle = this.player.reload > 0 ? "#a86d42" : "#f0be6e";
        octx.lineWidth = 2.5;
        octx.beginPath();
        octx.arc(rx, ry, 20, 0, Math.PI * 2);
        octx.stroke();
        octx.beginPath();
        octx.moveTo(rx - 28, ry); octx.lineTo(rx - 10, ry);
        octx.moveTo(rx + 10, ry); octx.lineTo(rx + 28, ry);
        octx.moveTo(rx, ry - 28); octx.lineTo(rx, ry - 10);
        octx.moveTo(rx, ry + 10); octx.lineTo(rx, ry + 28);
        octx.stroke();
      }
    }
  }

  window.VerdunTank3D = VerdunTank3D;
})();
