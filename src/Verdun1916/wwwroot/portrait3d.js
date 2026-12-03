// ============================================================================
// VERDUN 1916 — Rendu 3D temps réel des portraits (WebGL + cartes de profondeur)
// Chaque portrait BD est extrudé en relief grâce à sa depth map, éclairé
// dynamiquement, suit la souris, respire et pivote à l'entrée en scène.
// ============================================================================

(() => {
  const GRID = 96;           // Subdivision du maillage (97 x 97 sommets)
  const DEPTH_SCALE = 0.34;  // Amplitude du relief 3D
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUV;
    uniform mat4 uMVP;
    uniform mat3 uNormalMat;
    uniform float uTime;
    uniform float uBreath;
    varying vec2 vUV;
    varying vec3 vN;
    varying float vDepth;
    void main() {
      vec3 p = aPos;
      // Respiration naturelle du buste tout en gardant les pieds ancrés au sol
      float torso = smoothstep(-0.65, -0.05, p.y) * (1.0 - smoothstep(0.35, 0.78, p.y));
      float upper = smoothstep(-0.75, 0.25, p.y);
      float wave = sin(uTime * 1.55);
      p.z += wave * 0.014 * torso * uBreath;
      p.y += wave * 0.006 * upper * uBreath;
      vUV = aUV;
      vDepth = aPos.z;
      vN = uNormalMat * aNormal;
      gl_Position = uMVP * vec4(p, 1.0);
    }
  `;

  const FS = `
    precision mediump float;
    uniform sampler2D uTex;
    uniform vec3 uLightDir;
    uniform vec3 uRim;
    uniform vec3 uAmbient;
    uniform float uFade;
    uniform float uWarmth;
    varying vec2 vUV;
    varying vec3 vN;
    varying float vDepth;
    void main() {
      vec4 c = texture2D(uTex, vUV);
      if (c.a < 0.08) discard;
      vec3 n = normalize(vN);
      float diff = max(dot(n, normalize(uLightDir)), 0.0);
      float toon = 0.74 + 0.36 * smoothstep(0.12, 0.72, diff);
      float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.3) * smoothstep(0.03, 0.14, vDepth);
      vec3 col = c.rgb * toon * uAmbient + uRim * rim * 0.55;
      col += vec3(0.10, 0.03, 0.05) * uWarmth * smoothstep(0.08, 0.28, vDepth);
      gl_FragColor = vec4(col, c.a * uFade);
    }
  `;

  // ---------------------------- Mini maths matricielles ----------------------
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function multiply(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        out[c * 4 + r] = s;
      }
    }
    return out;
  }

  function modelMatrix(yaw, pitch, tz) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    // R = Ry * Rx, puis translation (colonne-majeure)
    return new Float32Array([
      cy, 0, -sy, 0,
      sy * sp, cp, cy * sp, 0,
      sy * cp, -sp, cy * cp, 0,
      0, 0, tz, 1
    ]);
  }

  function normalMat3(m) {
    return new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]);
  }

  // ---------------------------- Classe principale ----------------------------
  class Portrait3D {
    constructor(canvas, fallbackImg) {
      this.canvas = canvas;
      this.fallbackImg = fallbackImg;
      this.gl = null;
      this.ok = false;
      this.meshCache = new Map();
      this.texCache = new Map();
      this.current = null;
      this.yaw = 0; this.pitch = 0;
      this.targetYaw = 0; this.targetPitch = 0;
      this.baseYaw = 0; this.targetBaseYaw = 0;
      this.speaking = false;
      this.entry = 1; // 0 -> 1 animation d'entrée
      this.fade = 1;
      this.rim = [0.85, 0.6, 0.3];
      this.ambient = [1.0, 0.98, 0.95];
      this.warmth = 0;
      this.start = performance.now();
      this.visible = false;
      this.loadToken = 0;

      window.addEventListener("pointermove", (e) => {
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        const k = reducedMotion.matches ? 0.35 : 1;
        this.targetYaw = nx * 0.62 * k;
        this.targetPitch = ny * 0.36 * k;
      });

      this.ok = this.initGL();
      if (!this.ok) {
        canvas.hidden = true;
        fallbackImg.hidden = false;
        fallbackImg.classList.add("tilt-fallback");
      }
    }

    initGL() {
      try {
        const gl = this.canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
        if (!gl) return false;
        this.gl = gl;
        const compile = (type, src) => {
          const sh = gl.createShader(type);
          gl.shaderSource(sh, src);
          gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
          return sh;
        };
        const prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        this.prog = prog;
        this.loc = {
          aPos: gl.getAttribLocation(prog, "aPos"),
          aNormal: gl.getAttribLocation(prog, "aNormal"),
          aUV: gl.getAttribLocation(prog, "aUV"),
          uMVP: gl.getUniformLocation(prog, "uMVP"),
          uNormalMat: gl.getUniformLocation(prog, "uNormalMat"),
          uTime: gl.getUniformLocation(prog, "uTime"),
          uBreath: gl.getUniformLocation(prog, "uBreath"),
          uTex: gl.getUniformLocation(prog, "uTex"),
          uLightDir: gl.getUniformLocation(prog, "uLightDir"),
          uRim: gl.getUniformLocation(prog, "uRim"),
          uAmbient: gl.getUniformLocation(prog, "uAmbient"),
          uFade: gl.getUniformLocation(prog, "uFade"),
          uWarmth: gl.getUniformLocation(prog, "uWarmth")
        };
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        requestAnimationFrame((t) => this.frame(t));
        return true;
      } catch (err) {
        console.warn("WebGL indisponible, repli CSS 3D :", err);
        return false;
      }
    }

    async loadImage(url) {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    }

    buildMesh(depthImg, meshAspect = 1) {
      const gl = this.gl;
      const N = GRID + 1;
      const cvs = document.createElement("canvas");
      cvs.width = N; cvs.height = N;
      const ctx = cvs.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(depthImg, 0, 0, N, N);
      const px = ctx.getImageData(0, 0, N, N).data;
      const depthAt = (x, y) => {
        x = Math.max(0, Math.min(N - 1, x));
        y = Math.max(0, Math.min(N - 1, y));
        return (px[(y * N + x) * 4] / 255) * DEPTH_SCALE;
      };

      const verts = new Float32Array(N * N * 8);
      let o = 0;
      const stepX = (2 * meshAspect) / GRID;
      const stepY = 2 / GRID;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const z = depthAt(x, y);
          const dzdx = (depthAt(x + 1, y) - depthAt(x - 1, y)) / (2 * stepX);
          const dzdy = (depthAt(x, y - 1) - depthAt(x, y + 1)) / (2 * stepY);
          let nx = -dzdx, ny = -dzdy, nz = 1;
          const len = Math.hypot(nx, ny, nz);
          verts[o++] = -meshAspect + x * stepX;
          verts[o++] = 1 - y * stepY;
          verts[o++] = z;
          verts[o++] = nx / len;
          verts[o++] = ny / len;
          verts[o++] = nz / len;
          verts[o++] = x / GRID;
          verts[o++] = y / GRID;
        }
      }
      const idx = new Uint16Array(GRID * GRID * 6);
      let k = 0;
      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          const a = y * N + x, b = a + 1, c = a + N, d = c + 1;
          idx[k++] = a; idx[k++] = c; idx[k++] = b;
          idx[k++] = b; idx[k++] = c; idx[k++] = d;
        }
      }
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      return { vbo, ibo, count: idx.length };
    }

    buildTexture(img) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    hexToRgb(hex) {
      const v = parseInt(hex.replace("#", ""), 16);
      return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
    }

    /** Affiche un personnage. `warmth` (0..1) teinte le relief en rose quand l'affection est forte. */
    async setCharacter(char, warmth = 0) {
      this.warmth = warmth;
      this.fallbackImg.src = char.portrait;
      this.fallbackImg.alt = `Portrait de ${char.name}`;
      if (!this.ok) return;

      if (this.current && this.current.id === char.id) return;
      const token = ++this.loadToken;
      try {
        if (!this.texCache.has(char.id)) {
          const [color, depth] = await Promise.all([
            this.loadImage(char.portrait),
            this.loadImage(char.depth)
          ]);
          if (token !== this.loadToken) return;
          this.texCache.set(char.id, this.buildTexture(color));
          this.meshCache.set(char.id, this.buildMesh(depth));
        }
        if (token !== this.loadToken) return;
        this.current = { id: char.id, tex: this.texCache.get(char.id), mesh: this.meshCache.get(char.id) };
        this.rim = this.hexToRgb(char.accent || "#d49b4b");
        this.entry = reducedMotion.matches ? 1 : 0;
        this.fade = reducedMotion.matches ? 1 : 0;
      } catch (err) {
        console.warn("Portrait 3D : échec du chargement, repli image.", err);
        this.canvas.hidden = true;
        this.fallbackImg.hidden = false;
      }
    }

    /** Charge un personnage généré dynamiquement (corps entier transparent + depth map). */
    setCanvasTextures(id, colorCanvas, depthCanvas, accentHex = "#6ea4c9", playEntry = false, forceRebuild = true) {
      if (this.fallbackImg) {
        try {
          this.fallbackImg.src = colorCanvas.toDataURL("image/png");
        } catch (_) {}
      }
      if (!this.ok) return;

      const gl = this.gl;
      const alreadyLoaded = this.texCache.has(id) && this.meshCache.has(id);
      if (!alreadyLoaded || forceRebuild) {
        if (this.texCache.has(id)) gl.deleteTexture(this.texCache.get(id));
        if (this.meshCache.has(id)) {
          const oldMesh = this.meshCache.get(id);
          gl.deleteBuffer(oldMesh.vbo);
          gl.deleteBuffer(oldMesh.ibo);
        }
        const meshAspect = (colorCanvas.width && colorCanvas.height)
          ? colorCanvas.width / colorCanvas.height
          : 1;
        this.texCache.set(id, this.buildTexture(colorCanvas));
        this.meshCache.set(id, this.buildMesh(depthCanvas, meshAspect));
      }

      const isSame = this.current && this.current.id === id;
      this.current = { id, tex: this.texCache.get(id), mesh: this.meshCache.get(id) };
      this.rim = this.hexToRgb(accentHex || "#6ea4c9");
      this.canvas.hidden = false;
      if (this.fallbackImg) this.fallbackImg.hidden = true;
      if ((playEntry || !isSame) && !reducedMotion.matches) {
        this.entry = 0;
        this.fade = 0;
      } else {
        this.entry = 1;
        this.fade = 1;
      }
    }

    setAmbientTint(rgb) {
      if (Array.isArray(rgb) && rgb.length === 3) this.ambient = rgb;
    }

    setBaseYaw(rad) { this.targetBaseYaw = rad || 0; }
    setSpeaking(active) { this.speaking = Boolean(active); }
    setWarmth(w) { this.warmth = w; }
    setVisible(v) { this.visible = v; }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(this.canvas.clientWidth * dpr);
      const h = Math.round(this.canvas.clientHeight * dpr);
      if (w && h && (this.canvas.width !== w || this.canvas.height !== h)) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    frame(now) {
      requestAnimationFrame((t) => this.frame(t));
      if (!this.visible || !this.current) return;
      const gl = this.gl;
      this.resize();
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const t = (now - this.start) / 1000;
      const still = reducedMotion.matches;

      // Animation d'entrée : le personnage pivote vers la caméra (façon Telltale)
      this.entry = Math.min(1, this.entry + 0.035);
      this.fade = Math.min(1, this.fade + 0.06);
      const e = 1 - Math.pow(1 - this.entry, 3);
      const entryYaw = (1 - e) * -1.15;

      const idleYaw = still ? 0 : Math.sin(t * (this.speaking ? 0.95 : 0.45)) * (this.speaking ? 0.065 : 0.045);
      const idlePitch = still ? 0 : Math.sin(t * (this.speaking ? 2.6 : 0.33)) * (this.speaking ? 0.032 : 0.022);
      this.yaw += (this.targetYaw - this.yaw) * 0.08;
      this.pitch += (this.targetPitch - this.pitch) * 0.08;
      this.baseYaw += (this.targetBaseYaw - this.baseYaw) * 0.1;

      const model = modelMatrix(
        this.yaw + this.baseYaw + idleYaw + entryYaw,
        this.pitch + idlePitch,
        -4.15 - (1 - e) * 0.55 + (this.speaking ? 0.12 : 0)
      );
      const proj = perspective((30 * Math.PI) / 180, this.canvas.width / this.canvas.height, 0.1, 20);
      const mvp = multiply(proj, model);

      gl.useProgram(this.prog);
      const { mesh, tex } = this.current;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      const L = this.loc;
      gl.enableVertexAttribArray(L.aPos);
      gl.vertexAttribPointer(L.aPos, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(L.aNormal);
      gl.vertexAttribPointer(L.aNormal, 3, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(L.aUV);
      gl.vertexAttribPointer(L.aUV, 2, gl.FLOAT, false, 32, 24);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(L.uTex, 0);
      gl.uniformMatrix4fv(L.uMVP, false, mvp);
      gl.uniformMatrix3fv(L.uNormalMat, false, normalMat3(model));
      gl.uniform1f(L.uTime, t);
      gl.uniform1f(L.uBreath, still ? 0 : 1);
      // La lumière suit le regard du joueur et s'adapte à l'ambiance de la scène
      gl.uniform3f(L.uLightDir, -this.targetYaw * 2.0 + 0.35, -this.targetPitch * 1.8 + 0.55, 0.92);
      gl.uniform3f(L.uRim, this.rim[0], this.rim[1], this.rim[2]);
      gl.uniform3f(L.uAmbient, this.ambient[0], this.ambient[1], this.ambient[2]);
      gl.uniform1f(L.uFade, this.fade);
      gl.uniform1f(L.uWarmth, this.warmth);

      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  window.Portrait3D = Portrait3D;

  // --------------------------------------------------------------------------
  // Inclinaison 3D CSS légère pour les cartes (carnet, bilan) : .tilt-card
  // --------------------------------------------------------------------------
  document.addEventListener("pointermove", (e) => {
    if (reducedMotion.matches) return;
    const card = e.target.closest && e.target.closest(".tilt-card");
    document.querySelectorAll(".tilt-card.tilting").forEach((c) => {
      if (c !== card) {
        c.classList.remove("tilting");
        c.style.setProperty("--rx", "0deg");
        c.style.setProperty("--ry", "0deg");
      }
    });
    if (!card) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    card.classList.add("tilting");
    card.style.setProperty("--ry", `${(px * 14).toFixed(2)}deg`);
    card.style.setProperty("--rx", `${(-py * 12).toFixed(2)}deg`);
    card.style.setProperty("--gx", `${((px + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty("--gy", `${((py + 0.5) * 100).toFixed(1)}%`);
  });
})();
