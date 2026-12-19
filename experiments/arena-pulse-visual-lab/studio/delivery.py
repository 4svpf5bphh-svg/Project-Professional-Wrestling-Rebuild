"""Develop plates, preserve registration and create the mobile image ladder."""

from grade import np, sys, E, image, grade, Path
from optics import optics
from PIL import Image, ImageFilter

dest = Path("preview/public/media")
dest.mkdir(exist_ok=True, parents=True)
for arg in sys.argv[1:]:
    path = Path(arg).with_suffix("")
    if path.name == "labels":
        a = E.File(str(path) + ".exr").channels()["RGB"].pixels
        u, v, i = a.transpose(2, 0, 1)
        i = np.rint(i * 10).astype("uint8")
        # 8-bit channels plus the low-order sub-texel bits in B.
        x = np.uint16(u * 1023 + 0.5)
        y = np.uint16((1 - v) * 1023 + 0.5)
        mapping = np.stack([x >> 2, y >> 2, i * 16 + (x % 4) * 4 + y % 4], 2)
        mapping[i == 0] = 0
        Image.fromarray(np.uint8(mapping)).save(dest / "surfaces.png", optimize=True)
        continue
    name = "Clean" if path.parent.name == "clean" else path.name
    if arg.endswith(".png"):
        raw = np.array(Image.open(path.with_suffix(".png")))
        d = E.File(str(path) + ".exr").channels()["ViewLayer.Depth.Z"].pixels
    else:
        a, d = image(path)
        raw = grade(a, d, path)
        Image.fromarray(raw).save(path.with_suffix(".png"))
    im = Image.fromarray(optics(raw))
    if name != "Clean":
        Path("renders").mkdir(exist_ok=True)
        im.save("renders/" + name + ".png")
    im.save(dest / (name + ".webp"), quality=91, method=5)
    if name == "Clean":
        continue
    im.resize((960, 540), Image.Resampling.LANCZOS).save(
        dest / (name + "-s.webp"), quality=86
    )
    im.resize((288, 162), Image.Resampling.LANCZOS).save(
        dest / (name + "-t.webp"), quality=83
    )
    if name == "Main":
        Image.fromarray(np.uint8(np.clip(255 * 8 / d, 0, 255))).resize(
            (960, 540), Image.Resampling.BILINEAR
        ).filter(ImageFilter.GaussianBlur(3.2)).save(dest / "depth.png")
        im.resize((1280, 720), Image.Resampling.LANCZOS).save(
            dest / "opening.jpg", quality=87, optimize=True
        )
    print("Developed", name, flush=True)
