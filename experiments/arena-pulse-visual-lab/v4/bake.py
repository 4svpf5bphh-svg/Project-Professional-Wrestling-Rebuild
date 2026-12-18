"""Save just three reference stills for the cold-load test. Serve dist/v4 locally first."""

import base64, io, sys, time
from PIL import Image
from playwright.sync_api import sync_playwright
from pathlib import Path

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3964/"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    page = b.new_page(reduced_motion="reduce")
    for a in range(3):
        page.goto(url + "?a=" + str(a) + "&m=3")
        page.wait_for_selector("body[data-ready=yes]")
        data = page.locator("#shot canvas").evaluate('c=>c.toDataURL().split(",")[1]')
        img = Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")
        img.save("dist/render/reference" + str(a) + ".png")
        for ext, q in [("webp", 93), ("avif", 79)]:
            path = Path("v4/art" if ext == "webp" else "dist/render") / (
                "still" + str(a) + "." + ext
            )
            start = time.monotonic()
            img.save(path, quality=q)
            print(a, ext, path.stat().st_size, round(time.monotonic() - start, 3))
    b.close()
