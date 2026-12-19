"""Eight-second silent cut. Run from lab root after still development."""

from grade import cv, np, E, sys, Path, volume, image, grade
import time

cv.setNumThreads(2)
out = Path("cut")
out.mkdir(exist_ok=True)
W, H = 1152, 648
x, y = np.meshgrid(np.arange(W, dtype="f"), np.arange(H, dtype="f"))


def save(i, a):
    if i < 9:
        a = a * (0.12 + 0.88 * np.sin((i + 1) * np.pi / 20))
    if i > 184:
        a = a * np.sin((192 - i) * np.pi / 16)
    cv.imwrite(
        str(out / ("%03d.png" % i)),
        np.uint8(np.clip(a, 0, 255))[:, :, ::-1],
        [cv.IMWRITE_PNG_COMPRESSION, 1],
    )


def mount(name, first, count, start, end, aim):
    path = Path("masters") / name
    src = cv.imread(str(path) + ".png")[:, :, ::-1].copy()
    h, w = src.shape[:2]
    d = E.File(str(path) + ".exr").channels()["ViewLayer.Depth.Z"].pixels
    d = cv.resize(d, (576, 324), interpolation=cv.INTER_NEAREST)
    still = volume(path, d)
    for frame in range(count):
        t = frame / (count - 1)
        e = t * 0.67 + 0.33 * t * t * (3 - 2 * t)
        scale = start + (end - start) * e
        # Lens change centred on the chosen point of interest.
        matrix = np.array(
            [
                [w / W / scale, 0, aim[0] * w * (1 - 1 / scale)],
                [0, h / H / scale, aim[1] * h * (1 - 1 / scale)],
            ],
            np.float32,
        )
        picture = cv.warpAffine(
            src, matrix, (W, H), flags=cv.WARP_INVERSE_MAP | cv.INTER_CUBIC
        ).astype("f")
        if name != "Detail":
            moving = volume(path, d, 3.3 * np.sin(t * 2.85 + first * 0.3))
            delta = (moving * 1.15 - still) * 122
            matrix *= 576 / w
            picture += cv.warpAffine(
                delta, matrix, (W, H), flags=cv.WARP_INVERSE_MAP | cv.INTER_LINEAR
            )
            highlight = np.exp(
                -(
                    ((x / W - 0.5 - 0.53 * np.sin(2.82 * t - 1.37) + 0.11 * y / H) * 7)
                    ** 2
                )
            )
            picture *= 1 + highlight[:, :, None] * np.float32([0.063, 0.09, 0.129])
        else:
            picture *= 0.96 + 0.097 * e
        save(first + frame, picture)
    print("LENS", name, flush=True)


def travel():
    prior = last = None
    for i in range(1, 65):
        path = Path("travel") / ("%03d" % i)
        while not path.with_suffix(".exr").exists():
            time.sleep(2)
        time.sleep(0.6)
        for attempt in range(4):
            try:
                a, d = image(path)
                break
            except RuntimeError:
                if attempt == 3:
                    raise
                time.sleep(2)
        # HDR development on a per-frame camera and Z buffer.
        value = grade(a, d, path, 2.65 * np.sin(0.083 * i))
        gray = cv.cvtColor(value, cv.COLOR_RGB2GRAY)
        if i in [1, 33]:
            frame = value
        else:
            # Short shutter integration along interframe optical flow, rejecting occlusions.
            flow = cv.calcOpticalFlowFarneback(
                gray, prior, None, 0.5, 3, 21, 3, 5, 1.2, 0
            )
            dx = np.clip(flow[:, :, 0], -18, 18)
            dy = np.clip(flow[:, :, 1], -18, 18)

            def remap(src, t):
                return cv.remap(
                    src,
                    x + t * dx,
                    y + t * dy,
                    cv.INTER_LINEAR,
                    borderMode=cv.BORDER_REPLICATE,
                )

            match = remap(last, 1)
            keep = np.clip(1 - np.abs(value.astype("f") - match) / 28, 0, 1) * 0.32
            f = value * (1 - keep) + match * keep
            frame = f * 0.4 + remap(f, 0.155) * 0.3 + remap(f, -0.155) * 0.3
        prior = gray
        last = value
        save(i + (33 if i <= 32 else 59), frame)
        print("FRAME", i, flush=True)


if __name__ == "__main__":
    if "locks" in sys.argv:
        mount("Main", 124, 38, 1.17, 1, (0.5, 0.13))
        mount("Detail", 66, 26, 1.02, 1.18, (0.49, 0.28))
        mount("Hard", 162, 30, 1.0, 1.045, (0.49, 0.48))
        while not Path("masters/Grid.png").exists():
            time.sleep(2)
        time.sleep(2)
        mount("Grid", 0, 34, 1, 1.14, (0.55, 0.77))
    if "travel" in sys.argv:
        travel()
