"""Release gate. Serve only files extracted from the requested archive."""

from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from threading import Thread
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from zipfile import ZipFile
from hashlib import sha256
from PIL import Image, ImageStat
from io import BytesIO
import base64, json

ev = Path("v4-evidence")
ev.mkdir(exist_ok=True)
package = Path("preview/arena-pulse-v4.zip")
result = {
    "zipBytes": package.stat().st_size,
    "sha256": sha256(package.read_bytes()).hexdigest(),
    "layouts": {},
    "gl": [],
    "performance": {},
    "issues": [],
}
issues = result["issues"]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "public, max-age=3600")
        super().end_headers()


def save():
    (ev / "audit.json").write_text(json.dumps(result, indent=2) + "\n")


def observe(page):
    page.on(
        "request",
        lambda req: (
            issues.append(req.url)
            if req.url.startswith(("http:", "https:"))
            and (
                not req.url.startswith(origin)
                or "/api/" in req.url
                or req.method != "GET"
            )
            else None
        ),
    )
    page.on(
        "response",
        lambda res: issues.append([res.status, res.url]) if res.status >= 400 else None,
    )
    page.on("pageerror", lambda e: issues.append(str(e)))
    page.set_default_timeout(12000)


def ready(page):
    page.wait_for_function("document.body?.dataset.ready==='yes'")
    page.evaluate(
        """async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images,i=>i.decode()));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))}"""
    )
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
        page.evaluate(
            "[innerWidth,document.documentElement.scrollWidth,window.lastShot]"
        )
    )
    return page.evaluate("window.lastShot")


def click(page, k, v, visible=False):
    sel = f'button[data-key="{k}"][data-value="{v}"]'
    if visible:
        page.locator(sel).first.click()
    else:
        page.locator(sel).first.evaluate("el=>el.click()")
    shot = ready(page)
    assert (shot["flow"] if k == "flow" else shot["config"][k]) == v, shot
    return shot


def get_image(page):
    data = page.locator("#shot canvas").evaluate('e=>e.toDataURL().split(",")[1]')
    im = Image.open(BytesIO(base64.b64decode(data))).convert("RGB")
    assert im.size == (1600, 900) and max(ImageStat.Stat(im).stddev) > 17
    return im


def memory(client):
    client.send("HeapProfiler.collectGarbage")
    return round(client.send("Runtime.getHeapUsage")["usedSize"] / 1024)


def loadstats(pg):
    return pg.evaluate(
        """()=>{let rows=performance.getEntriesByType('resource');return {untilNextPaintMs:Math.round(performance.now()),transferBytes:rows.reduce((v,r)=>v+r.transferSize,performance.getEntriesByType('navigation')[0].transferSize),resources:rows.map(r=>r.name.split('/').pop()),...lastShot}}"""
    )


