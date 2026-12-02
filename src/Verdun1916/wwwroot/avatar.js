// ============================================================================
// VERDUN 1916 : CEUX QUI RESTENT — Rendu Corps Entier 3D (Avatar + 7 PNJ)
// Dessine en haute définition (512x900) sur fond transparent + carte de
// profondeur (depth map) pour une intégration 3D sans cadre dans le décor.
// ============================================================================

(() => {
  const W = 512;
  const H = 900;
  const INK = "#0b0a09";

  const OPTIONS = {
    skin: [
      { id: "porcelain", label: "Clair", base: "#e6c3a5", shadow: "#c79e7f" },
      { id: "warm", label: "Chaud", base: "#d6a985", shadow: "#b3825e" },
      { id: "olive", label: "Mat", base: "#c2936c", shadow: "#9c6e4b" },
      { id: "bronze", label: "Hâlé", base: "#a3724e", shadow: "#7c5134" },
      { id: "deep", label: "Foncé", base: "#784c32", shadow: "#54321e" }
    ],
    faceShape: [
      { id: "square", label: "Carré" },
      { id: "oval", label: "Ovale" },
      { id: "angular", label: "Anguleux" },
      { id: "fine", label: "Fin" }
    ],
    eyeColor: [
      { id: "brown", label: "Marron", color: "#5c3d28" },
      { id: "blue", label: "Bleu horizon", color: "#4c728f" },
      { id: "green", label: "Vert mousse", color: "#4e6e4c" },
      { id: "hazel", label: "Noisette", color: "#7d6033" },
      { id: "grey", label: "Gris acier", color: "#68747d" }
    ],
    expression: [
      { id: "determined", label: "Déterminé" },
      { id: "gentle", label: "Doux" },
      { id: "weary", label: "Éprouvé" },
      { id: "intense", label: "Intense" }
    ],
    hairStyle: [
      { id: "short", label: "Court militaire" },
      { id: "parted", label: "Raie sur le côté" },
      { id: "wavy", label: "Ondulé" },
      { id: "buzz", label: "Rasé" },
      { id: "quiff", label: "Toupet 1916" }
    ],
    hairColor: [
      { id: "chestnut", label: "Châtain", color: "#4a3324", hi: "#6b4b35" },
      { id: "black", label: "Noir corbeau", color: "#1d1b1a", hi: "#3b3634" },
      { id: "blond", label: "Blond cendré", color: "#a6864f", hi: "#c9a86b" },
      { id: "auburn", label: "Roux cuivré", color: "#853d24", hi: "#ab5638" },
      { id: "grey", label: "Poivre & sel", color: "#706d68", hi: "#9e9a93" }
    ],
    facialHair: [
      { id: "none", label: "Rasé de près" },
      { id: "handlebar", label: "Moustache Poilu" },
      { id: "brush", label: "Moustache brosse" },
      { id: "beard", label: "Barbe de tranchée" },
      { id: "goatee", label: "Bouc" }
    ],
    headgear: [
      { id: "adrian", label: "Casque Adrian" },
      { id: "kepi", label: "Képi 151e RI" },
      { id: "bonnet", label: "Bonnet de police" },
      { id: "none", label: "Tête nue" }
    ],
    uniform: [
      { id: "horizon", label: "Capote Bleu Horizon", coat: "#4a5f73", pants: "#3d4f61", collar: "#5a4636", stripe: "#c44536" },
      { id: "muddy", label: "Capote du Front", coat: "#3f4e59", pants: "#333f47", collar: "#4a3c2d", stripe: "#c44536", muddy: true },
      { id: "sergeant", label: "Vareuse Sergent", coat: "#3d5166", pants: "#324354", collar: "#2c3a47", stripe: "#d4a64a" },
      { id: "leave", label: "Tenue de Permission", coat: "#475a6e", pants: "#3a4b5c", collar: "#e2d6c3", stripe: "#5c7a94" }
    ],
    accessory: [
      { id: "none", label: "Aucun" },
      { id: "scar", label: "Cicatrice" },
      { id: "glasses", label: "Lunettes 1916" },
      { id: "scarf", label: "Écharpe en laine" },
      { id: "bandage", label: "Bandage au front" },
      { id: "pipe", label: "Pipe en bruyère" }
    ]
  };

  const DEFAULTS = {
    skin: "warm",
    faceShape: "square",
    eyeColor: "blue",
    expression: "determined",
    hairStyle: "parted",
    hairColor: "chestnut",
    facialHair: "none",
    headgear: "adrian",
    uniform: "horizon",
    accessory: "none"
  };

  function findOpt(group, id) {
    const list = OPTIONS[group] || [];
    return list.find((o) => o.id === id) || list[0];
  }

  function sanitize(cfg) {
    const out = { ...DEFAULTS };
    if (!cfg || typeof cfg !== "object") return out;
    for (const key of Object.keys(DEFAULTS)) {
      out[key] = findOpt(key, cfg[key]).id;
    }
    return out;
  }

  function randomize() {
    const out = {};
    for (const [key, list] of Object.entries(OPTIONS)) {
      out[key] = list[Math.floor(Math.random() * list.length)].id;
    }
    return out;
  }

  function drawHatching(ctx, x, y, w, h, step = 11, alpha = 0.08) {
    ctx.save();
    ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = -h; i < w + h; i += step) {
      ctx.moveTo(x + i, y + h);
      ctx.lineTo(x + i + h, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function getFacePoints(shape) {
    // Tête centrée à (256, 178) — proportions corps entier (512x900)
    switch (shape) {
      case "oval":
        return { topW: 54, midW: 56, jawW: 40, topY: 122, midY: 178, jawY: 212, chinY: 242 };
      case "angular":
        return { topW: 56, midW: 54, jawW: 36, topY: 122, midY: 178, jawY: 210, chinY: 245 };
      case "fine":
        return { topW: 48, midW: 48, jawW: 32, topY: 124, midY: 178, jawY: 210, chinY: 240 };
      case "square":
      default:
        return { topW: 56, midW: 57, jawW: 47, topY: 122, midY: 178, jawY: 214, chinY: 243 };
    }
  }

  function traceFacePath(ctx, fp) {
    ctx.beginPath();
    ctx.moveTo(256 - fp.topW, fp.topY);
    ctx.lineTo(256 + fp.topW, fp.topY);
    ctx.lineTo(256 + fp.midW, fp.midY);
    ctx.lineTo(256 + fp.jawW, fp.jawY);
    ctx.lineTo(256, fp.chinY);
    ctx.lineTo(256 - fp.jawW, fp.jawY);
    ctx.lineTo(256 - fp.midW, fp.midY);
    ctx.closePath();
  }

  // ==========================================================================
  // BRIQUES DE RENDU CORPS ENTIER (SOLDATS & PERSONNAGES)
  // ==========================================================================
  function drawSoldierBody(ctx, spec) {
    const {
      coat, pants, collar, stripe, muddy = false,
      beltColor = "#422c1d", bootColor = "#241913", putteeColor = "#394856",
      slim = false, samBrowne = false, officerBoots = false,
      collarRedTrim = false, shoulderBandage = false, scarfColor = null,
      chevrons = 2, regNum = "151", skinBase = "#d6a985"
    } = spec;

    const sw = slim ? 88 : 98; // demi-largeur d'épaules

    // 1. Jambes / Pantalon + Molletières + Brodequins
    for (const side of [-1, 1]) {
      const lx = 256 + side * 34;

      // Pantalon
      ctx.fillStyle = pants;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(lx - 26, 560);
      ctx.lineTo(lx + 26, 560);
      ctx.lineTo(lx + 22, 725);
      ctx.lineTo(lx - 22, 725);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bandes molletières ou bottes hautes
      if (officerBoots) {
        ctx.fillStyle = bootColor;
        ctx.beginPath();
        ctx.moveTo(lx - 22, 680);
        ctx.lineTo(lx + 22, 680);
        ctx.lineTo(lx + 20, 818);
        ctx.lineTo(lx - 20, 818);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Reflet cuir poli
        ctx.strokeStyle = "rgba(255,255,255,0.16)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(lx - 8, 692);
        ctx.lineTo(lx - 8, 804);
        ctx.stroke();
      } else {
        ctx.fillStyle = putteeColor;
        ctx.beginPath();
        ctx.moveTo(lx - 20, 710);
        ctx.lineTo(lx + 20, 710);
        ctx.lineTo(lx + 17, 815);
        ctx.lineTo(lx - 17, 815);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Bandes croisées
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.lineWidth = 2.5;
        for (let py = 725; py <= 800; py += 16) {
          ctx.beginPath();
          ctx.moveTo(lx - 18, py);
          ctx.lineTo(lx + 18, py + 7);
          ctx.stroke();
        }
      }

      // Pied / Brodequin
      ctx.fillStyle = bootColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(lx - 20, 810);
      ctx.lineTo(lx + 20, 810);
      ctx.lineTo(lx + side * 34 + (side < 0 ? 14 : 0), 848);
      ctx.lineTo(lx + side * 34 + (side < 0 ? 14 : 0), 866);
      ctx.lineTo(lx - side * 18, 866);
      ctx.lineTo(lx - side * 20, 845);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Boue sur les bottes
      if (muddy) {
        ctx.fillStyle = "rgba(72, 54, 38, 0.65)";
        ctx.fillRect(lx - 22, 844, 46, 20);
      }
    }

    // 2. Bras & Mains
    for (const side of [-1, 1]) {
      const sx = 256 + side * (sw - 10);
      const ex = 256 + side * (sw + 14);
      const wx = 256 + side * (sw + 6);

      // Manche
      ctx.fillStyle = coat;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(sx, 278);
      ctx.lineTo(sx + side * 32, 294);
      ctx.lineTo(ex + side * 22, 420);
      ctx.lineTo(wx + side * 18, 520);
      ctx.lineTo(wx - side * 16, 520);
      ctx.lineTo(ex - side * 18, 418);
      ctx.lineTo(sx - side * 16, 330);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Main
      ctx.fillStyle = skinBase;
      ctx.beginPath();
      ctx.roundRect(wx - 15, 518, 30, 36, 10);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Capote / Vareuse (buste + pans longs)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(256 - sw, 274);
    ctx.lineTo(256 - 48, 256);
    ctx.lineTo(256 + 48, 256);
    ctx.lineTo(256 + sw, 274);
    ctx.lineTo(256 + sw - 12, 468);
    ctx.lineTo(256 + sw + 16, 622);
    ctx.lineTo(256 + 10, 622);
    ctx.lineTo(256, 594);
    ctx.lineTo(256 - 10, 622);
    ctx.lineTo(256 - sw - 16, 622);
    ctx.lineTo(256 - sw + 12, 468);
    ctx.closePath();
    ctx.fillStyle = coat;
    ctx.fill();
    ctx.clip();

    // Ombre latérale + hachures BD
    const grad = ctx.createLinearGradient(150, 260, 360, 620);
    grad.addColorStop(0, "rgba(255,255,255,0.08)");
    grad.addColorStop(0.6, "rgba(0,0,0,0.04)");
    grad.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.fillStyle = grad;
    ctx.fillRect(120, 250, 280, 380);
    drawHatching(ctx, 130, 250, 260, 380, 10, 0.08);

    // Taches de boue sur le bas de capote
    if (muddy) {
      ctx.fillStyle = "rgba(64, 48, 34, 0.56)";
      ctx.beginPath();
      ctx.ellipse(190, 590, 48, 28, -0.2, 0, Math.PI * 2);
      ctx.ellipse(322, 602, 54, 24, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ligne de boutonnage + boutons laiton
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(256, 270);
    ctx.lineTo(256, 596);
    ctx.stroke();

    ctx.fillStyle = "#c99a49";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const by of [314, 356, 398, 440]) {
      ctx.beginPath();
      ctx.arc(244, by, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Galons de grade
    if (chevrons > 0 && stripe) {
      ctx.strokeStyle = stripe;
      ctx.lineWidth = 5;
      for (let i = 0; i < chevrons; i++) {
        ctx.beginPath();
        ctx.moveTo(182, 340 + i * 11);
        ctx.lineTo(212, 326 + i * 11);
        ctx.stroke();
      }
    }

    // Bandoulière Sam Browne (officier)
    if (samBrowne) {
      ctx.fillStyle = "#4d2f1c";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(176, 262);
      ctx.lineTo(194, 262);
      ctx.lineTo(334, 468);
      ctx.lineTo(316, 468);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Contour encré de la capote
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(256 - sw, 274);
    ctx.lineTo(256 - 48, 256);
    ctx.lineTo(256 + 48, 256);
    ctx.lineTo(256 + sw, 274);
    ctx.lineTo(256 + sw - 12, 468);
    ctx.lineTo(256 + sw + 16, 622);
    ctx.lineTo(256 + 10, 622);
    ctx.lineTo(256, 594);
    ctx.lineTo(256 - 10, 622);
    ctx.lineTo(256 - sw - 16, 622);
    ctx.lineTo(256 - sw + 12, 468);
    ctx.closePath();
    ctx.stroke();

    // Bandage d'épaule (Lukas)
    if (shoulderBandage) {
      ctx.fillStyle = "#e3d9c6";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(304, 260);
      ctx.lineTo(364, 278);
      ctx.lineTo(372, 344);
      ctx.lineTo(298, 336);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#9e2e28";
      ctx.beginPath();
      ctx.arc(336, 304, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Ceinturon + Cartouchières
    ctx.fillStyle = beltColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(256 - sw + 10, 456, (sw - 10) * 2, 24, 4);
    ctx.fill();
    ctx.stroke();

    // Boucle de ceinturon en laiton
    ctx.fillStyle = "#d4a64a";
    ctx.fillRect(243, 455, 26, 26);
    ctx.strokeRect(243, 455, 26, 26);

    // Cartouchières latérales
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#362317";
      ctx.beginPath();
      ctx.roundRect(256 + side * 48 - 16, 448, 32, 38, 4);
      ctx.fill();
      ctx.stroke();
    }

    // 5. Cou + Col / Écharpe
    ctx.fillStyle = skinBase;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.fillRect(230, 228, 52, 42);
    ctx.strokeRect(230, 228, 52, 42);

    if (scarfColor) {
      ctx.fillStyle = scarfColor;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(198, 244, 116, 40, 14);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(0,0,0,0.32)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(212, 260);
      ctx.quadraticCurveTo(256, 270, 300, 258);
      ctx.stroke();
    } else {
      ctx.fillStyle = collar;
      ctx.strokeStyle = collarRedTrim ? "#a82d25" : INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(206, 244, 100, 36, 10);
      ctx.fill();
      ctx.stroke();
      if (collarRedTrim) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      if (regNum) {
        ctx.fillStyle = "rgba(235, 220, 195, 0.8)";
        ctx.font = "bold 12px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(regNum, 224, 266);
        ctx.fillText(regNum, 288, 266);
      }
    }
  }

  function drawFaceAndHead(ctx, cfg) {
    const skin = cfg.skinObj || findOpt("skin", cfg.skin);
    const eye = cfg.eyeObj || findOpt("eyeColor", cfg.eyeColor);
    const hair = cfg.hairObj || findOpt("hairColor", cfg.hairColor);
    const fp = getFacePoints(cfg.faceShape);

    // Oreilles
    ctx.fillStyle = skin.base;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      const ex = 256 + side * (fp.midW + 5);
      ctx.beginPath();
      ctx.ellipse(ex, 174, 9, 18, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Cheveux arrière si tête nue
    if (cfg.headgear === "none" && cfg.hairStyle !== "buzz") {
      ctx.fillStyle = hair.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(256, 126, fp.topW + 10, 42, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Visage
    ctx.save();
    traceFacePath(ctx, fp);
    ctx.fillStyle = skin.base;
    ctx.fill();
    ctx.clip();

    ctx.fillStyle = skin.shadow;
    ctx.globalAlpha = 0.4;
    ctx.fillRect(256 + fp.midW - 18, 118, 28, 134);
    if (cfg.headgear !== "none") {
      ctx.fillRect(180, 120, 152, 16);
    }
    ctx.globalAlpha = 1;

    // Bandage au front
    if (cfg.accessory === "bandage") {
      ctx.fillStyle = "#e6dcc8";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(190, 126);
      ctx.lineTo(322, 140);
      ctx.lineTo(320, 155);
      ctx.lineTo(188, 142);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(138, 42, 36, 0.55)";
      ctx.beginPath();
      ctx.ellipse(286, 143, 8, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cicatrice
    if (cfg.accessory === "scar" || cfg.officerScar) {
      ctx.strokeStyle = "#8a423b";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      if (cfg.officerScar) {
        ctx.moveTo(222, 146);
        ctx.lineTo(234, 198);
      } else {
        ctx.moveTo(288, 150);
        ctx.lineTo(279, 196);
      }
      ctx.stroke();
    }

    // Tache de boue / pansement joue (Gaspard / Lukas / Saint-Clair)
    if (cfg.cheekMud) {
      ctx.fillStyle = "rgba(92, 74, 58, 0.55)";
      ctx.beginPath();
      ctx.ellipse(cfg.cheekMud === "right" ? 228 : 282, 196, 14, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (cfg.cheekPatch) {
      ctx.fillStyle = "rgba(155, 118, 92, 0.72)";
      ctx.save();
      ctx.translate(280, 204);
      ctx.rotate(0.32);
      ctx.fillRect(-13, -15, 26, 30);
      ctx.restore();
    }
    ctx.restore();

    // Contour visage
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    traceFacePath(ctx, fp);
    ctx.stroke();

    // Yeux & Sourcils
    const eyeY = 168;
    const eyeSep = 26;
    for (const side of [-1, 1]) {
      const ex = 256 + side * eyeSep;
      ctx.strokeStyle = "rgba(65, 45, 34, 0.42)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 3, 11, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();

      ctx.fillStyle = "#f2ebe1";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(ex - 13, eyeY);
      ctx.quadraticCurveTo(ex, eyeY - 9, ex + 13, eyeY);
      ctx.quadraticCurveTo(ex, eyeY + 8, ex - 13, eyeY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = eye.color;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = "#0a0908";
      ctx.beginPath();
      ctx.arc(ex, eyeY, 2.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ex - 1.7, eyeY - 1.7, 1.3, 0, Math.PI * 2);
      ctx.fill();

      // Sourcils
      ctx.strokeStyle = hair.color;
      ctx.lineWidth = 5;
      ctx.lineCap = "butt";
      ctx.beginPath();
      if (cfg.expression === "determined") {
        ctx.moveTo(ex - side * 13, eyeY - 12);
        ctx.lineTo(ex + side * 13, eyeY - 15);
      } else if (cfg.expression === "intense") {
        ctx.moveTo(ex - side * 13, eyeY - 10);
        ctx.lineTo(ex + side * 13, eyeY - 17);
      } else if (cfg.expression === "weary") {
        ctx.moveTo(ex - side * 13, eyeY - 15);
        ctx.lineTo(ex + side * 13, eyeY - 11);
      } else {
        ctx.moveTo(ex - side * 13, eyeY - 14);
        ctx.quadraticCurveTo(ex, eyeY - 17, ex + side * 13, eyeY - 13);
      }
      ctx.stroke();
    }

    // Nez
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(257, 168);
    ctx.lineTo(252, 196);
    ctx.lineTo(262, 198);
    ctx.stroke();

    // Bouche
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    if (cfg.expression === "gentle") {
      ctx.moveTo(242, 216);
      ctx.quadraticCurveTo(256, 222, 270, 216);
    } else if (cfg.expression === "weary") {
      ctx.moveTo(244, 219);
      ctx.quadraticCurveTo(256, 214, 268, 219);
    } else {
      ctx.moveTo(243, 217);
      ctx.quadraticCurveTo(256, 218, 269, 217);
    }
    ctx.stroke();

    // Barbe / Moustache
    ctx.fillStyle = hair.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    if (cfg.facialHair === "handlebar") {
      ctx.beginPath();
      ctx.moveTo(256, 204);
      ctx.lineTo(279, 206);
      ctx.lineTo(293, 218);
      ctx.lineTo(279, 224);
      ctx.lineTo(256, 216);
      ctx.lineTo(233, 224);
      ctx.lineTo(219, 218);
      ctx.lineTo(233, 206);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (cfg.facialHair === "brush") {
      ctx.beginPath();
      ctx.roundRect(234, 205, 44, 11, 4);
      ctx.fill();
      ctx.stroke();
    } else if (cfg.facialHair === "thin") {
      ctx.beginPath();
      ctx.moveTo(236, 211);
      ctx.quadraticCurveTo(256, 203, 276, 211);
      ctx.quadraticCurveTo(256, 212, 236, 211);
      ctx.fill();
      ctx.stroke();
    } else if (cfg.facialHair === "beard") {
      ctx.beginPath();
      ctx.moveTo(256 - fp.midW + 2, 186);
      ctx.lineTo(256 - fp.jawW, fp.jawY);
      ctx.lineTo(256, fp.chinY + 6);
      ctx.lineTo(256 + fp.jawW, fp.jawY);
      ctx.lineTo(256 + fp.midW - 2, 186);
      ctx.lineTo(256 + fp.jawW - 10, 202);
      ctx.lineTo(256, 200);
      ctx.lineTo(256 - fp.jawW + 10, 202);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = skin.shadow;
      ctx.beginPath();
      ctx.ellipse(256, 217, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (cfg.facialHair === "goatee") {
      ctx.beginPath();
      ctx.moveTo(239, 207);
      ctx.lineTo(273, 207);
      ctx.lineTo(268, 240);
      ctx.lineTo(256, 246);
      ctx.lineTo(244, 240);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Lunettes 1916
    if (cfg.accessory === "glasses") {
      ctx.strokeStyle = "#b89b66";
      ctx.lineWidth = 2.8;
      ctx.fillStyle = "rgba(220, 238, 255, 0.14)";
      for (const side of [-1, 1]) {
        const ex = 256 + side * eyeSep;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(256 - eyeSep + 16, eyeY - 2);
      ctx.quadraticCurveTo(256, eyeY - 6, 256 + eyeSep - 16, eyeY - 2);
      ctx.stroke();
    }

    // Pipe en bruyère
    if (cfg.accessory === "pipe") {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.fillStyle = "#2b1c14";
      ctx.beginPath();
      ctx.moveTo(264, 217);
      ctx.lineTo(308, 231);
      ctx.lineTo(305, 236);
      ctx.lineTo(262, 222);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#6e3b1f";
      ctx.beginPath();
      ctx.roundRect(302, 216, 16, 22, 5);
      ctx.fill();
      ctx.stroke();
    }

    // Cheveux
    drawMaleHair(ctx, cfg, hair, fp);

    // Coiffe
    drawSoldierHeadgear(ctx, cfg, fp);
  }

  function drawMaleHair(ctx, cfg, hair, fp) {
    if (cfg.hairStyle === "buzz") {
      if (cfg.headgear === "none") {
        ctx.fillStyle = hair.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(256 - fp.topW, 134);
        ctx.quadraticCurveTo(256, 92, 256 + fp.topW, 134);
        ctx.quadraticCurveTo(256, 124, 256 - fp.topW, 134);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    ctx.fillStyle = hair.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;

    // Pattes
    for (const side of [-1, 1]) {
      const tx = 256 + side * (fp.topW - 1);
      ctx.beginPath();
      ctx.moveTo(tx, 126);
      ctx.lineTo(tx - side * 9, 132);
      ctx.lineTo(tx - side * 4, 160);
      ctx.lineTo(tx + side * 3, 156);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (cfg.headgear !== "none") {
      if (cfg.hairStyle === "wavy" || cfg.hairStyle === "quiff" || cfg.hairStyle === "parted") {
        ctx.beginPath();
        ctx.moveTo(256 - fp.topW + 6, 126);
        ctx.quadraticCurveTo(238, 140, 222, 132);
        ctx.quadraticCurveTo(240, 124, 256 - fp.topW + 6, 126);
        ctx.fill();
        ctx.stroke();
      }
      return;
    }

    ctx.beginPath();
    if (cfg.hairStyle === "parted") {
      ctx.moveTo(256 - fp.topW - 3, 140);
      ctx.quadraticCurveTo(256 - fp.topW - 4, 84, 240, 84);
      ctx.quadraticCurveTo(288, 78, 256 + fp.topW + 6, 122);
      ctx.lineTo(256 + fp.topW + 3, 142);
      ctx.quadraticCurveTo(266, 122, 232, 124);
      ctx.quadraticCurveTo(212, 126, 256 - fp.topW - 3, 140);
    } else if (cfg.hairStyle === "wavy") {
      ctx.moveTo(256 - fp.topW - 6, 144);
      ctx.bezierCurveTo(186, 88, 222, 74, 256, 82);
      ctx.bezierCurveTo(290, 74, 326, 88, 256 + fp.topW + 6, 144);
      ctx.quadraticCurveTo(280, 122, 256, 130);
      ctx.quadraticCurveTo(232, 122, 256 - fp.topW - 6, 144);
    } else if (cfg.hairStyle === "quiff") {
      ctx.moveTo(256 - fp.topW - 3, 138);
      ctx.quadraticCurveTo(196, 98, 228, 76);
      ctx.quadraticCurveTo(272, 66, 256 + fp.topW + 5, 114);
      ctx.lineTo(256 + fp.topW + 2, 138);
      ctx.quadraticCurveTo(258, 116, 256 - fp.topW - 3, 138);
    } else {
      ctx.moveTo(256 - fp.topW - 3, 138);
      ctx.quadraticCurveTo(256 - fp.topW, 84, 256, 82);
      ctx.quadraticCurveTo(256 + fp.topW, 84, 256 + fp.topW + 3, 138);
      ctx.quadraticCurveTo(256, 118, 256 - fp.topW - 3, 138);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawSoldierHeadgear(ctx, cfg, fp) {
    if (cfg.headgear === "none") return;

    if (cfg.headgear === "adrian") {
      // Jugulaire
      ctx.strokeStyle = "#2b211a";
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(256 - fp.midW + 2, 168);
      ctx.lineTo(256 - fp.jawW + 2, fp.jawY + 2);
      ctx.moveTo(256 + fp.midW - 2, 168);
      ctx.lineTo(256 + fp.jawW - 2, fp.jawY + 2);
      ctx.stroke();

      // Cimier
      ctx.fillStyle = "#485d70";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(256, 70, 26, 14, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dôme
      ctx.fillStyle = "#52687d";
      ctx.beginPath();
      ctx.moveTo(170, 124);
      ctx.quadraticCurveTo(182, 64, 256, 64);
      ctx.quadraticCurveTo(330, 64, 342, 124);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Reflet métallique
      ctx.strokeStyle = "rgba(210, 228, 245, 0.42)";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(196, 102);
      ctx.quadraticCurveTo(212, 78, 246, 75);
      ctx.stroke();

      // Bord / Visière
      ctx.fillStyle = "#415466";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(154, 122);
      ctx.quadraticCurveTo(256, 108, 358, 122);
      ctx.lineTo(348, 134);
      ctx.quadraticCurveTo(256, 122, 164, 134);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Attribut frontal
      ctx.fillStyle = cfg.goldBadge ? "#d9a94e" : "#5c758c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(256, 98, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (cfg.headgear === "stahlhelm") {
      // Casque allemand M16 (Lukas)
      ctx.fillStyle = "#454d46";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(164, 122);
      ctx.quadraticCurveTo(174, 62, 256, 62);
      ctx.quadraticCurveTo(338, 62, 348, 122);
      ctx.lineTo(364, 146);
      ctx.lineTo(342, 148);
      ctx.lineTo(324, 128);
      ctx.lineTo(188, 128);
      ctx.lineTo(170, 148);
      ctx.lineTo(148, 146);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Visière horizontale
      ctx.beginPath();
      ctx.moveTo(166, 118);
      ctx.lineTo(346, 118);
      ctx.stroke();
    } else if (cfg.headgear === "kepi") {
      ctx.fillStyle = "#485d73";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(194, 120);
      ctx.lineTo(204, 72);
      ctx.quadraticCurveTo(256, 65, 308, 72);
      ctx.lineTo(318, 120);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#314152";
      ctx.fillRect(196, 104, 120, 16);
      ctx.strokeRect(196, 104, 120, 16);
      ctx.fillStyle = "#d9a952";
      ctx.font = "bold 14px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("151", 256, 96);
      ctx.fillStyle = "#181615";
      ctx.beginPath();
      ctx.moveTo(186, 118);
      ctx.quadraticCurveTo(256, 110, 326, 118);
      ctx.quadraticCurveTo(256, 140, 186, 118);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (cfg.headgear === "bonnet") {
      ctx.fillStyle = "#4b6178";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(192, 128);
      ctx.lineTo(188, 84);
      ctx.lineTo(256, 76);
      ctx.lineTo(324, 90);
      ctx.lineTo(318, 128);
      ctx.quadraticCurveTo(256, 118, 192, 128);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // ==========================================================================
  // PERSONNAGES FÉMININS CORPS ENTIER (CLAIRE, MARGAUX, LÉONIE)
  // ==========================================================================
  function drawFemaleFace(ctx, spec) {
    const { skin, shadow, eyeColor, lipColor = "#a85450", brows = "#2c2019", gentle = true } = spec;
    const fp = getFacePoints("fine");

    ctx.save();
    traceFacePath(ctx, fp);
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = shadow;
    ctx.globalAlpha = 0.36;
    ctx.fillRect(256 + fp.midW - 15, 120, 22, 130);
    ctx.globalAlpha = 1;
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    traceFacePath(ctx, fp);
    ctx.stroke();

    const eyeY = 168;
    const eyeSep = 24;
    for (const side of [-1, 1]) {
      const ex = 256 + side * eyeSep;
      ctx.fillStyle = "#f5efe6";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex - 13, eyeY);
      ctx.quadraticCurveTo(ex, eyeY - 9, ex + 13, eyeY);
      ctx.quadraticCurveTo(ex, eyeY + 8, ex - 13, eyeY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cils discrets
      ctx.beginPath();
      ctx.moveTo(ex + side * 12, eyeY - 1);
      ctx.lineTo(ex + side * 16, eyeY - 4);
      ctx.stroke();

      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#0a0908";
      ctx.beginPath();
      ctx.arc(ex, eyeY, 2.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ex - 1.6, eyeY - 1.6, 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = brows;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - side * 12, eyeY - 13);
      ctx.quadraticCurveTo(ex, eyeY - 16, ex + side * 12, eyeY - 12);
      ctx.stroke();
    }

    // Nez fin
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(257, 169);
    ctx.lineTo(253, 194);
    ctx.lineTo(260, 196);
    ctx.stroke();

    // Lèvres
    ctx.fillStyle = lipColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(243, 214);
    ctx.quadraticCurveTo(256, gentle ? 210 : 211, 269, 214);
    ctx.quadraticCurveTo(256, 222, 243, 214);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function drawClaireFull(ctx) {
    // Voile arrière de l'infirmière
    ctx.fillStyle = "#ebe5d5";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(202, 120);
    ctx.lineTo(148, 178);
    ctx.lineTo(132, 390);
    ctx.lineTo(380, 390);
    ctx.lineTo(364, 178);
    ctx.lineTo(310, 120);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bottines noires
    for (const side of [-1, 1]) {
      const lx = 256 + side * 26;
      ctx.fillStyle = "#1c1918";
      ctx.beginPath();
      ctx.roundRect(lx - 15, 792, 30, 72, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Robe bleu marine longue
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(176, 272);
    ctx.lineTo(336, 272);
    ctx.lineTo(348, 430);
    ctx.lineTo(372, 804);
    ctx.lineTo(140, 804);
    ctx.lineTo(164, 430);
    ctx.closePath();
    ctx.fillStyle = "#242c3d";
    ctx.fill();
    ctx.clip();
    drawHatching(ctx, 130, 260, 260, 560, 11, 0.1);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(176, 272);
    ctx.lineTo(336, 272);
    ctx.lineTo(348, 430);
    ctx.lineTo(372, 804);
    ctx.lineTo(140, 804);
    ctx.lineTo(164, 430);
    ctx.closePath();
    ctx.stroke();

    // Bras & Mains
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#242c3d";
      ctx.beginPath();
      ctx.moveTo(256 + side * 74, 276);
      ctx.lineTo(256 + side * 102, 294);
      ctx.lineTo(256 + side * 108, 494);
      ctx.lineTo(256 + side * 78, 494);
      ctx.lineTo(256 + side * 74, 380);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Manchette blanche
      ctx.fillStyle = "#ebe5d5";
      ctx.fillRect(256 + side * 93 - 15, 474, 30, 22);
      ctx.strokeRect(256 + side * 93 - 15, 474, 30, 22);
      // Main
      ctx.fillStyle = "#e3bfa1";
      ctx.beginPath();
      ctx.roundRect(256 + side * 93 - 12, 496, 24, 30, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Tablier blanc Croix-Rouge
    ctx.fillStyle = "#ede6d6";
    ctx.beginPath();
    ctx.moveTo(208, 282);
    ctx.lineTo(304, 282);
    ctx.lineTo(314, 434);
    ctx.lineTo(344, 782);
    ctx.lineTo(168, 782);
    ctx.lineTo(198, 434);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ceinture blanche du tablier + médaillon d'argent
    ctx.fillRect(194, 424, 124, 20);
    ctx.strokeRect(194, 424, 124, 20);
    ctx.strokeStyle = "#b5bec7";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(240, 266);
    ctx.lineTo(256, 306);
    ctx.lineTo(272, 266);
    ctx.stroke();
    ctx.fillStyle = "#cfd8e0";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 310, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cou
    ctx.fillStyle = "#e3bfa1";
    ctx.lineWidth = 4;
    ctx.fillRect(236, 230, 40, 44);
    ctx.strokeRect(236, 230, 40, 44);

    // Visage
    drawFemaleFace(ctx, { skin: "#e6c4a8", shadow: "#c79e81", eyeColor: "#5c3d28" });

    // Mèches brunes
    ctx.fillStyle = "#2b1c14";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(256 + side * 48, 120);
      ctx.lineTo(256 + side * 56, 174);
      ctx.lineTo(256 + side * 42, 164);
      ctx.lineTo(256 + side * 34, 120);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Coiffe blanche Croix-Rouge
    ctx.fillStyle = "#f2ece0";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(198, 124);
    ctx.lineTo(208, 76);
    ctx.lineTo(256, 68);
    ctx.lineTo(304, 76);
    ctx.lineTo(314, 124);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Croix rouge
    ctx.fillStyle = "#b52a24";
    ctx.lineWidth = 2.5;
    ctx.fillRect(250, 82, 12, 32);
    ctx.fillRect(240, 92, 32, 12);
    ctx.strokeRect(250, 82, 12, 32);
    ctx.strokeRect(240, 92, 32, 12);
  }

  function drawMargauxFull(ctx) {
    // Jambes + Bottes de conductrice
    for (const side of [-1, 1]) {
      const lx = 256 + side * 30;
      ctx.fillStyle = "#3a322c";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.fillRect(lx - 20, 560, 40, 130);
      ctx.strokeRect(lx - 20, 560, 40, 130);

      // Bottes hautes marron
      ctx.fillStyle = "#4d2f1e";
      ctx.beginPath();
      ctx.moveTo(lx - 20, 678);
      ctx.lineTo(lx + 20, 678);
      ctx.lineTo(lx + 22, 858);
      ctx.lineTo(lx - 22, 858);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Bras + Carnet de croquis sous le bras gauche
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#5c422c";
      ctx.beginPath();
      ctx.moveTo(256 + side * 74, 276);
      ctx.lineTo(256 + side * 106, 294);
      ctx.lineTo(256 + side * 112, 502);
      ctx.lineTo(256 + side * 80, 502);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e6c3a5";
      ctx.beginPath();
      ctx.roundRect(256 + side * 95 - 12, 500, 24, 30, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Manteau en cuir/toile de conductrice d'ambulance
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(166, 272);
    ctx.lineTo(346, 272);
    ctx.lineTo(356, 614);
    ctx.lineTo(156, 614);
    ctx.closePath();
    ctx.fillStyle = "#5c422c";
    ctx.fill();
    ctx.clip();
    drawHatching(ctx, 150, 260, 220, 360, 10, 0.1);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(166, 272);
    ctx.lineTo(346, 272);
    ctx.lineTo(356, 614);
    ctx.lineTo(156, 614);
    ctx.closePath();
    ctx.stroke();

    // Revers de manteau + ceinture
    ctx.fillStyle = "#47311f";
    ctx.beginPath();
    ctx.moveTo(208, 272);
    ctx.lineTo(238, 360);
    ctx.lineTo(186, 344);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(304, 272);
    ctx.lineTo(274, 360);
    ctx.lineTo(326, 344);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#332114";
    ctx.fillRect(160, 446, 192, 22);
    ctx.strokeRect(160, 446, 192, 22);

    // Écharpe rouge audacieuse
    ctx.fillStyle = "#a82b27";
    ctx.beginPath();
    ctx.roundRect(204, 242, 104, 42, 14);
    ctx.fill();
    ctx.stroke();

    // Cheveux roux carré
    ctx.fillStyle = "#7a2c16";
    ctx.beginPath();
    ctx.ellipse(256, 178, 72, 68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawFemaleFace(ctx, { skin: "#ebc6a8", shadow: "#c79e81", eyeColor: "#2d7a56", brows: "#592010", gentle: false });

    // Mèche rousse sur le front
    ctx.fillStyle = "#8a3319";
    ctx.beginPath();
    ctx.moveTo(204, 126);
    ctx.lineTo(306, 122);
    ctx.lineTo(314, 164);
    ctx.lineTo(294, 136);
    ctx.lineTo(212, 136);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Casquette de conductrice + lunettes relevées
    ctx.fillStyle = "#3c453f";
    ctx.beginPath();
    ctx.moveTo(192, 122);
    ctx.lineTo(204, 76);
    ctx.lineTo(256, 68);
    ctx.lineTo(308, 76);
    ctx.lineTo(320, 122);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    for (const gx of [232, 280]) {
      ctx.fillStyle = "#a3c6d9";
      ctx.strokeStyle = "#c99a49";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx, 98, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawLeonieFull(ctx) {
    // Bottines à talons
    for (const side of [-1, 1]) {
      const lx = 256 + side * 24;
      ctx.fillStyle = "#261c1d";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(lx - 14, 804, 28, 60, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Robe prune longue 1916
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(180, 274);
    ctx.lineTo(332, 274);
    ctx.lineTo(342, 428);
    ctx.lineTo(378, 822);
    ctx.lineTo(134, 822);
    ctx.lineTo(170, 428);
    ctx.closePath();
    ctx.fillStyle = "#523244";
    ctx.fill();
    ctx.clip();
    drawHatching(ctx, 130, 260, 260, 570, 11, 0.1);
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(180, 274);
    ctx.lineTo(332, 274);
    ctx.lineTo(342, 428);
    ctx.lineTo(378, 822);
    ctx.lineTo(134, 822);
    ctx.lineTo(170, 428);
    ctx.closePath();
    ctx.stroke();

    // Bras + Archet de violon
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#523244";
      ctx.beginPath();
      ctx.moveTo(256 + side * 72, 278);
      ctx.lineTo(256 + side * 100, 294);
      ctx.lineTo(256 + side * 104, 492);
      ctx.lineTo(256 + side * 76, 492);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#eed2bc";
      ctx.beginPath();
      ctx.roundRect(256 + side * 90 - 11, 492, 22, 28, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Archet de violon tenu à droite
    ctx.strokeStyle = "#7a4424";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(156, 514);
    ctx.lineTo(176, 232);
    ctx.stroke();
    ctx.fillStyle = "#7a4424";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(176, 230, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Châle / col sombre + col crème à broche dorée
    ctx.fillStyle = "#291d24";
    ctx.beginPath();
    ctx.ellipse(256, 276, 78, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f2ebd9";
    ctx.beginPath();
    ctx.moveTo(234, 240);
    ctx.lineTo(278, 240);
    ctx.lineTo(286, 284);
    ctx.lineTo(226, 284);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f0d484";
    ctx.beginPath();
    ctx.arc(256, 266, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chignon blond
    ctx.fillStyle = "#bfa065";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(256, 80, 34, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(256, 134, 62, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawFemaleFace(ctx, { skin: "#f0d2bc", shadow: "#d4b098", eyeColor: "#4b71a6", brows: "#6e5630" });

    // Frange blonde
    ctx.fillStyle = "#bfa065";
    ctx.beginPath();
    ctx.moveTo(202, 128);
    ctx.quadraticCurveTo(228, 152, 256, 134);
    ctx.quadraticCurveTo(284, 152, 310, 128);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ==========================================================================
  // CARTE DE PROFONDEUR CORPS ENTIER (512x900)
  // ==========================================================================
  function buildDepthFromSilhouette(colorCanvas) {
    const depthCanvas = document.createElement("canvas");
    depthCanvas.width = W;
    depthCanvas.height = H;
    const dctx = depthCanvas.getContext("2d");

    // 1. Fond noir profond
    dctx.fillStyle = "#080808";
    dctx.fillRect(0, 0, W, H);

    // 2. Crée un masque alpha du personnage pour n'extruder que la silhouette
    const mask = document.createElement("canvas");
    mask.width = W;
    mask.height = H;
    const mctx = mask.getContext("2d");
    mctx.drawImage(colorCanvas, 0, 0);
    mctx.globalCompositeOperation = "source-in";

    // Dégradé vertical de relief (tête & buste plus en avant que les jambes)
    const bodyGrad = mctx.createLinearGradient(0, 80, 0, 870);
    bodyGrad.addColorStop(0.0, "#d8d8d8");
    bodyGrad.addColorStop(0.24, "#ececec");
    bodyGrad.addColorStop(0.45, "#c6c6c6");
    bodyGrad.addColorStop(0.75, "#9c9c9c");
    bodyGrad.addColorStop(1.0, "#7e7e7e");
    mctx.fillStyle = bodyGrad;
    mctx.fillRect(0, 0, W, H);

    // Volume cylindrique central (visage, poitrine, genoux plus proches)
    const centerGlow = mctx.createRadialGradient(256, 210, 18, 256, 360, 220);
    centerGlow.addColorStop(0, "rgba(255,255,255,0.45)");
    centerGlow.addColorStop(0.6, "rgba(255,255,255,0.16)");
    centerGlow.addColorStop(1, "rgba(0,0,0,0)");
    mctx.globalCompositeOperation = "source-atop";
    mctx.fillStyle = centerGlow;
    mctx.fillRect(0, 0, W, H);

    // Floutage doux pour des normales 3D organiques
    dctx.save();
    dctx.filter = "blur(14px)";
    dctx.drawImage(mask, 0, 0);
    dctx.restore();

    return depthCanvas;
  }

  // ==========================================================================
  // RENDU JOUEUR (CORPS ENTIER + MINIATURE BUSTE POUR L'ÉCRAN TITRE)
  // ==========================================================================
  function render(rawConfig) {
    const cfg = sanitize(rawConfig);
    const uni = findOpt("uniform", cfg.uniform);
    const skin = findOpt("skin", cfg.skin);

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = W;
    colorCanvas.height = H;
    const ctx = colorCanvas.getContext("2d");
    ctx.clearRect(0, 0, W, H);

    drawSoldierBody(ctx, {
      coat: uni.coat,
      pants: uni.pants,
      collar: uni.collar,
      stripe: uni.stripe,
      muddy: Boolean(uni.muddy),
      scarfColor: cfg.accessory === "scarf" ? "#7a3028" : null,
      chevrons: cfg.uniform === "sergeant" ? 2 : 1,
      regNum: "151",
      skinBase: skin.base
    });
    drawFaceAndHead(ctx, cfg);

    const depthCanvas = buildDepthFromSilhouette(colorCanvas);
    return {
      config: cfg,
      colorCanvas,
      depthCanvas,
      accent: "#6ea4c9"
    };
  }

  function renderBustDataUrl(rawConfig) {
    const { colorCanvas } = render(rawConfig);
    const thumb = document.createElement("canvas");
    thumb.width = 256;
    thumb.height = 256;
    const tctx = thumb.getContext("2d");
    const bg = tctx.createRadialGradient(128, 110, 15, 128, 128, 165);
    bg.addColorStop(0, "#2f2720");
    bg.addColorStop(1, "#0d0b0a");
    tctx.fillStyle = bg;
    tctx.fillRect(0, 0, 256, 256);
    // Recadre sur la tête et les épaules
    tctx.drawImage(colorCanvas, 96, 44, 320, 320, 0, 0, 256, 256);
    return thumb.toDataURL("image/png");
  }

  // ==========================================================================
  // RENDU DES 7 PERSONNAGES DE L'HISTOIRE EN CORPS ENTIER TRANSPARENT
  // ==========================================================================
  const npcCache = new Map();

  function renderNpc(charId, accentHex = "#d49b4b") {
    if (npcCache.has(charId)) return npcCache.get(charId);

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = W;
    colorCanvas.height = H;
    const ctx = colorCanvas.getContext("2d");
    ctx.clearRect(0, 0, W, H);

    if (charId === "henri") {
      drawSoldierBody(ctx, {
        coat: "#4b5f73", pants: "#3b4c5c", collar: "#5a422e",
        stripe: "#c44536", muddy: true, chevrons: 2, regNum: "151", skinBase: "#cfa280"
      });
      drawFaceAndHead(ctx, {
        skinObj: { base: "#cfa280", shadow: "#ab7d5c" },
        eyeObj: { color: "#523522" },
        hairObj: { color: "#2b2019", hi: "#47372c" },
        faceShape: "square", expression: "determined", hairStyle: "short",
        facialHair: "handlebar", headgear: "adrian"
      });
    } else if (charId === "gaspard") {
      drawSoldierBody(ctx, {
        coat: "#4c6175", pants: "#3d4e5e", collar: "#4b5246",
        stripe: null, muddy: true, slim: true, chevrons: 0, regNum: "151", skinBase: "#d6b092"
      });
      drawFaceAndHead(ctx, {
        skinObj: { base: "#d6b092", shadow: "#b58e72" },
        eyeObj: { color: "#4e704c" },
        hairObj: { color: "#3b2c20", hi: "#5c4635" },
        faceShape: "oval", expression: "weary", hairStyle: "short",
        facialHair: "none", headgear: "adrian", cheekMud: "left"
      });
    } else if (charId === "claire") {
      drawClaireFull(ctx);
    } else if (charId === "margaux") {
      drawMargauxFull(ctx);
    } else if (charId === "leonie") {
      drawLeonieFull(ctx);
    } else if (charId === "lieutenant") {
      drawSoldierBody(ctx, {
        coat: "#43586e", pants: "#344659", collar: "#37495c",
        stripe: "#d4a64a", samBrowne: true, officerBoots: true,
        chevrons: 2, regNum: "151", skinBase: "#d4ae90"
      });
      drawFaceAndHead(ctx, {
        skinObj: { base: "#d4ae90", shadow: "#b0896b" },
        eyeObj: { color: "#5c7d99" },
        hairObj: { color: "#241d19", hi: "#3d332d" },
        faceShape: "angular", expression: "intense", hairStyle: "short",
        facialHair: "thin", headgear: "adrian", goldBadge: true,
        officerScar: true, cheekPatch: true
      });
    } else if (charId === "lukas") {
      drawSoldierBody(ctx, {
        coat: "#4d574e", pants: "#414a42", collar: "#404a42",
        collarRedTrim: true, shoulderBandage: true, officerBoots: true,
        bootColor: "#1b1a19", chevrons: 0, regNum: "", muddy: true, skinBase: "#d9c2b2"
      });
      drawFaceAndHead(ctx, {
        skinObj: { base: "#d9c2b2", shadow: "#b59d8d" },
        eyeObj: { color: "#587e9e" },
        hairObj: { color: "#69563c", hi: "#8c7454" },
        faceShape: "oval", expression: "weary", hairStyle: "short",
        facialHair: "none", headgear: "stahlhelm", cheekMud: "right"
      });
    }

    const depthCanvas = buildDepthFromSilhouette(colorCanvas);
    const result = { colorCanvas, depthCanvas, accent: accentHex };
    npcCache.set(charId, result);
    return result;
  }

  window.VerdunAvatar = {
    OPTIONS,
    DEFAULTS: { ...DEFAULTS },
    sanitize,
    randomize,
    render,
    renderBustDataUrl,
    renderNpc
  };
})();
