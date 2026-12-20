import OpenEXR as E, cv2 as cv, numpy as np, json, sys, os, subprocess, tempfile
from pathlib import Path

cv.setNumThreads(3)


def blur(a, r):
    return cv.GaussianBlur(a, (0, 0), max(0.35, r))


def image(path):
    data = E.File(str(path) + ".exr").channels()

    def ch(name):
        return data["ViewLayer." + name].pixels.astype("f")

    d = ch("Depth.Z")
    with tempfile.TemporaryDirectory() as tmp:
        args = [os.getenv("OIDN", "oidnDenoise"), "--threads", "4"]
        for k, v in [
            ("hdr", ch("Combined")[:, :, :3]),
            ("alb", ch("Denoising Albedo")),
            ("nrm", np.stack([ch("Denoising Normal." + i) for i in "XYZ"], 2)),
        ]:
            pf = tmp + "/" + k + ".pfm"
            cv.imwrite(pf, v[:, :, ::-1])
            args.extend(["--" + k, pf])
        subprocess.run(
            args + ["-o", tmp + "/out.pfm"], check=True, stdout=subprocess.DEVNULL
        )
        a = cv.imread(tmp + "/out.pfm", -1)[:, :, ::-1].copy()
    return a, d


def volume(path, d, phase=0):
    meta = json.loads(path.with_suffix(".json").read_text())
    cam = np.array(meta["cam"])
    h, w = d.shape

    def project(p):
        x, y, z = cam[:3, :3].T @ (np.array(p) - cam[:3, 3])
        return np.array(
            [
                w * 0.5 - x * w * meta["lens"] / (36 * z),
                h * 0.5 + y * w * meta["lens"] / (36 * z),
                -z,
            ]
        )

    light = np.zeros((h, w, 3), "f")
    for p, q, k in json.loads(Path(__file__).with_name("beams.json").read_text()):
        q[0] += phase * np.sin(p[0] * 0.5)
        A = project(p)
        B = project(q)
        if A[2] < 0.3 or B[2] < 0.3:
            continue
        x0, y0, z0 = A
        x1, y1, z1 = B
        r = w * meta["lens"] / 36
        r0 = r * 0.14 / z0
        r1 = r * (0.35 + 0.025 * np.linalg.norm(np.subtract(p, q))) / z1
        x = max(0, int(min(x0 - r0, x1 - r1)))
        y = max(0, int(min(y0 - r0, y1 - r1)))
        X = min(w, int(max(x0 + r0, x1 + r1)) + 1)
        Y = min(h, int(max(y0 + r0, y1 + r1)) + 1)
        if X <= x or Y <= y:
            continue
        v, u = np.ogrid[y:Y, x:X]
        v = v.astype("f") - y0
        u = u.astype("f") - x0
        dx = x1 - x0
        dy = y1 - y0
        l = dx**2 + dy**2
        t = (dx * u + dy * v) / l
        z = 1 / np.maximum(0.002, (1 - t) / z0 + t / z1)
        r = np.maximum(1, r0 + (r1 - r0) * t)
        fac = (
            np.clip(1 - ((dx * v - dy * u) ** 2 / l) / (r * r), 0, 1) ** 1.5
            * np.clip((d[y:Y, x:X] - z + 0.3) * 2, 0, 1)
            * np.where(t > 0, np.maximum(0, 1 - t) ** 1.4, 0)
        )
        light[y:Y, x:X] += fac[..., None] * np.float32(
            [(0, 0, 0), (0.09, 0.16, 0.29), (0.01, 0.048, 0.21), (0.18, 0.009, 0.002)][
                k
            ]
        )
    return blur(light, w / 1200)


def grade(a, d, path, phase=0):
    h, w = d.shape
    k = w / 1600
    haze = (1 - np.exp(-np.maximum(0, d - 6) * 0.012))[..., None]
    a = a * (1 - haze * 0.83) + haze * np.float32([0.014, 0.022, 0.064])
    if not os.environ.get("INTERIOR"):
        a += volume(path, d, phase)
    hi = np.minimum(9, np.maximum(a - 0.85, 0))
    a += 0.088 * blur(hi, k * 3) + 0.1 * blur(hi, k * 13) + 0.12 * blur(hi, k * 38)
    streak = np.maximum(0, np.minimum(a, 60) - 10)
    a += cv.GaussianBlur(streak, (0, 0), 39 * k, sigmaY=0.82 * k) * 0.016
    y, x = np.ogrid[-1 : 1 : h * 1j, -1 : 1 : w * 1j]
    a *= (1 - 0.22 * x * x - 0.17 * y * y)[..., None]
    a *= 0.73
    a = (a * (2.51 * a + 0.03)) / (a * (2.43 * a + 0.59) + 0.14)
    a = np.clip(a, 0, 1) ** 0.46
    a += 0.21 * (a - blur(a, 0.92))
    a += np.random.default_rng(7).normal(0, 0.004, (h, w, 1))
    if path.name == "Walkout":
        # Entrance camera keeps its focus on the ring as foreground signs pass out of focus.
        radius = np.clip((12.0 - d) / 7.0, 0, 1)
        mask = blur(radius, w * 0.0025)[..., None]
        a = a * (1 - mask) + blur(a, w * 0.0022) * mask * 0.90
    return np.uint8(np.clip(a * 255, 0, 255))


if __name__ == "__main__":
    for item in sys.argv[1:]:
        path = Path(item).with_suffix("")
        a, d = image(path)
        cv.imwrite(str(path) + ".jpg", grade(a, d, path)[:, :, ::-1], [1, 96])
