"""Front tickets overlap the set but sit behind the sloping runway barrier."""

from terraces import shirt, arm
from PIL import Image, ImageFilter
from random import Random
from pathlib import Path
import numpy as np
import json

for v in range(3):
    info = json.loads(Path(f"dist/render/s{v}2.json").read_text())
    (u, y), (x, t) = info["edge"]
    slope = (y - t) * 900 / ((x - u) * 1600)

    def lip(X):
        return round((1 - y) * 900 + (abs(X - 800) - (u - 0.5) * 1600) * slope)

    im = Image.new("RGBA", (1600, 900))
    r = Random(241)
    faces = [
        3,
        11,
        1,
        6,
        5,
        0,
        8,
        2,
        9,
        4,
        10,
        19,
        7,
        12,
        13,
        14,
        15,
        18,
        20,
        21,
        22,
        23,
        31,
        32,
        33,
        35,
    ]
    r.shuffle(faces)
    for sign in [-1, 1]:
        for row in [2, 1, 0]:
            dist = [102, 176, 253][row] + [86, 0, -34][v]
            j = 0
            while dist < 910:
                size = round(28 + dist * 0.133)
                if v == 0:
                    size += 14
                if v == 2:
                    size -= 4
                x = 800 + sign * round(dist)
                i = faces[(j + row * 8 + (13 if sign == 1 else 0)) % len(faces)]
                h = int(size * (1.58 + r.random() * 0.29))
                tile = shirt(
                    i,
                    r.randrange(10),
                    r.randrange(5, 9),
                    (sign < 0 if i in [12, 13, 15, 19] else sign > 0),
                ).resize((size, h), Image.Resampling.LANCZOS)
                z = (
                    lip(x)
                    - int(h * (0.64 + r.random() * 0.22))
                    - int(row * size * 0.31)
                )
                if row == 1 and j in ([2, 6] if sign == 1 else [4]):
                    a = arm(4, sign > 0).resize((int(size * 0.86), int(h * 0.61)))
                    a.putalpha(a.getchannel("A").point(lambda x: int(x * 0.53)))
                    im.paste(
                        a,
                        (
                            int(x + (-0.04 if sign > 0 else -0.82) * size),
                            int(z - 0.18 * h),
                        ),
                        a,
                    )
                im.alpha_composite(tile, (x - size // 2, z))
                j += 1
                dist += size * 0.82
    ar = np.array(im)
    for x in range(1600):
        ar[lip(x) :, x, :] = 0
    Image.fromarray(ar).filter(ImageFilter.GaussianBlur(0.68)).save(
        f"v4/art/front{v}.webp", quality=91
    )
