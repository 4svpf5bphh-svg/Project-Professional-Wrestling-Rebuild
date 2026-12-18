"""Offline 2.5D matte painter. Shallow stands in perspective with fixed sight lines.
The crowd is a separate CC BY-SA layer. No game art is baked into these images.
"""

import sys
from math import cos, sin
from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v4"))
from terraces import arm, font, palette, shirt


def house(venue, angle, fill, draft=False):
    r = Random(7827 + angle * 89 + venue)
    rand = r.random
    W, H = 1600, 900
    im = Image.new("RGB", (W, H), (6, 9, 16))
    d = ImageDraw.Draw(im)
    base = [411, 585, 525][angle]
    variant = venue >= 3
    venue %= 3
    hall = venue == 0
    stadium = venue == 2

    # Screen-space arcs give the camera-side seats a different rake.
    def curve(x):
        if variant and not hall:
            return abs(x - 800) / 800 * 1.8
        return ((x - 800) / 800) ** 2

    def rail(x, y, k, h, c, width=1):
        d.line([(x, y), (x + k, y + h)], c, width)

    def arc(y, bend, col, width):
        d.line([(x, y + bend * curve(x)) for x in range(-16, 1633, 16)], col, width)

    def seats(bottom, top, near, far, start, end, deck, side=False):
        y = bottom
        rows = []
        while y > top:
            rows.append(y)
            y -= (near + (far - near) * min(1, (bottom - y) / (bottom - top))) * (
                0.42 if deck == 0 else 0.61
            )
        previous = {}
        for row, y in enumerate(reversed(rows)):
            recent = []
            this = {}
            p = min(1, (bottom - y) / (bottom - top))
            w = near + (far - near) * p
            spacing = w * (0.43 if deck == 0 else 0.61)
            x = -w * rand()
            while x < 1600 + w:
                bend = (22 if angle == 0 else -13) * (1 - 1.6 * p)
                Y = y + bend * curve(x)
                if side:
                    off = abs(x - 800) / 800
                    Y += side * off**3 * (1 - 0.66 * p)
                aisledist = abs(
                    ((x + 93 + deck * 181) / (430 - 45 * deck) + 0.5) % 1 - 0.5
                )
                aisle = deck > 0 and aisledist < (0.045 if deck == 1 else 0.03)
                if aisle:
                    d.rectangle(
                        (x - w * 0.5, Y - spacing, x + w * 0.55, Y + 2), "#141925"
                    )
                    rail(x - w * 0.5, Y, w, 0, "#383945", 1)
                    if row % 3 == 0:
                        d.ellipse((x, Y - 1, x + 3, Y + 1), "#f6cca3")
                else:
                    rank = start + (end - start) * (
                        p + 0.19 * sin(x / 110 + deck) + 0.15 * (rand() - 0.5)
                    )
                    occupied = fill > 0 and (fill >= 100 or rank <= fill)
                    jx = x + (rand() - 0.5) * w * 0.23
                    jy = Y + (rand() - 0.5) * w * 0.20
                    standing = rand() < (0.54 if deck == 0 else 0.26)
                    reaction = rand()
                    h = w * (1.64 + rand() * 0.37)
                    head = jy - h * (0.90 if standing else 0.66)
                    light = (
                        0.53
                        + 0.21 * cos(x * 0.017 + y * 0.025)
                        + 0.17 * sin(0.029 * x - y * 0.01)
                        + 0.34 * rand()
                    ) * (1 if deck == 0 else 0.80 if deck == 1 else 0.56)
                    if hall:
                        light *= 1.18
                    # Restrict indistinct or partly occluded sources to distant rows.
                    faces = (
                        [*range(16), 18, 19, 20, 21, 22, 23, 30, 31, 32, 33, 35]
                        if w > 36
                        else list(range(36))
                    )
                    # Suppress twins across neighbouring rows, including diagonal sightlines.
                    col = int(x / w)
                    nearby = {previous.get(col + k) for k in range(-4, 5)}
                    i = r.choice(
                        [n for n in faces if n not in recent[-13:] and n not in nearby]
                    )
                    this[col] = i
                    recent.append(i)
                    tint = r.randrange(len(palette))
                    b = max(2, min(12, round(light * 10)))
                    flip = r.randrange(2)
                    sw = max(5, round(w * (1.01 + rand() * 0.24)))
                    sh = max(8, round(h))
                    wave = rand()
                    if occupied:
                        if not draft and reaction < 0.18 and standing:
                            for right in [True, False] if wave < 0.3 else [wave < 0.62]:
                                a = arm(4 if wave < 0.74 else 7, right).resize(
                                    (int(w * 1.03), int(h * 0.65))
                                )
                                a.putalpha(
                                    a.getchannel("A").point(lambda x: int(x * 0.62))
                                )
                                im.paste(
                                    a,
                                    (
                                        int(jx + (0 if right else -1.03) * w),
                                        int(head - 0.16 * h),
                                    ),
                                    a,
                                )
                        tile = shirt(
                            i, 0 if draft else tint, 6 if draft else b, flip
                        ).resize((sw, sh), Image.Resampling.BILINEAR)
                        px = int(jx - sw * 0.5)
                        py = int(head)
                        d.rectangle(
                            (
                                px + sw * 0.16,
                                py + sh * 0.72,
                                px + sw * 0.84,
                                py + sh * 1.17,
                            ),
                            (6, 10, 18),
                        )
                        im.paste(tile, (px, py), tile)
                        if reaction > 0.964 and not draft:
                            d.rounded_rectangle(
                                (
                                    jx - w * 0.11,
                                    head + h * 0.28,
                                    jx + w * 0.11,
                                    head + h * 0.35,
                                ),
                                1,
                                "#0b0c11",
                            )
                            d.ellipse(
                                (
                                    jx - 0.9,
                                    head + h * 0.29,
                                    jx + 0.9,
                                    head + h * 0.29 + 1.6,
                                ),
                                "#ebf6ff",
                            )
                    else:
                        d.rounded_rectangle(
                            (x - w * 0.44, Y - w * 0.81, x + w * 0.44, Y + w * 0.36),
                            w * 0.12,
                            "#0a101e",
                            "#222d40",
                            1,
                        )
                        d.rounded_rectangle(
                            (x - w * 0.39, Y - w * 0.71, x + w * 0.39, Y - w * 0.18),
                            w * 0.11,
                            "#141f30",
                        )
                        rail(x - w * 0.34, Y - w * 0.14, w * 0.68, 0, "#31405a")
                x += w
            previous = this
            y -= spacing

    def concourse(y, section):
        arc(y - 11, -14, "#090b12", 44)
        for x in range(0, 1600, 9):
            q = y - 14 * curve(x)
            rail(x, q - 20, 0, 16, "#1c283e")
            if x % 72 == 0:
                rail(x, q - 26, 0, 29, "#4e5561", 2)
        arc(y - 24, -14, "#626876", 2)
        arc(y - 1, -14, "#23385b", 10)
        arc(y - 6, -14, "#86a2b5", 1)
        for x in range(28, 1600, 80):
            q = y - 14 * curve(x)
            d.rectangle(
                (x, q + 7, x + 13, q + 8), r.choice(["#795a39", "#fff2c5", "#b8c5ce"])
            )

    def portals(y, size):
        for x in (93, 523, 953, 1383):
            h = size
            d.rectangle((x - h * 0.5, y - h, x + h * 0.5, y), "#06080c", "#323740", 2)
            d.rectangle(
                (x - h * 0.48, y - h + 2, x + h * 0.48, y - h * 0.81), "#1b283e"
            )
            d.text(
                (x, y - h * 0.90),
                str(101 + x // 430),
                "#c2d6e2",
                font=font(max(8, int(h * 0.14))),
                anchor="mm",
            )
            d.rectangle((x - 7, y - h * 0.72, x + 7, y - h * 0.67), "#57d5aa")
            for i in range(4):
                rail(x - h * 0.39, y - i * h * 0.068, h * 0.78, 0, "#252c38", 2)
            for a in [-1, 1]:
                rail(x + a * h * 0.38, y - h * 0.51, 0, h * 0.52, "#a3a19a")
                rail(x + a * h * 0.38, y - h * 0.51, a * h * 0.2, h * 0.27, "#babec1")

    if not hall:
        floor = base - (66 if stadium else 60)
        mid = floor - (
            (154 if stadium else 113) if variant else (125 if stadium else 170)
        )
        upper = mid - (
            (120 if stadium else 190) if variant else (98 if stadium else 150)
        )
        if stadium:
            if variant:
                # Open end with roofless terraces and floodlight banks.
                for x in range(52, 1600, 250):
                    rail(x, 0, 0, upper, "#233349", 6)
                    d.rectangle((x - 38, upper - 116, x + 38, upper - 82), "#172233")
                    for col in range(10):
                        for row in range(4):
                            X, Y = x - 34 + col * 7, upper - 112 + row * 7
                            d.ellipse((X, Y, X + 4, Y + 4), "#ffefd3")
                seats(upper - 26, upper - 73, 14, 9, 78, 100, 3)
            else:
                seats(upper - 26, 5, 12, 7, 78, 100, 3)
            concourse(upper, 3)
        else:
            for i in range(20):
                x = i * 86
                d.rectangle((x, upper - 42, x + 81, upper + 12), "#0f1927")
                for k in range(4):
                    d.rectangle(
                        (x + 4 + k * 19, upper - 34, x + 18 + k * 19, upper - 21),
                        r.choice(["#2b2932", "#1b2336", "#786651"]),
                    )
        seats(
            mid - 26,
            upper + 20,
            18 if stadium else 28,
            11 if stadium else 18,
            54,
            78 if stadium else 100,
            2,
        )
        if variant and not stadium:
            # Split the upper stand around a private suite level.
            for x in range(0, 1600, 125):
                y = round(mid - 95 - 14 * curve(x))
                d.rectangle((x, y - 39, x + 124, y + 4), "#0c101a")
                for k in range(6):
                    d.rectangle(
                        (x + 3 + 20 * k, y - 34, x + 20 * k + 19, y - 10),
                        r.choice(["#544235", "#332e32", "#171d22"]),
                    )
                    rail(x + 6 + 20 * k, y - 32, 8, 0, "#aa9670", 2)
            concourse(mid - 94, 3)
        concourse(mid, 2)
        seats(
            floor + 8, mid + 40, 31 if stadium else 43, 20 if stadium else 29, 19, 55, 1
        )
        portals(mid + 100, 52 if stadium else 65)
        # Small hand-lettered placards among the first few banks.
        for x, y, words, ink in [
            (312, mid + 96, "10!", "#212534"),
            (1194, mid + 122, "YES!", "#8a3538"),
        ]:
            if fill < 50:
                continue
            sign = Image.new("RGBA", (54, 32), "#d4cba6")
            ImageDraw.Draw(sign).text((27, 15), words, ink, font=font(18), anchor="mm")
            sign = sign.rotate(7 if x == 312 else -6, expand=True)
            im.paste(sign, (x, y), sign)
        arc(floor + 7, 13, "#090b11", 16)
        arc(floor, 13, "#485469", 2)
    else:
        floor = base - 55
        for y in range(0, base, 13):
            for x in range(-14 * (y // 13 % 2), 1601, 28):
                c = r.randrange(21, 45)
                d.rectangle((x, y, x + 26, y + 11), (c, int(c * 0.76), int(c * 0.75)))
        for x in range(0, 1720, 245):
            d.rectangle((x, 0, x + 20, base), "#141519")
            d.rectangle((x + 51, floor - 277, x + 210, floor - 155), "#080e1a")
            for i in range(6):
                for j in range(4):
                    c = r.randrange(56, 100)
                    d.rectangle(
                        (
                            x + 56 + 25 * i,
                            floor - 270 + 27 * j,
                            x + 78 + i * 25,
                            floor - 246 + 27 * j,
                        ),
                        (c // 2, int(c * 0.78), c),
                    )
            rail(x + 28, floor - 135, 189, 0, "#594032", 4)
            if x % 490 == 0:
                d.rectangle((x + 54, floor - 122, x + 186, floor + 30), "#080912")
                d.rectangle((x + 98, floor - 141, x + 142, floor - 125), "#147755")
                d.text(
                    (x + 120, floor - 133), "EXIT", "white", font=font(10), anchor="mm"
                )
        if variant:
            # Timber drill hall with a retractable bleacher and clerestory.
            d.rectangle((0, 0, W, floor), "#211f24")
            for x in range(0, W, 16):
                rail(x, 0, 0, floor, "#392d26", 2)
            for x in range(0, W, 320):
                rail(x, 0, 0, floor, "#080910", 19)
                for i in range(10):
                    X = x + 20 + i * 29
                    d.rectangle((X, floor - 245, X + 24, floor - 168), "#364052")
                    rail(X, floor - 210, 24, 0, "#1b232f", 3)
                d.rectangle((x + 98, floor - 141, x + 201, floor - 12), "#090b12")
                d.text(
                    (x + 150, floor - 158),
                    "EXIT",
                    "#a1ffdf",
                    font=font(12),
                    anchor="mm",
                )
            seats(floor + 21, floor - 112, 53, 41, 34, 100, 1)
        else:
            seats(floor + 21, floor - 66, 55, 46, 34, 100, 1)
    offset = [170, 84, 230][angle]
    seats(
        base + 62,
        floor + 6,
        60 if angle != 2 else 55,
        47,
        0,
        21 if not hall else 37,
        0,
        offset,
    )
    # Restrained house colour and high-frequency grain.
    ar = np.asarray(im).astype(float)
    Y, X = np.mgrid[:H, :W]
    ripple = 0.5 + 0.5 * np.cos((X + Y * 0.8) * 0.015)
    ar = ar * np.array([0.93, 0.97, 1.04]) + np.array([3, 8, 16]) * (
        0.35 + 0.65 * ripple[:, :, None]
    )
    ar += np.random.default_rng(62).normal(0, 1.8, (H, W, 1))
    img = Image.fromarray(np.uint8(ar.clip(0, 255)))
    return img.filter(ImageFilter.GaussianBlur(0.52))


if __name__ == "__main__":
    for v in map(int, sys.argv[1:]):
        for a in range(3):
            for f in [0, 10, 25, 50, 75, 100] + ([85] if v == 1 else []):
                print(v, a, f, flush=True)
                house(v, a, f).save(f"v5/art/b{v}{a}-{f}.webp", quality=83, method=4)