def main(browser):
    result["chromium"] = browser.version
    for width in [320, 390, 430, 1440]:
        mobile = width != 1440
        size = {"width": width, "height": 844 if mobile else 1000}
        pg = browser.new_page(viewport=size, has_touch=mobile, is_mobile=mobile)
        observe(pg)
        pg.goto(origin)
        ready(pg)
        assert (
            pg.evaluate(
                "performance.getEntriesByName(location.origin+'/engine.js').length"
            )
            == 0
        )
        pg.screenshot(path=ev / f"lab-{width}.jpg", quality=89, full_page=True)
        for i in [1, 2, 0]:
            click(pg, "a", i, True)
        for i in [0, 2, 1]:
            click(pg, "v", i, True)
        for i in [25, 50, 75, 100]:
            click(pg, "f", i, True)
        for i in [0, 1, 2]:
            click(pg, "p", i, True)
        for k in ["b", "e"]:
            for i in [1, 0]:
                click(pg, k, i, True)
        for i in [1, 2, 3, 4, 0]:
            item = click(pg, "flow", i, True)
            if i == 1:
                pg.select_option("[data-pick=v]", "0")
                assert ready(pg)["config"]["v"] == 0
                pg.select_option("[data-pick=tier]", "1")
                small = ready(pg)["config"]
                assert small["v"] == 0 and small["p"] == 2
                pg.select_option("[data-pick=tier]", "4")
                pg.select_option("[data-pick=p]", "0")
                assert ready(pg)["config"]["p"] == 0
            if i in [2, 3, 4]:
                assert item["config"]["f"] == 85
                assert not pg.locator(".ppw-results details").count()
            if width == 390 and i:
                pg.screenshot(path=ev / f"fixture-{i}.jpg", quality=89, full_page=True)
            if i == 3:
                pg.click("#report")
                ready(pg)
                assert "Styles Clash" in pg.locator(".ppw-results").inner_text()
                if width == 390:
                    pg.screenshot(path=ev / "report.jpg", quality=88, full_page=True)
                pg.click("#report")
        pg.click("#motionToggle")
        assert not pg.locator(".playing").count()
        pg.click("#zoom")
        pg.click("#actual")
        assert pg.locator("dialog canvas").evaluate("e=>e.clientWidth") == 1600
        pg.click("#close")
        if width == 390:
            for key in ["pair", "crowds"]:
                pg.click("#" + key)
                pg.wait_for_function(
                    'document.querySelectorAll("dialog canvas").length===2'
                )
                pg.click("#close")
        result["layouts"][width] = "passed"
        pg.close()
        print("layout", width, flush=True)
        if width not in (390, 1440):
            continue
        result["performance"][width] = []
        for method in [0, 1, 2, 3]:
            pg = browser.new_page(viewport=size, has_touch=mobile, is_mobile=mobile)
            observe(pg)
            client = pg.context.new_cdp_session(pg)
            pg.goto(origin + "?m=" + str(method))
            ready(pg)
            cold = loadstats(pg)
            assert "fallback" not in cold and cold["config"]["m"] == method
            pg.reload()
            ready(pg)
            warm = loadstats(pg)
            if method == 3:
                result.setdefault("motion", {})[width] = pg.evaluate("""async()=>{
     const a=performance.now(),frames=[]
     let previous=a
     do{
      await new Promise(resolve=>requestAnimationFrame(resolve))
      const now=performance.now()
      frames.push(now-previous);previous=now
     }while(previous-a<2000)
     return {callbacks:frames.length,duration:previous-a,moreThan33ms:frames.filter(t=>t>33.4).length,animations:document.getAnimations().length}
    }""")
            heap = [memory(client)]
            durations = []
            for a in [1, 2, 0]:
                sample = click(pg, "a", a)
                assert "fallback" not in sample
                durations.append(round(sample["elapsed"], 1))
                if width == 1440:
                    im = get_image(pg)
                    filename = ev / f"hero-{method}-{a}.webp"
                    if method == 0 and filename.exists():
                        import PIL.ImageChops

                        diff = PIL.ImageChops.difference(
                            im, Image.open(filename).convert("RGB")
                        )
                        assert max(ImageStat.Stat(diff).mean) < 4
                    else:
                        im.save(filename, quality=92)
                    if a == 0 and method < 2:
                        im.crop((0, 0, 1600, 380)).save(
                            ev / f"crowd-{method}.webp", quality=95
                        )
            heap.append(memory(client))
            result["performance"][width].append(
                dict(cold=cold, warm=warm, switch_ms=durations, heapKiB=heap)
            )
            pg.close()
            save()
            print("load", width, method, cold["untilNextPaintMs"], flush=True)
    pg = browser.new_page(
        viewport={"width": 390, "height": 844}, reduced_motion="reduce"
    )
    observe(pg)
    pg.goto(origin)
    ready(pg)
    assert not pg.locator(".playing").count()
    client = pg.context.new_cdp_session(pg)
    result["memoryKiB"] = [memory(client)]
    result["seatChecks"] = 0
    for v in range(3):
        click(pg, "v", v)
        for a in range(3):
            click(pg, "a", a)
            hashes = set()
            for f in [25, 50, 75, 100]:
                shot = click(pg, "f", f)
                hashes.add(
                    pg.locator("#shot canvas").evaluate(
                        'e=>e.toDataURL("image/webp",0.65).length'
                    )
                )
                result["seatChecks"] += 1
                if v == 1 and a == 0:
                    get_image(pg).save(ev / f"house-{f}.webp", quality=88)
            assert len(hashes) == 4
            if v == 1:
                for p in [0, 1, 2]:
                    click(pg, "p", p)
                    if a == 2:
                        get_image(pg).save(ev / f"production-{p}.webp", quality=87)
                for b in range(2):
                    click(pg, "b", b)
                    for e in range(2):
                        click(pg, "e", e)
                        if a == 2 and e == 0 and b == 1:
                            get_image(pg).save(ev / "weekly.webp", quality=87)
                click(pg, "b", 0)
            if v != 1:
                get_image(pg).save(ev / f"venue-{v}-{a}.webp", quality=85)
        result["memoryKiB"].append(memory(client))
    print("attendance passed", flush=True)
    for m in [0, 2]:
        click(pg, "m", m)
        for v in [0, 1, 2]:
            click(pg, "v", v)
            for a in [0, 1, 2]:
                shot = click(pg, "a", a)
                assert "draw" in shot, shot
                result["gl"].append(shot)
                if a == 2 and m == 2:
                    for p in [0, 1, 2]:
                        assert "draw" in click(pg, "p", p)
                get_image(pg)
            result["memoryKiB"].append(memory(client))
            print("WebGL", m, v, flush=True)
    click(pg, "m", 3)
    result["memoryKiB"].append(memory(client))
    result["repeatKiB"] = []
    for i in range(12):
        click(pg, "a", i % 3)
        result["repeatKiB"].append(memory(client))
    for version in ["v3/v1/", "v3/v2/", "v3/"]:
        pg.goto(origin + version)
        pg.wait_for_timeout(500)
        assert len(pg.locator("body").inner_text()) > 90, version
        print("archive", version, pg.title(), flush=True)
    pg.close()
    pg = browser.new_page(reduced_motion="reduce")
    observe(pg)
    pg.add_init_script(
        """const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return t.includes('webgl')?null:orig.call(this,t,...args)}"""
    )
    pg.goto(origin)
    ready(pg)
    assert "archive" in click(pg, "m", 0)
    get_image(pg)
    click(pg, "f", 50)
    for m in [0, 2]:
        assert "fallback" in click(pg, "m", m)
        get_image(pg)
    result.update(fallback=True, reducedMotion=True, archives=True)
    pg.close()
    assert not issues, issues


with TemporaryDirectory(dir="dist") as folder:
    with ZipFile(package) as z:
        assert "index.html" in z.namelist() and z.testzip() is None
        with ZipFile("preview/arena-pulse-v3.zip") as old:
            for k in old.namelist():
                if not k.endswith("/"):
                    assert z.read("v3/" + k) == old.read(k)
        z.extractall(folder)
        result["assets"] = {
            p.name: p.stat().st_size for p in sorted((Path(folder) / "art").iterdir())
        }
    http = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=folder))
    origin = f"http://127.0.0.1:{http.server_port}/"
    Thread(target=http.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(
                executable_path="/usr/bin/chromium",
                args=["--no-sandbox", "--enable-unsafe-swiftshader"],
            )
            main(b)
            b.close()
    finally:
        save()
        http.shutdown()
print("PASS", result["sha256"])
