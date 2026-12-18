"""External OIDN pass for Cycles builds compiled without the denoiser."""

import numpy as np, oidn, sys
from pathlib import Path
from PIL import Image

dev = oidn.NewDevice()
oidn.CommitDevice(dev)
for name in sys.argv[1:]:
    path = Path("dist/render") / name
    im = Image.open(path.with_suffix(".png")).convert("RGBA")
    alpha = im.getchannel("A")
    a = np.array(im.convert("RGB"), dtype=np.float32) / 255
    clean = np.empty_like(a)
    f = oidn.NewFilter(dev, "RT")
    for key, data in [("color", a), ("output", clean)]:
        oidn.SetSharedFilterImage(f, key, data, oidn.FORMAT_FLOAT3, *im.size)
    oidn.CommitFilter(f)
    oidn.ExecuteFilter(f)
    assert not oidn.GetDeviceError(dev)
    oidn.ReleaseFilter(f)
    b = Image.fromarray(
        np.clip((clean * 0.925 + a * 0.075) * 255, 0, 255).astype("uint8")
    )
    b.putalpha(alpha)
    b.save("v4/art/" + name + ".webp", quality=94, method=5)
    b.save(path.with_suffix(".clean.png"))
oidn.ReleaseDevice(dev)
