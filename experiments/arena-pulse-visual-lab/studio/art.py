from PIL import Image, ImageDraw, ImageFont
import numpy as np, random as R
from pathlib import Path
import os

os.chdir(Path(__file__).resolve().parent)
import sys

blank = "--blank" in sys.argv
if blank:
    Path("blank").mkdir(exist_ok=True)
    os.chdir("blank")
R.seed(300)
rng = np.random.default_rng(7)


def word(im, t, x, y, w, h, sl=0.19, metal=True):
    if blank:
        return
    f = ImageFont.truetype("Anton.ttf", 410)
    mask = Image.new("L", (int(f.getlength(t) + 64), 650))
    ImageDraw.Draw(mask).text((20, 0), t, 255, font=f)
    mask = mask.crop(mask.getbbox()).resize((w, h), Image.Resampling.LANCZOS)
    pad = int(h * sl)
    mask = mask.transform(
        (w + pad, h),
        Image.Transform.AFFINE,
        (1, sl, -pad, 0, 1, 0),
        Image.Resampling.BICUBIC,
    )
    xy = (int(x - (w + pad) / 2), int(y - h / 2))
    if metal:
        for i in range(int(h * 0.055), 0, -2):
            im.paste((27, 7, 9), (xy[0] - i // 2, xy[1] + i), mask)
        a = np.interp(
            np.arange(h) / h,
            [0, 0.12, 0.51, 0.52, 0.92, 1],
            [255, 253, 190, 148, 251, 202],
        )
        layer = Image.fromarray(
            np.clip(a[:, None] + rng.normal(0, 6, (h, w + pad)), 0, 255).astype("uint8")
        ).convert("RGB")
    else:
        layer = (242, 239, 227)
    im.paste(layer, xy, mask)


def graphic(w, h, kind):
    im = Image.new("RGB", (w, h), (14, 12, 23))
    d = ImageDraw.Draw(im)
    for side in [0, 1]:
        for i in range(260):
            x = R.uniform(-0.3, 0.46) * w
            col = R.choice(
                [
                    (40, 4, 10),
                    (127, 2, 7),
                    (16, 17, 28),
                    (216, 8, 3),
                    (79, 0, 4),
                    (22, 23, 31),
                    (252, 35, 5),
                ]
            )
            if x > w * 0.28:
                col = R.choice([(29, 10, 18), (64, 7, 8), (24, 16, 22)])
            dx = R.uniform(0.05, 0.42) * h
            pts = [
                (x, 0),
                (x + R.randint(1, int(w * 0.05)), 0),
                (x - dx, h),
                (x - dx - R.randint(1, 30), h),
            ]
            d.polygon([(w - a if side else a, b) for a, b in pts], col)
        for i in range(470):
            x = R.uniform(0, 0.38) * w
            y = R.randint(0, h)
            d.line(
                [
                    (w - x if side else x, y),
                    (w - x - y * 0.18 if side else x + y * 0.18, 0),
                ],
                R.choice([(252, 50, 9), (239, 131, 46), (48, 2, 3)]),
                R.randint(1, 4),
            )
    if kind == "wall":
        word(im, "PPW", w // 2, 0.27 * h, int(w * 0.23), int(h * 0.2))
        word(im, "IGNITION", w * 0.492, h * 0.57, int(w * 0.67), int(h * 0.34))
        word(
            im,
            "P R O J E C T    P R O F E S S I O N A L    W R E S T L I N G",
            w * 0.48,
            h * 0.84,
            int(w * 0.49),
            int(h * 0.047),
            0,
            False,
        )
    elif kind == "banner":
        word(im, "IGNITION", w * 0.5, h * 0.48, int(w * 0.48), int(h * 0.69))
        for a in [0.14, 0.86]:
            word(im, "PPW", w * a, h * 0.48, int(w * 0.16), int(0.44 * h))
    elif kind == "flag":
        word(im, "PPW", w // 2, h // 2, int(0.8 * w), int(0.08 * h), 0.12)
    elif kind == "logo":
        word(im, "PPW", w // 2, h * 0.45, int(0.81 * w), int(0.44 * h), 0.16)
        d.polygon(
            [(0.08 * w, 0.8 * h), (0.9 * w, 0.71 * h), (0.4 * w, 0.84 * h)],
            (255, 48, 7),
        )
    for i in range(3500):
        x, y = R.randrange(w), R.randrange(h)
        d.line(
            (x, y, x + R.randrange(1, 11), y - 3),
            (251, 131, 63),
            R.choice([1, 1, 1, 2]),
        )
    a = np.array(im).astype("float32") + rng.normal(0, 8, (h, w, 1))
    a[::4] *= 0.68
    a[:, ::4] *= 0.81
    Image.fromarray(np.clip(a, 0, 255).astype("uint8")).save(
        kind + ".jpg", quality=96, subsampling=0
    )


for spec in [
    (2400, 1080, "wall"),
    (2048, 320, "banner"),
    (320, 1536, "flag"),
    (800, 650, "logo"),
]:
    graphic(*spec)
im = Image.new("RGB", (2048, 2048), (201, 205, 212))
word(im, "PPW", 1024, 974, 818, 346, 0.21, False)
a = np.array(im)
mask = a[:, :, 0] > 220
a[mask] = [86, 95, 114]
im = Image.fromarray(a)
if not blank:
    ImageDraw.Draw(im).polygon(
        [(553, 1220), (1460, 1169), (1002, 1255)], (159, 99, 100)
    )
im.save("canvas.png")
