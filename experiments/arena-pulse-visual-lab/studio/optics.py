"""Diffraction from clipped highlights. Apply once to display-referred RGB."""

import numpy as np
import cv2 as cv


def optics(im):
    original = im.astype("f") / 255.0
    h, w = im.shape[:2]
    a = cv.resize(
        original,
        (768, 432),
        interpolation=cv.INTER_AREA if w > 768 else cv.INTER_LINEAR,
    )
    # Isolate white emitter cores, rejecting the canvas and printed graphics.
    l = np.clip((a.min(axis=2) - 0.934) * 18, 0, 1) ** 3
    halo = cv.GaussianBlur(l, (0, 0), 18) * 0.56 + cv.GaussianBlur(l, (0, 0), 6) * 0.185
    k = np.zeros((161, 161), "f")
    for angle, strength in [
        (0.041, 1.05),
        (0.041 + np.pi / 3, 0.51),
        (0.041 - np.pi / 3, 0.51),
    ]:
        for x in np.arange(-80, 80, 0.25):
            i, j = round(80 + x * np.sin(angle)), round(80 + x * np.cos(angle))
            k[i, j] += strength * 0.25 * np.exp(-abs(x) * 0.047) / 99
    spike = cv.filter2D(l, -1, k, borderType=cv.BORDER_CONSTANT)
    tint = np.float32([0.87, 0.95, 1])
    add = cv.resize(
        (halo + spike)[:, :, None] * tint, (w, h), interpolation=cv.INTER_CUBIC
    )
    result = original + add * (1 - original)
    return np.uint8(np.clip(result * 255 + 0.5, 0, 255))
