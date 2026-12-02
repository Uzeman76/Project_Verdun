import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = r"c:\Users\justi\Desktop\Projet\New Projet IA\src\Verdun1916\wwwroot\assets"
os.makedirs(OUT_DIR, exist_ok=True)


def lerp_color(c1, c2, t):
    t = max(0.0, min(1.0, t))
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(len(c1)))


def vertical_gradient(w, h, stops):
    img = Image.new("RGB", (w, h), (0, 0, 0))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        col = stops[-1][1]
        for i in range(len(stops) - 1):
            p0, c0 = stops[i]
            p1, c1 = stops[i + 1]
            if p0 <= t <= p1:
                local_t = (t - p0) / max(1e-5, (p1 - p0))
                col = lerp_color(c0, c1, local_t)
                break
        for x in range(w):
            px[x, y] = col
    return img


def add_radial_glow(base, cx, cy, radius, color, alpha=180):
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    steps = 36
    for i in range(steps, 0, -1):
        r = int(radius * (i / steps))
        a = int(alpha * ((1 - i / steps) ** 1.8))
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*color, a))
    return Image.alpha_composite(base.convert("RGBA"), overlay).convert("RGB")


def add_comic_grain_and_border(img, border_px=10):
    w, h = img.size
    rng = random.Random(1916)
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    for i in range(-h, w + h, 14):
        d.line([(i, 0), (i - h // 3, h // 3)], fill=(0, 0, 0, 26), width=1)
        d.line([(i, h), (i + h // 4, h - h // 4)], fill=(0, 0, 0, 32), width=1)

    for _ in range((w * h) // 900):
        x = rng.randint(0, w - 1)
        y = rng.randint(0, h - 1)
        a = rng.randint(12, 38)
        d.point((x, y), fill=(10, 8, 6, a))

    for b in range(45):
        alpha = int(155 * ((1 - b / 45) ** 2.2))
        d.rectangle((b, b, w - 1 - b, h - 1 - b), outline=(5, 4, 4, alpha))

    if border_px > 0:
        d.rectangle((0, 0, w - 1, h - 1), outline=(6, 5, 5, 255), width=border_px)

    return Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")


def draw_barbed_wire(d, x1, y1, x2, y2, sag=25, barbs=9, width=4, seed=42):
    rng = random.Random(seed)
    pts = []
    steps = 32
    for i in range(steps + 1):
        t = i / steps
        x = x1 + (x2 - x1) * t
        y = y1 + (y2 - y1) * t + math.sin(t * math.pi) * sag + math.sin(t * 14) * 2.5
        pts.append((x, y))
    d.line(pts, fill=(10, 9, 9, 255), width=width)
    for b in range(1, barbs + 1):
        idx = int((b / (barbs + 1)) * steps)
        bx, by = pts[idx]
        ang = rng.uniform(0.4, 1.2)
        L = width * 3.4
        d.line([(bx - L * math.cos(ang), by - L * math.sin(ang)),
                (bx + L * math.cos(ang), by + L * math.sin(ang))], fill=(8, 8, 8, 255), width=max(2, width - 1))
        d.line([(bx - L * math.sin(ang), by + L * math.cos(ang)),
                (bx + L * math.sin(ang), by - L * math.cos(ang))], fill=(8, 8, 8, 255), width=max(2, width - 1))


def draw_shattered_tree(d, x, base_y, height, trunk_w, seed=1):
    rng = random.Random(seed)
    top_y = base_y - height
    lean = rng.randint(-18, 18)
    poly = [
        (x - trunk_w, base_y),
        (x - trunk_w * 0.55 + lean, top_y + 18),
        (x - trunk_w * 0.25 + lean, top_y),
        (x + lean, top_y + 22),
        (x + trunk_w * 0.35 + lean, top_y - 8),
        (x + trunk_w * 0.6 + lean, top_y + 16),
        (x + trunk_w, base_y),
    ]
    d.polygon(poly, fill=(14, 12, 11, 255), outline=(4, 4, 4, 255))
    for side in (-1, 1):
        by = base_y - int(height * rng.uniform(0.45, 0.78))
        bx = x + int(lean * 0.5)
        d.line([(bx, by), (bx + side * rng.randint(24, 55), by - rng.randint(10, 32))],
               fill=(12, 10, 10, 255), width=max(3, trunk_w // 3))


# ============================================================================
# DÉCORS PANORAMIQUES (6 DÉCORS DONT UN DÉCOR ROMANTIQUE NOCTURNE SUR LA MEUSE)
# ============================================================================

def make_bg_menu():
    W, H = 1600, 900
    img = vertical_gradient(W, H, [
        (0.0, (18, 21, 28)),
        (0.38, (48, 38, 36)),
        (0.58, (118, 56, 36)),
        (0.68, (182, 92, 42)),
        (0.75, (32, 26, 22)),
        (1.0, (12, 10, 9)),
    ])
    img = add_radial_glow(img, int(W * 0.62), int(H * 0.60), 460, (235, 125, 52), 145)
    d = ImageDraw.Draw(img, "RGBA")

    fort_pts = [
        (0, 600), (260, 585), (520, 565),
        (690, 528), (820, 505), (980, 502), (1120, 522), (1240, 558),
        (1450, 575), (1600, 590), (1600, 900), (0, 900)
    ]
    d.polygon(fort_pts, fill=(22, 19, 18, 255))
    d.pieslice((855, 482, 955, 535), 180, 360, fill=(18, 16, 15, 255), outline=(5, 5, 5, 255), width=4)
    d.polygon([(745, 518), (755, 476), (772, 482), (782, 472), (792, 514)], fill=(16, 14, 14, 255))

    smoke = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(smoke)
    for sx, sy, sr in [(420, 480, 150), (560, 450, 180), (1050, 460, 170), (1220, 430, 210)]:
        sd.ellipse((sx - sr, sy - sr // 2, sx + sr, sy + sr // 2), fill=(26, 22, 22, 105))
    smoke = smoke.filter(ImageFilter.GaussianBlur(28))
    img = Image.alpha_composite(img.convert("RGBA"), smoke).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")

    d.polygon([(0, 650), (350, 620), (760, 655), (1180, 625), (1600, 660), (1600, 900), (0, 900)],
              fill=(16, 14, 12, 255), outline=(5, 5, 5, 255))
    for tx, ty, th, tw, s in [(190, 640, 230, 16, 1), (310, 632, 165, 12, 2), (1310, 645, 250, 18, 3), (1445, 658, 175, 13, 4)]:
        draw_shattered_tree(d, tx, ty, th, tw, s)

    d.ellipse((430, 710, 1090, 855), fill=(95, 52, 32, 235), outline=(6, 5, 5, 255), width=6)
    d.ellipse((510, 730, 1010, 830), fill=(178, 96, 46, 170))
    for ry in (748, 772, 798, 820):
        d.line([(540, ry), (970, ry)], fill=(18, 14, 12, 190), width=3)

    for px, py1, py2, tilt in [(250, 890, 665, -18), (620, 900, 700, 14), (1160, 900, 650, -12)]:
        d.line([(px, py1), (px + tilt, py2)], fill=(8, 7, 7, 255), width=11)
    draw_barbed_wire(d, 0, 705, 260, 685, sag=24, barbs=6, width=4, seed=10)
    draw_barbed_wire(d, 255, 685, 632, 718, sag=34, barbs=9, width=4, seed=11)
    draw_barbed_wire(d, 632, 718, 1152, 672, sag=38, barbs=11, width=4, seed=12)
    draw_barbed_wire(d, 1152, 672, 1600, 715, sag=26, barbs=8, width=4, seed=13)
    draw_barbed_wire(d, 180, 745, 1220, 735, sag=45, barbs=14, width=3, seed=14)

    img = add_comic_grain_and_border(img, 8)
    img.resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT_DIR, "bg_menu.png"))


def make_bg_trenches():
    W, H = 1600, 900
    img = vertical_gradient(W, H, [
        (0.0, (54, 64, 74)),
        (0.32, (98, 108, 116)),
        (0.48, (132, 136, 138)),
        (0.52, (36, 33, 30)),
        (1.0, (16, 14, 12)),
    ])
    d = ImageDraw.Draw(img, "RGBA")

    for tx, th, s in [(380, 190, 21), (520, 240, 22), (980, 210, 23), (1140, 175, 24), (1290, 230, 25)]:
        draw_shattered_tree(d, tx, 415, th, 12, s)

    d.polygon([(0, 330), (690, 425), (690, 900), (0, 900)], fill=(34, 30, 26, 255), outline=(6, 6, 6, 255))
    d.polygon([(1600, 310), (890, 425), (890, 900), (1600, 900)], fill=(30, 26, 23, 255), outline=(6, 6, 6, 255))

    for side in (-1, 1):
        for i in range(8):
            t = i / 8
            if side == -1:
                sx = int(60 + t * 590)
                sy = int(335 + t * 88)
                sw, sh = int(110 * (1 - t * 0.55)), int(38 * (1 - t * 0.5))
            else:
                sx = int(1520 - t * 600)
                sy = int(318 + t * 104)
                sw, sh = int(115 * (1 - t * 0.55)), int(40 * (1 - t * 0.5))
            d.rounded_rectangle((sx - sw // 2, sy, sx + sw // 2, sy + sh), radius=10,
                                fill=(128, 124, 114, 255), outline=(8, 8, 8, 255), width=4)
            d.chord((sx - sw // 2, sy - 6, sx + sw // 2, sy + sh // 2), 180, 360,
                    fill=(206, 212, 216, 235), outline=(10, 10, 10, 255), width=3)

    d.polygon([(690, 430), (890, 430), (1180, 900), (390, 900)], fill=(22, 19, 16, 255), outline=(5, 5, 5, 255))
    for i in range(14):
        t = (i / 13) ** 1.45
        y = int(455 + t * 435)
        half_w = int(75 + t * 285)
        cx = 785
        plank_h = max(4, int(5 + t * 14))
        d.rectangle((cx - half_w, y, cx + half_w, y + plank_h),
                    fill=(68, 52, 36, 255), outline=(8, 7, 6, 255), width=3)

    d.polygon([(90, 895), (130, 390), (205, 405), (175, 895)], fill=(54, 39, 27, 255), outline=(5, 5, 5, 255), width=5)
    d.polygon([(340, 820), (365, 425), (415, 435), (395, 820)], fill=(48, 35, 24, 255), outline=(5, 5, 5, 255), width=5)
    d.polygon([(115, 385), (430, 430), (425, 475), (110, 438)], fill=(62, 45, 31, 255), outline=(5, 5, 5, 255), width=5)
    d.polygon([(175, 880), (198, 448), (355, 468), (342, 820)], fill=(10, 9, 8, 245))

    img = add_radial_glow(img, 1080, 680, 310, (240, 130, 45), 150)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle((1030, 665, 1135, 785), fill=(26, 24, 24, 255), outline=(5, 5, 5, 255), width=5)
    for gy in (690, 718, 746):
        d.rectangle((1042, gy, 1123, gy + 12), fill=(235, 115, 38, 255), outline=(10, 8, 8, 255), width=2)
    d.polygon([(1045, 665), (1065, 620), (1085, 650), (1105, 612), (1125, 665)],
              fill=(248, 168, 62, 240), outline=(12, 8, 6, 255), width=3)

    d.line([(1255, 860), (1195, 490)], fill=(58, 40, 26, 255), width=12)
    d.line([(1255, 860), (1195, 490)], fill=(8, 8, 8, 255), width=3)
    d.line([(1195, 490), (1172, 355)], fill=(155, 165, 175, 255), width=4)

    img = add_comic_grain_and_border(img, 8)
    img.resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT_DIR, "bg_trenches.png"))


def make_bg_crater():
    W, H = 1600, 900
    img = vertical_gradient(W, H, [
        (0.0, (10, 16, 22)),
        (0.35, (24, 38, 44)),
        (0.55, (42, 58, 58)),
        (0.65, (14, 16, 16)),
        (1.0, (8, 9, 9)),
    ])
    fx, fy = 980, 185
    img = add_radial_glow(img, fx, fy, 520, (195, 232, 215), 175)
    img = add_radial_glow(img, fx, fy, 120, (248, 255, 248), 240)
    d = ImageDraw.Draw(img, "RGBA")

    d.chord((fx - 34, fy - 95, fx + 34, fy - 55), 180, 360, fill=(180, 200, 195, 210), outline=(12, 16, 16, 255), width=2)
    d.line([(fx - 30, fy - 75), (fx, fy - 12)], fill=(190, 210, 205, 160), width=2)
    d.line([(fx + 30, fy - 75), (fx, fy - 12)], fill=(190, 210, 205, 160), width=2)
    d.ellipse((fx - 18, fy - 18, fx + 18, fy + 18), fill=(255, 255, 250, 255))

    rim = [
        (0, 240), (180, 295), (340, 390), (540, 455), (790, 480),
        (1060, 462), (1290, 395), (1460, 290), (1600, 250),
        (1600, 900), (0, 900)
    ]
    d.polygon(rim, fill=(16, 18, 17, 255), outline=(4, 5, 5, 255), width=6)

    for seg in [
        [(140, 360), (380, 520), (520, 650)],
        [(1420, 360), (1180, 535), (1040, 660)],
        [(620, 520), (800, 540), (980, 515)]
    ]:
        d.line(seg, fill=(68, 86, 82, 160), width=7)
        d.line([(x, y + 6) for x, y in seg], fill=(8, 9, 9, 230), width=4)

    draw_barbed_wire(d, 160, 285, 560, 445, sag=-15, barbs=8, width=4, seed=31)
    draw_barbed_wire(d, 1050, 455, 1480, 280, sag=-18, barbs=8, width=4, seed=32)
    wx, wy, wr = 310, 330, 65
    d.arc((wx - wr, wy - wr, wx + wr, wy + wr), 170, 355, fill=(10, 12, 12, 255), width=9)
    for ang in range(185, 350, 32):
        rad = math.radians(ang)
        d.line([(wx, wy), (wx + wr * math.cos(rad), wy + wr * math.sin(rad))], fill=(10, 12, 12, 255), width=5)

    d.ellipse((390, 675, 1210, 865), fill=(22, 34, 36, 255), outline=(5, 6, 6, 255), width=6)
    img = add_radial_glow(img, 900, 765, 220, (175, 218, 202), 115)
    d = ImageDraw.Draw(img, "RGBA")
    for ry in range(705, 845, 22):
        d.line([(490, ry), (1110, ry)], fill=(12, 18, 18, 175), width=3)

    img = add_comic_grain_and_border(img, 8)
    img.resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT_DIR, "bg_crater.png"))


def make_bg_infirmary():
    W, H = 1600, 900
    img = vertical_gradient(W, H, [
        (0.0, (16, 14, 13)),
        (0.5, (34, 28, 22)),
        (1.0, (18, 15, 13)),
    ])
    d = ImageDraw.Draw(img, "RGBA")

    for i in range(4):
        inset_x = i * 165
        inset_y = i * 85
        shade = 26 + i * 7
        d.rectangle((inset_x, inset_y, W - inset_x, H - inset_y // 2),
                    outline=(6, 5, 5, 255), width=7)
        arch_box = (inset_x, inset_y, W - inset_x, inset_y + (H - inset_y) * 0.95)
        d.arc(arch_box, 180, 360, fill=(shade + 22, shade + 14, shade + 6, 255), width=26 - i * 4)
        d.arc(arch_box, 180, 360, fill=(6, 5, 5, 255), width=5)

    d.polygon([(0, 900), (495, 635), (1105, 635), (1600, 900)],
              fill=(32, 26, 21, 255), outline=(6, 5, 5, 255), width=5)
    for row in range(1, 7):
        t = (row / 6) ** 1.4
        y = int(635 + t * 265)
        d.line([(int(495 * (1 - t)), y), (int(1105 + 495 * t), y)], fill=(12, 10, 9, 210), width=3)

    for lx, ly, gr in [(800, 235, 420), (800, 355, 260)]:
        img = add_radial_glow(img, lx, ly + 40, gr, (245, 178, 78), 145)
    d = ImageDraw.Draw(img, "RGBA")
    for lx, top_y, ly in [(800, 40, 235), (800, 195, 355)]:
        d.line([(lx, top_y), (lx, ly)], fill=(10, 9, 8, 255), width=5)
        d.polygon([(lx - 22, ly), (lx + 22, ly), (lx + 16, ly + 42), (lx - 16, ly + 42)],
                  fill=(252, 215, 128, 255), outline=(8, 7, 6, 255), width=4)

    for side in (-1, 1):
        for c in range(3):
            t = c / 2.5
            bx = 210 + int(t * 240) if side == -1 else 1390 - int(t * 240)
            by = 785 - int(t * 115)
            cw = int(210 * (1 - t * 0.38))
            ch = int(75 * (1 - t * 0.38))
            d.rectangle((bx - cw // 2, by - ch // 2, bx + cw // 2, by + ch // 4),
                        fill=(198, 186, 166, 255), outline=(8, 7, 6, 255), width=4)
            d.line([(bx - cw // 2, by - ch), (bx - cw // 2, by + ch // 2)], fill=(14, 13, 13, 255), width=6)
            d.line([(bx + cw // 2, by - ch * 0.7), (bx + cw // 2, by + ch // 2)], fill=(14, 13, 13, 255), width=6)

    d.polygon([(1150, 470), (1295, 450), (1295, 765), (1150, 745)],
              fill=(212, 198, 176, 245), outline=(8, 7, 6, 255), width=5)
    cx, cy = 1222, 565
    d.rectangle((cx - 8, ry := cy - 26, cx + 8, cy + 26), fill=(156, 38, 34, 230))
    d.rectangle((cx - 26, cy - 8, cx + 26, cy + 8), fill=(156, 38, 34, 230))

    img = add_comic_grain_and_border(img, 8)
    img.resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT_DIR, "bg_infirmary.png"))


def make_bg_romance():
    """Intimate nocturnal bridge & stone cloister by the Meuse river in Verdun, lit by moon & warm lantern."""
    W, H = 1600, 900
    img = vertical_gradient(W, H, [
        (0.0, (14, 18, 32)),
        (0.42, (28, 34, 54)),
        (0.62, (46, 38, 48)),
        (0.70, (18, 20, 28)),
        (1.0, (10, 11, 16)),
    ])
    # Pale silver crescent moon & warm golden lantern on stone parapet
    img = add_radial_glow(img, 1160, 210, 340, (195, 212, 238), 130)
    img = add_radial_glow(img, 420, 520, 380, (248, 174, 92), 165)
    d = ImageDraw.Draw(img, "RGBA")

    # Moon disc
    d.ellipse((1125, 175, 1195, 245), fill=(235, 240, 248, 245))
    d.ellipse((1142, 168, 1208, 235), fill=(24, 30, 48, 235))

    # Distant silhouette of Verdun cathedral twin towers on the hill
    d.polygon([(820, 560), (920, 465), (955, 465), (955, 395), (995, 395), (995, 455),
               (1045, 455), (1045, 395), (1085, 395), (1085, 470), (1220, 560)],
              fill=(16, 18, 26, 255), outline=(6, 6, 8, 255), width=4)

    # Calm Meuse river reflections
    d.rectangle((0, 560, W, 900), fill=(16, 20, 30, 255))
    for i in range(12):
        ry = 585 + i * 24
        rw = 45 + i * 8
        d.line([(1160 - rw, ry), (1160 + rw, ry)], fill=(188, 205, 232, 120), width=4)
        d.line([(420 - rw, ry + 8), (420 + rw, ry + 8)], fill=(238, 165, 84, 115), width=4)

    # Foreground Gothic stone arch & river balustrade + warm brass lantern
    d.polygon([(0, 0), (260, 0), (180, 900), (0, 900)], fill=(18, 16, 18, 255), outline=(5, 5, 5, 255), width=6)
    d.chord((-120, -40, 920, 540), 255, 355, fill=(18, 16, 18, 255), outline=(5, 5, 5, 255), width=7)
    # Stone parapet wall along bottom-left to right
    d.rectangle((150, 680, 1600, 900), fill=(26, 23, 24, 255), outline=(5, 5, 5, 255), width=6)
    for bx in range(230, 1560, 110):
        d.rectangle((bx, 715, bx + 55, 845), fill=(18, 16, 18, 255), outline=(6, 5, 5, 255), width=4)

    # Warm oil lantern sitting on stone pillar
    d.rectangle((385, 620, 455, 682), fill=(32, 28, 28, 255), outline=(5, 5, 5, 255), width=5)
    d.polygon([(395, 545), (445, 545), (438, 620), (402, 620)],
              fill=(255, 214, 134, 255), outline=(8, 7, 6, 255), width=5)
    d.polygon([(382, 545), (420, 515), (458, 545)], fill=(24, 20, 20, 255), outline=(5, 5, 5, 255), width=4)

    img = add_comic_grain_and_border(img, 8)
    img.resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT_DIR, "bg_romance.png"))


def make_bg_assault():
    W, H = 1600, 900
    img = vertical_gradient(W, H, [
        (0.0, (24, 18, 18)),
        (0.35, (78, 34, 24)),
        (0.58, (196, 82, 32)),
        (0.70, (238, 142, 52)),
        (0.76, (28, 20, 17)),
        (1.0, (12, 9, 8)),
    ])
    img = add_radial_glow(img, 510, 520, 480, (255, 145, 45), 210)
    d = ImageDraw.Draw(img, "RGBA")

    burst_pts = [
        (430, 620), (350, 420), (290, 210), (395, 290), (465, 110),
        (535, 255), (610, 145), (645, 340), (715, 265), (650, 465), (585, 620)
    ]
    d.polygon(burst_pts, fill=(18, 14, 13, 245), outline=(6, 5, 5, 255), width=4)
    d.polygon([(450, 620), (420, 480), (485, 520), (515, 430), (555, 515), (595, 470), (575, 620)],
              fill=(252, 178, 68, 245))

    bunker = [(830, 635), (875, 485), (1380, 470), (1465, 645)]
    d.polygon(bunker, fill=(46, 43, 40, 255), outline=(6, 5, 5, 255), width=6)
    d.polygon([(955, 548), (1245, 540), (1235, 572), (965, 578)], fill=(8, 7, 7, 255), outline=(0, 0, 0, 255), width=3)
    img = add_radial_glow(img, 1090, 560, 95, (255, 195, 85), 210)
    d = ImageDraw.Draw(img, "RGBA")

    ruin = [(40, 740), (65, 455), (145, 430), (185, 515), (245, 490), (285, 595), (340, 740)]
    d.polygon(ruin, fill=(28, 23, 20, 255), outline=(5, 5, 5, 255), width=6)
    d.chord((105, 515, 175, 635), 180, 360, fill=(155, 78, 36, 210), outline=(5, 5, 5, 255), width=4)

    d.polygon([(0, 635), (560, 610), (1080, 625), (1600, 605), (1600, 900), (0, 900)],
              fill=(16, 13, 11, 255), outline=(5, 5, 5, 255), width=5)
    draw_barbed_wire(d, 0, 720, 520, 680, sag=20, barbs=8, width=4, seed=51)
    draw_barbed_wire(d, 780, 690, 1600, 735, sag=28, barbs=10, width=4, seed=52)

    img = add_comic_grain_and_border(img, 8)
    img.resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT_DIR, "bg_assault.png"))


# ============================================================================
# PORTRAITS EXPRESSIFS + CARTES DE PROFONDEUR 3D (DEPTH MAPS POUR WEBGL)
# ============================================================================

def draw_portrait_base(bg_top, bg_bot, glow_col):
    S = 720
    img = vertical_gradient(S, S, [(0.0, bg_top), (0.65, bg_bot), (1.0, (8, 7, 7))])
    img = add_radial_glow(img, S // 2, int(S * 0.42), 330, glow_col, 130)
    smoke = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(smoke)
    for sx, sy, sr in [(160, 210, 160), (560, 240, 175), (140, 520, 190), (580, 510, 190)]:
        sd.ellipse((sx - sr, sy - sr // 2, sx + sr, sy + sr // 2), fill=(12, 11, 11, 115))
    for i in range(-S, S * 2, 18):
        sd.line([(i, 0), (i - S // 2, S)], fill=(0, 0, 0, 42), width=2)
    smoke = smoke.filter(ImageFilter.GaussianBlur(3))
    img = Image.alpha_composite(img.convert("RGBA"), smoke).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")

    # Matching grayscale 3D depth canvas (0 = background far, 255 = nose/brim closest!)
    depth = Image.new("L", (S, S), 12)
    dd = ImageDraw.Draw(depth)
    return img, d, depth, dd, S


def save_portrait_and_depth(img, depth, name):
    img_final = add_comic_grain_and_border(img, 10).resize((512, 512), Image.LANCZOS)
    img_final.save(os.path.join(OUT_DIR, f"char_{name}.png"))

    # Smooth spherical relief gradient on depth map so WebGL 3D rotation & lighting are silky-smooth!
    depth_smooth = depth.filter(ImageFilter.GaussianBlur(16)).resize((512, 512), Image.LANCZOS)
    depth_smooth.save(os.path.join(OUT_DIR, f"char_{name}_depth.png"))


def stamp_standard_bust_depth(dd, S, has_veil=False, brim_y=240):
    cx = S // 2
    if has_veil:
        dd.polygon([(95, S), (150, 290), (cx, 130), (S - 150, 290), (S - 95, S)], fill=95)
    # Torso & shoulders
    dd.polygon([(80, S), (150, 510), (cx, 480), (S - 150, 510), (S - 80, S)], fill=135)
    dd.rounded_rectangle((cx - 105, 460, cx + 105, 555), radius=26, fill=160)
    # Head volume (3D rounded layers)
    dd.ellipse((cx - 135, 140, cx + 135, 485), fill=175)
    dd.ellipse((cx - 105, 195, cx + 105, 475), fill=205)
    dd.ellipse((cx - 75, 245, cx + 75, 455), fill=228)
    # Nose bridge & chin & brow ridge forward protrusion
    dd.polygon([(cx - 18, 310), (cx + 18, 310), (cx + 24, 395), (cx - 24, 395)], fill=252)
    dd.ellipse((cx - 42, 415, cx + 42, 472), fill=236)
    # Hat/helmet brim forward lip
    if brim_y > 0:
        dd.ellipse((cx - 175, brim_y - 24, cx + 175, brim_y + 26), fill=246)


def draw_eyes(d, cx, y, spacing, eye_col, brow_tilt=0, weary=False, scar_left=False, feminine=False):
    for side in (-1, 1):
        ex = cx + side * spacing
        d.polygon([
            (ex - 26, y + 2),
            (ex - 10, y - 12),
            (ex + 12, y - 11),
            (ex + 26, y + 3),
            (ex + 10, y + 11),
            (ex - 12, y + 10),
        ], fill=(236, 228, 216, 255), outline=(8, 7, 7, 255), width=4)
        d.ellipse((ex - 11, y - 10, ex + 11, y + 11), fill=eye_col, outline=(8, 7, 7, 255), width=2)
        d.ellipse((ex - 5, y - 5, ex + 5, y + 5), fill=(8, 8, 8, 255))
        d.ellipse((ex - 7, y - 7, ex - 2, y - 2), fill=(255, 255, 255, 240))
        d.line([(ex - 28, y + 2), (ex - 10, y - 12), (ex + 13, y - 11), (ex + 28, y + 3)],
               fill=(6, 5, 5, 255), width=6)
        if feminine:
            # Winged comic eyelashes
            d.line([(ex + side * 24, y + 1), (ex + side * 33, y - 6)], fill=(6, 5, 5, 255), width=4)
            by_inner = y - 24 - brow_tilt
            by_outer = y - 21 + brow_tilt // 2
            d.line([(ex - side * 25, by_outer), (ex, y - 27), (ex + side * 23, by_inner)],
                   fill=(32, 20, 16, 255), width=5)
        else:
            by_inner = y - 24 - brow_tilt
            by_outer = y - 22 - brow_tilt
            d.line([(ex - side * 26, by_outer), (ex + side * 24, by_inner)],
                   fill=(24, 18, 14, 255), width=8)
        if weary:
            d.arc((ex - 22, y + 4, ex + 22, y + 24), 20, 160, fill=(45, 32, 28, 175), width=3)

    if scar_left:
        lx = cx - spacing - 6
        d.line([(lx - 8, y - 42), (lx + 14, y + 68)], fill=(198, 152, 138, 235), width=5)
        d.line([(lx - 10, y - 42), (lx + 12, y + 68)], fill=(65, 35, 30, 180), width=2)


def draw_adrian_helmet(d, cx, top_y, scale=1.0, col=(68, 86, 104), officer_gold=False, tilt=0):
    w = int(165 * scale)
    d.chord((cx - int(52 * scale) + tilt, top_y - int(22 * scale),
             cx + int(52 * scale) + tilt, top_y + int(36 * scale)),
            180, 360, fill=lerp_color(col, (20, 24, 30), 0.2), outline=(6, 6, 6, 255), width=6)
    d.chord((cx - w + tilt, top_y, cx + w + tilt, top_y + int(225 * scale)),
            180, 360, fill=col, outline=(6, 6, 6, 255), width=7)
    d.arc((cx - int(w * 0.82) + tilt, top_y + 14, cx + int(w * 0.82) + tilt, top_y + int(195 * scale)),
          200, 260, fill=lerp_color(col, (220, 230, 240), 0.35), width=10)
    bx = cx + tilt // 2
    by = top_y + int(68 * scale)
    badge_col = (212, 165, 78, 255) if officer_gold else (95, 112, 128, 255)
    d.ellipse((bx - 18, by - 18, bx + 18, by + 18), fill=badge_col, outline=(6, 6, 6, 255), width=4)
    d.polygon([
        (cx - int(w * 1.18), top_y + int(112 * scale)),
        (cx, top_y + int(96 * scale)),
        (cx + int(w * 1.18), top_y + int(112 * scale)),
        (cx + int(w * 1.05), top_y + int(134 * scale)),
        (cx, top_y + int(122 * scale)),
        (cx - int(w * 1.05), top_y + int(134 * scale)),
    ], fill=lerp_color(col, (12, 14, 18), 0.35), outline=(6, 6, 6, 255), width=6)


def make_char_henri():
    img, d, depth, dd, S = draw_portrait_base((28, 24, 22), (12, 10, 9), (218, 142, 68))
    cx = S // 2
    stamp_standard_bust_depth(dd, S, brim_y=245)

    d.polygon([(70, S), (145, 515), (cx, 480), (S - 145, 515), (S - 70, S)],
              fill=(58, 76, 94, 255), outline=(6, 6, 6, 255), width=7)
    d.line([(180, 610), (225, 585)], fill=(185, 72, 52, 255), width=7)
    d.line([(185, 628), (230, 603)], fill=(185, 72, 52, 255), width=7)
    d.rounded_rectangle((cx - 115, 455, cx + 115, 545), radius=28,
                        fill=(86, 62, 42, 255), outline=(6, 6, 6, 255), width=6)

    face_pts = [
        (cx - 112, 250), (cx + 112, 250), (cx + 106, 395),
        (cx + 76, 468), (cx, 488), (cx - 76, 468), (cx - 106, 395)
    ]
    d.polygon(face_pts, fill=(198, 154, 124, 255), outline=(6, 6, 6, 255), width=6)
    d.polygon([(cx - 104, 385), (cx - 65, 462), (cx, 484), (cx + 72, 462), (cx + 30, 435), (cx - 55, 425)],
              fill=(138, 98, 76, 175))
    d.chord((cx - 132, 295, cx - 95, 375), 90, 270, fill=(182, 138, 110, 255), outline=(6, 6, 6, 255), width=5)
    d.chord((cx + 95, 295, cx + 132, 375), 270, 90, fill=(182, 138, 110, 255), outline=(6, 6, 6, 255), width=5)

    draw_eyes(d, cx, 322, 48, (92, 68, 46, 255), brow_tilt=3, weary=True)
    d.line([(cx - 4, 318), (cx - 14, 378), (cx + 12, 382)], fill=(8, 7, 7, 255), width=5)
    moustache = [
        (cx - 68, 422), (cx - 48, 392), (cx, 386),
        (cx + 48, 392), (cx + 68, 422), (cx + 42, 432),
        (cx, 412), (cx - 42, 432)
    ]
    d.polygon(moustache, fill=(52, 40, 32, 255), outline=(6, 6, 6, 255), width=5)
    d.line([(cx - 108, 330), (cx - 72, 465), (cx + 72, 465), (cx + 108, 330)],
           fill=(38, 28, 22, 255), width=7)

    draw_adrian_helmet(d, cx, 128, scale=1.02, col=(66, 84, 102))
    save_portrait_and_depth(img, depth, "henri")


def make_char_gaspard():
    img, d, depth, dd, S = draw_portrait_base((20, 28, 36), (10, 12, 15), (122, 167, 199))
    cx = S // 2
    stamp_standard_bust_depth(dd, S, brim_y=252)

    d.polygon([(115, S), (185, 525), (cx, 490), (S - 185, 525), (S - 115, S)],
              fill=(62, 82, 102, 255), outline=(6, 6, 6, 255), width=7)
    d.rounded_rectangle((cx - 95, 462, cx + 95, 542), radius=24,
                        fill=(68, 76, 64, 255), outline=(6, 6, 6, 255), width=6)

    face_pts = [
        (cx - 94, 260), (cx + 94, 260), (cx + 86, 395),
        (cx + 48, 462), (cx, 478), (cx - 48, 462), (cx - 86, 395)
    ]
    d.polygon(face_pts, fill=(214, 176, 148, 255), outline=(6, 6, 6, 255), width=6)
    d.ellipse((cx + 22, 365, cx + 68, 402), fill=(92, 74, 58, 135))

    draw_eyes(d, cx, 330, 44, (86, 108, 78, 255), brow_tilt=7, weary=True)
    d.line([(cx + 2, 326), (cx - 8, 380), (cx + 8, 384)], fill=(8, 7, 7, 255), width=4)
    d.line([(cx - 24, 422), (cx, 416), (cx + 24, 423)], fill=(22, 14, 14, 255), width=5)
    d.line([(cx - 12, 442), (cx + 12, 442)], fill=(95, 68, 56, 200), width=3)

    draw_adrian_helmet(d, cx, 132, scale=1.06, col=(72, 92, 112), tilt=10)
    save_portrait_and_depth(img, depth, "gaspard")


def make_char_claire():
    img, d, depth, dd, S = draw_portrait_base((34, 24, 22), (14, 10, 10), (238, 186, 132))
    cx = S // 2
    stamp_standard_bust_depth(dd, S, has_veil=True, brim_y=215)

    d.polygon([(95, S), (155, 310), (cx, 135), (S - 155, 310), (S - 95, S)],
              fill=(218, 210, 196, 255), outline=(6, 6, 6, 255), width=7)
    d.polygon([(105, S), (175, 520), (cx, 495), (S - 175, 520), (S - 105, S)],
              fill=(32, 38, 52, 255), outline=(6, 6, 6, 255), width=7)
    d.polygon([(225, S), (250, 530), (S - 250, 530), (S - 225, S)],
              fill=(226, 218, 205, 255), outline=(6, 6, 6, 255), width=5)

    d.rectangle((cx - 36, 435, cx + 36, 515), fill=(216, 178, 156, 255), outline=(6, 6, 6, 255), width=5)

    face_pts = [
        (cx - 86, 248), (cx + 86, 248), (cx + 80, 378),
        (cx + 44, 445), (cx, 464), (cx - 44, 445), (cx - 80, 378)
    ]
    d.polygon(face_pts, fill=(228, 192, 168, 255), outline=(6, 6, 6, 255), width=6)
    d.polygon([(cx - 78, 370), (cx - 42, 442), (cx, 460), (cx - 22, 415)], fill=(188, 144, 122, 135))

    d.polygon([(cx - 94, 245), (cx - 52, 238), (cx - 78, 335), (cx - 98, 365)],
              fill=(36, 24, 20, 255), outline=(6, 6, 6, 255), width=4)
    d.polygon([(cx + 94, 245), (cx + 52, 238), (cx + 78, 335), (cx + 98, 365)],
              fill=(36, 24, 20, 255), outline=(6, 6, 6, 255), width=4)

    draw_eyes(d, cx, 322, 41, (96, 68, 52, 255), brow_tilt=2, weary=True, feminine=True)
    d.line([(cx + 2, 322), (cx - 5, 372), (cx + 7, 376)], fill=(12, 9, 9, 255), width=4)
    d.polygon([(cx - 24, 408), (cx, 400), (cx + 24, 408), (cx, 419)],
              fill=(176, 92, 86, 240), outline=(12, 8, 8, 255), width=3)

    d.polygon([
        (cx - 112, 252), (cx - 92, 162), (cx, 146), (cx + 92, 162), (cx + 112, 252),
        (cx, 234)
    ], fill=(236, 230, 218, 255), outline=(6, 6, 6, 255), width=6)
    rx, ry = cx, 192
    d.rectangle((rx - 7, ry - 20, rx + 7, ry + 20), fill=(172, 36, 32, 255), outline=(8, 6, 6, 255), width=2)
    d.rectangle((rx - 20, ry - 7, rx + 20, ry + 7), fill=(172, 36, 32, 255), outline=(8, 6, 6, 255), width=2)

    save_portrait_and_depth(img, depth, "claire")


def make_char_margaux():
    """Margaux Delval — Conductrice d'ambulance & artiste de Montparnasse : béret/casquette de cuir, foulard carmin, cheveux roux cuivrés, regard frondeur !"""
    img, d, depth, dd, S = draw_portrait_base((40, 22, 20), (16, 10, 10), (235, 118, 72))
    cx = S // 2
    stamp_standard_bust_depth(dd, S, has_veil=False, brim_y=215)

    # Voluminous wavy auburn/copper hair behind neck
    d.ellipse((cx - 132, 210, cx + 138, 495), fill=(112, 44, 26, 255), outline=(6, 6, 6, 255), width=6)

    # Brown leather motorist/ambulance driver coat + crimson silk scarf!
    d.polygon([(90, S), (160, 515), (cx, 488), (S - 160, 515), (S - 90, S)],
              fill=(68, 44, 30, 255), outline=(6, 6, 6, 255), width=7)
    # Coat lapels
    d.polygon([(195, S), (245, 515), (cx - 25, 565), (275, S)],
              fill=(86, 56, 38, 255), outline=(6, 6, 6, 255), width=5)
    d.polygon([(S - 195, S), (S - 245, 515), (cx + 25, 565), (S - 275, S)],
              fill=(86, 56, 38, 255), outline=(6, 6, 6, 255), width=5)
    # Crimson Montparnasse scarf
    d.rounded_rectangle((cx - 88, 458, cx + 88, 542), radius=24,
                        fill=(158, 38, 36, 255), outline=(6, 6, 6, 255), width=6)

    # Warm spirited face with faint freckles & confident half-smile
    face_pts = [
        (cx - 86, 248), (cx + 86, 248), (cx + 82, 378),
        (cx + 46, 444), (cx, 462), (cx - 46, 444), (cx - 82, 378)
    ]
    d.polygon(face_pts, fill=(230, 188, 160, 255), outline=(6, 6, 6, 255), width=6)
    d.polygon([(cx + 32, 370), (cx + 78, 378), (cx + 44, 442), (cx, 458)], fill=(186, 136, 110, 140))

    # Sweeping copper hair bangs across right forehead
    d.polygon([(cx - 96, 258), (cx - 35, 226), (cx + 95, 248), (cx + 104, 345), (cx + 74, 285), (cx - 65, 275)],
              fill=(136, 54, 30, 255), outline=(6, 6, 6, 255), width=5)

    draw_eyes(d, cx, 324, 42, (64, 128, 96, 255), brow_tilt=-3, weary=False, feminine=True)
    d.line([(cx - 2, 322), (cx - 7, 372), (cx + 7, 375)], fill=(12, 9, 9, 255), width=4)
    # Spirited asymmetric warm smile
    d.polygon([(cx - 26, 408), (cx, 401), (cx + 28, 403), (cx + 10, 419), (cx - 12, 418)],
              fill=(178, 68, 62, 245), outline=(10, 7, 7, 255), width=3)

    # Jaunty tilted motorist cap + brass driving goggles resting on cap!
    d.polygon([
        (cx - 122, 246), (cx - 98, 152), (cx + 25, 134), (cx + 128, 176), (cx + 112, 252)
    ], fill=(56, 62, 54, 255), outline=(6, 6, 6, 255), width=6)
    # Visor
    d.polygon([(cx - 108, 244), (cx + 4, 224), (cx + 106, 248), (cx, 258)],
              fill=(26, 22, 20, 255), outline=(6, 6, 6, 255), width=5)
    # Brass aviator/driver goggles on cap crown!
    for gx in (cx - 42, cx + 36):
        d.ellipse((gx - 28, 174, gx + 28, 222), fill=(168, 196, 204, 235), outline=(198, 152, 68, 255), width=7)
        d.ellipse((gx - 29, 173, gx + 29, 223), outline=(6, 6, 6, 255), width=3)

    save_portrait_and_depth(img, depth, "margaux")


def make_char_leonie():
    """Léonie de Varennes — Marraine de guerre & violoniste aux armées : chignon blond cendré, col de dentelle et manteau de velours prune, regard mystérieux."""
    img, d, depth, dd, S = draw_portrait_base((28, 22, 38), (12, 10, 16), (196, 162, 224))
    cx = S // 2
    stamp_standard_bust_depth(dd, S, has_veil=False, brim_y=0)

    # Elegant plum-burgundy velvet travel cloak with fur-trimmed collar & pearl brooch
    d.polygon([(95, S), (165, 520), (cx, 492), (S - 165, 520), (S - 95, S)],
              fill=(68, 36, 54, 255), outline=(6, 6, 6, 255), width=7)
    # Dark fur/velvet shawl collar
    d.ellipse((cx - 140, 468, cx + 140, 575), fill=(34, 26, 32, 255), outline=(6, 6, 6, 255), width=6)
    # Ivory lace high collar + cameo pearl brooch
    d.polygon([(cx - 42, 452), (cx + 42, 452), (cx + 56, 525), (cx - 56, 525)],
              fill=(234, 226, 212, 255), outline=(6, 6, 6, 255), width=5)
    d.ellipse((cx - 14, 492, cx + 14, 522), fill=(218, 182, 112, 255), outline=(6, 6, 6, 255), width=4)
    d.ellipse((cx - 8, 498, cx + 8, 516), fill=(245, 240, 232, 255))

    # Graceful neck & sculpted golden-ash blonde Belle Époque chignon hair
    d.ellipse((cx - 118, 158, cx + 118, 365), fill=(186, 154, 104, 255), outline=(6, 6, 6, 255), width=6)
    d.ellipse((cx - 65, 124, cx + 65, 195), fill=(172, 140, 92, 255), outline=(6, 6, 6, 255), width=6)
    d.rectangle((cx - 34, 430, cx + 34, 475), fill=(232, 202, 184, 255), outline=(6, 6, 6, 255), width=5)

    # Poised aristocratic oval face
    face_pts = [
        (cx - 84, 242), (cx + 84, 242), (cx + 78, 374),
        (cx + 42, 442), (cx, 460), (cx - 42, 442), (cx - 78, 374)
    ]
    d.polygon(face_pts, fill=(236, 206, 188, 255), outline=(6, 6, 6, 255), width=6)
    d.polygon([(cx - 76, 368), (cx - 40, 440), (cx, 456), (cx - 18, 412)], fill=(196, 158, 142, 130))

    # Soft waves framing forehead
    d.chord((cx - 98, 198, cx + 12, 290), 0, 175, fill=(186, 154, 104, 255), outline=(6, 6, 6, 255), width=5)
    d.chord((cx - 12, 198, cx + 98, 290), 5, 180, fill=(186, 154, 104, 255), outline=(6, 6, 6, 255), width=5)

    draw_eyes(d, cx, 320, 41, (92, 114, 158, 255), brow_tilt=1, weary=False, feminine=True)
    d.line([(cx + 1, 318), (cx - 4, 370), (cx + 6, 373)], fill=(12, 9, 9, 255), width=4)
    d.polygon([(cx - 23, 405), (cx, 398), (cx + 23, 405), (cx, 417)],
              fill=(164, 72, 82, 245), outline=(10, 7, 7, 255), width=3)

    # Subtle violin scroll silhouette behind left shoulder!
    d.line([(165, S), (195, 445)], fill=(96, 48, 24, 255), width=14)
    d.ellipse((176, 422, 212, 456), fill=(112, 56, 28, 255), outline=(6, 6, 6, 255), width=4)

    save_portrait_and_depth(img, depth, "leonie")


def make_char_lieutenant():
    img, d, depth, dd, S = draw_portrait_base((22, 26, 34), (12, 10, 10), (154, 168, 184))
    cx = S // 2
    stamp_standard_bust_depth(dd, S, brim_y=245)

    d.polygon([(85, S), (155, 515), (cx, 485), (S - 155, 515), (S - 85, S)],
              fill=(52, 70, 90, 255), outline=(6, 6, 6, 255), width=7)
    d.line([(205, 510), (445, S)], fill=(68, 42, 26, 255), width=24)
    d.line([(205, 510), (445, S)], fill=(8, 7, 7, 255), width=4)
    d.polygon([(cx - 82, 462), (cx + 82, 462), (cx + 92, 528), (cx - 92, 528)],
              fill=(46, 62, 80, 255), outline=(6, 6, 6, 255), width=6)
    d.line([(cx - 72, 485), (cx - 42, 488)], fill=(224, 180, 82, 255), width=5)
    d.line([(cx - 72, 500), (cx - 42, 503)], fill=(224, 180, 82, 255), width=5)
    d.line([(cx + 72, 485), (cx + 42, 488)], fill=(224, 180, 82, 255), width=5)
    d.line([(cx + 72, 500), (cx + 42, 503)], fill=(224, 180, 82, 255), width=5)

    face_pts = [
        (cx - 98, 250), (cx + 98, 250), (cx + 90, 392),
        (cx + 54, 464), (cx, 485), (cx - 54, 464), (cx - 90, 392)
    ]
    d.polygon(face_pts, fill=(208, 172, 148, 255), outline=(6, 6, 6, 255), width=6)
    d.polygon([(cx + 38, 375), (cx + 86, 388), (cx + 52, 460), (cx + 12, 445)],
              fill=(136, 102, 86, 165))

    draw_eyes(d, cx, 322, 46, (118, 134, 148, 255), brow_tilt=-6, weary=False, scar_left=True)
    d.line([(cx, 314), (cx - 8, 380), (cx + 10, 383)], fill=(8, 7, 7, 255), width=5)
    d.polygon([(cx - 38, 406), (cx, 396), (cx + 38, 406), (cx + 26, 413), (cx, 407), (cx - 26, 413)],
              fill=(36, 28, 24, 255), outline=(6, 6, 6, 255), width=3)
    d.line([(cx - 26, 426), (cx + 26, 426)], fill=(16, 12, 12, 255), width=4)

    draw_adrian_helmet(d, cx, 128, scale=1.02, col=(56, 74, 94), officer_gold=True)
    save_portrait_and_depth(img, depth, "lieutenant")


def make_char_lukas():
    img, d, depth, dd, S = draw_portrait_base((18, 28, 26), (9, 12, 12), (162, 198, 178))
    cx = S // 2
    stamp_standard_bust_depth(dd, S, brim_y=255)

    d.polygon([(95, S), (165, 520), (cx, 488), (S - 165, 520), (S - 95, S)],
              fill=(72, 82, 74, 255), outline=(6, 6, 6, 255), width=7)
    d.polygon([(cx - 80, 468), (cx + 80, 468), (cx + 88, 525), (cx - 88, 525)],
              fill=(62, 72, 64, 255), outline=(145, 42, 38, 255), width=4)
    d.polygon([(S - 235, 505), (S - 145, 525), (S - 115, 650), (S - 255, 625)],
              fill=(212, 204, 188, 255), outline=(8, 8, 8, 255), width=5)
    d.ellipse((S - 205, 555, S - 155, 602), fill=(152, 34, 30, 210))

    face_pts = [
        (cx - 94, 258), (cx + 94, 258), (cx + 88, 396),
        (cx + 50, 464), (cx, 482), (cx - 50, 464), (cx - 88, 396)
    ]
    d.polygon(face_pts, fill=(206, 188, 172, 255), outline=(6, 6, 6, 255), width=6)
    d.ellipse((cx - 72, 368, cx - 26, 405), fill=(78, 72, 62, 130))

    draw_eyes(d, cx, 332, 44, (108, 136, 152, 255), brow_tilt=6, weary=True)
    d.line([(cx - 2, 328), (cx - 9, 382), (cx + 9, 385)], fill=(8, 7, 7, 255), width=4)
    d.line([(cx - 24, 425), (cx, 421), (cx + 24, 427)], fill=(26, 18, 18, 255), width=4)

    d.chord((cx - 165, 132, cx + 165, 345), 180, 360,
            fill=(58, 66, 60, 255), outline=(6, 6, 6, 255), width=7)
    d.polygon([
        (cx - 188, 282), (cx - 158, 238), (cx, 224), (cx + 158, 238), (cx + 188, 282),
        (cx + 172, 306), (cx + 125, 265), (cx - 125, 265), (cx - 172, 306)
    ], fill=(48, 56, 50, 255), outline=(6, 6, 6, 255), width=6)
    d.rectangle((cx - 164, 202, cx - 148, 218), fill=(36, 42, 38, 255), outline=(6, 6, 6, 255), width=3)
    d.rectangle((cx + 148, 202, cx + 164, 218), fill=(36, 42, 38, 255), outline=(6, 6, 6, 255), width=3)

    save_portrait_and_depth(img, depth, "lukas")


if __name__ == "__main__":
    make_bg_menu()
    make_bg_trenches()
    make_bg_crater()
    make_bg_infirmary()
    make_bg_romance()
    make_bg_assault()
    make_char_henri()
    make_char_gaspard()
    make_char_claire()
    make_char_margaux()
    make_char_leonie()
    make_char_lieutenant()
    make_char_lukas()
    print("Generated 6 backgrounds + 7 portraits + 7 3D depth maps successfully!")
