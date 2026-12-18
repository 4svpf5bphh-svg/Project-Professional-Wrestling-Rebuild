"""Run against a fresh extraction only. No live game, database or external page."""

import base64
import json
import statistics
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

ev = Path("v6-evidence")
package = Path("preview/arena-pulse-v6.zip")
errors = []
result = {
    "bytes": package.stat().st_size,
    "sha256": sha256(package.read_bytes()).hexdigest(),
    "layouts": {},
    "issues": errors,
}
images = json.loads((Path("v5-evidence/portraits.json")).read_text())


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "public, max-age=3600")
        super().end_headers()


def browser_page(browser, width, reduce=False):
    pg = browser.new_page(
        viewport={"width": width, "height": 844 if width < 700 else 1000},
        device_scale_factor=2 if width < 700 else 1,
        is_mobile=width < 700,
        has_touch=width < 700,
        reduced_motion="reduce" if reduce else "no-preference",
    )
    pg.set_default_timeout(6000)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on(
        "request",
        lambda q: (
            errors.append(q.url)
            if not q.url.startswith(origin) or q.method != "GET" or "/api/" in q.url
            else None
        ),
    )
    pg.on(
        "response",
        lambda r: errors.append(str(r.status) + r.url) if r.status >= 400 else None,
    )
    pg.on(
        "console", lambda c: errors.append(c.text[:180]) if c.type == "error" else None
    )
    return pg


def fit(pg):
    assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), pg.evaluate(
        "[innerWidth,document.documentElement.scrollWidth,location.hash]"
    )


def ready(pg):
    pg.wait_for_selector(".frame[aria-busy=false] canvas")
    fit(pg)


def tap(pg, text):
    pg.get_by_role("button", name=text, exact=True).first.click()


def pick(pg, index, n):
    pg.locator("select").nth(index).select_option(index=n)
    ready(pg)


def grab(pg, selector):
    raw = pg.locator(selector).first.evaluate('c=>c.toDataURL().split(",")[1]')
    im = Image.open(BytesIO(base64.b64decode(raw))).convert("RGB")
    assert im.size == (1600, 900) and max(ImageStat.Stat(im).stddev) > 16
    return im


def capture(pg, name, loc=None):
    pg.evaluate("document.fonts.ready")
    pg.wait_for_timeout(330)
    fit(pg)
    if loc:
        pg.locator(loc).first.screenshot(path=ev / (name + ".jpg"), quality=92)
    else:
        pg.screenshot(
            path=ev / (name + ".jpg"), full_page=True, quality=90, scale="css"
        )


def metrics(pg):
    return pg.evaluate(
        """async()=>{await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));const rows=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')];return {toFrameMs:Math.round(performance.now()),transfer:rows.reduce((sum,r)=>sum+r.transferSize,0),assets:rows.map(r=>r.name.split('/').pop())}}"""
    )


def start(pg):
    tap(pg, "Start show")
    pg.wait_for_selector(".cinematic.rolling canvas")
    assert "in attendance" in pg.locator(".cinematic").inner_text()
    assert not pg.locator(".bill,.decision").count()
    fit(pg)
    tap(pg, "Continue")


def performance(browser, w):
    pg = browser_page(browser, w)
    # Account for native image dimensions separately from the JS heap.
    pg.add_init_script("""window.decoded=new Map();const decode=Image.prototype.decode;
    Image.prototype.decode=async function(){await decode.call(this);window.decoded.set(this.src,this.naturalWidth*this.naturalHeight*4)}""")
    pg.goto(origin, wait_until="domcontentloaded")
    pg.wait_for_selector(".intro canvas")
    data = {"cold": metrics(pg)}
    data["cold"]["decodedRGBABytes"] = pg.evaluate(
        "[...decoded.values()].reduce((a,b)=>a+b,0)"
    )
    pg.reload(wait_until="domcontentloaded")
    pg.wait_for_selector(".intro canvas")
    data["warm"] = metrics(pg)
    client = pg.context.new_cdp_session(pg)

    def memory():
        client.send("HeapProfiler.collectGarbage")
        return round(client.send("Runtime.getHeapUsage")["usedSize"] / 1024)

    data["initialHeapKiB"] = memory()
    start(pg)
    pg.wait_for_selector(".bill canvas")
    pg.wait_for_timeout(750)
    data["meterFrames"] = pg.evaluate("""async()=>{
    const dt=[]
    document.querySelector('.primary').click()
    const start=performance.now()
    let last=start
    while(last-start<2050){
    await new Promise(ok=>requestAnimationFrame(ok))
    const now=performance.now();dt.push(now-last);last=now
    }
    dt.sort((a,b)=>a-b)
    return {frames:dt.length,over33ms:dt.filter(x=>x>33.4).length,p95ms:Math.round(dt[Math.floor(.95*dt.length)]*10)/10}
    }""")
    tap(pg, "Complete results")
    pg.wait_for_selector(".segment:last-of-type canvas")
    pg.wait_for_timeout(550)
    data["fullPPVTransfer"] = metrics(pg)["transfer"]
    data["fullHeapKiB"] = memory()
    pg.goto(origin + "#book")
    ready(pg)
    data["changesMs"] = pg.evaluate("""async()=>{
 const times=[]
 for(let i=0;i<15;i++){
 const start=performance.now()
 document.querySelectorAll(".cameras button")[(i+1)%3].click()
 do {await new Promise(ok=>requestAnimationFrame(ok))}while(document.querySelector('.frame').ariaBusy==='true')
 await new Promise(ok=>requestAnimationFrame(ok))
 times.push(Math.round(performance.now()-start))
 }
 return times
 }""")
    data["medianMs"] = statistics.median(data["changesMs"])
    data["afterHeapKiB"] = memory()
    pg.close()
    return data


def forward(pg):
    pg.locator(".primary").first.click()


def journey(browser, w):
    print("Testing", w, flush=True)
    pg = browser_page(browser, w, w == 320)
    pg.goto(origin)
    pg.wait_for_selector(".intro canvas")
    fit(pg)
    capture(pg, f"opening-{w}")
    for route, src in [("watch", "v5/show.json"), ("weekly", "weekly.json")]:
        show = json.loads((root / src).read_text())
        if route == "weekly":
            pg.goto(origin + "#weekly")
            assert not pg.locator(".intro,details.titles").count()
            pg.wait_for_selector(".ppw-tv-frame")
            if w == 390:
                capture(pg, "package")
            fit(pg)
        start(pg)
        for i, e in enumerate(show["entries"]):
            id = f"{route}-{i + 1}"
            pg.wait_for_selector(".bill canvas")
            fit(pg)
            assert (
                pg.locator(
                    ".decision,.ppw-pulse-winner,.moment,.meter,.ppw-ringside-slot,[data-winner]"
                ).count()
                == 0
            )
            pg.wait_for_function(
                """()=>{const cards=[...document.querySelectorAll('.bill img')];return cards.length&&cards.every(c=>c.naturalWidth===480&&c.naturalHeight===624)}"""
            )
            assert pg.locator(".bill img").evaluate_all(
                """cards=>cards.every(c=>getComputedStyle(c).objectFit==='contain' && c.width>=44 && c.getBoundingClientRect().right<=innerWidth+1)"""
            ), id
            if w == 390 and id in ["watch-4", "weekly-2", "watch-7"]:
                capture(pg, "upcoming-" + id)
            forward(pg)
            if id in ("watch-4", "watch-6"):
                assert pg.locator(".bill img").evaluate_all(
                    "imgs=>new Set(imgs.map(i=>Math.round(i.getBoundingClientRect().top))).size===1"
                )
            assert pg.locator(".ppw-ringside-slot").text_content() == e["summary"], (
                id,
                pg.locator(".ppw-ringside-slot").text_content(),
                e["summary"],
            )
            assert pg.locator(".ppw-result-story img").count() == 0
            assert (
                pg.locator(".number").text_content()
                == str(e["crowdResponse"]) + " / 100"
            )
            title = e.get("fallout", {}).get("title", {}) or {}
            if title.get("changed"):
                assert title["winnerName"] in pg.locator(".title-win").text_content()
                if w != 320:
                    pg.wait_for_selector(".moment img")
                    assert (
                        "tag.webp" if route == "weekly" else "world.webp"
                    ) in pg.locator(".moment img").get_attribute("src")
                    if w == 390:
                        pg.wait_for_timeout(1530)
                        capture(pg, "belt-" + route)
                        if route == "watch":
                            pg.wait_for_selector(".moment", state="detached")
                        else:
                            tap(pg, "Skip")
                    elif w == 430:
                        pg.keyboard.press("Escape")
                    else:
                        tap(pg, "Skip")
            assert not pg.locator(".moment").count()
            if w == 320:
                assert not pg.locator(".charging,.hit").count()
            if w == 390 and i == 0:
                pg.wait_for_selector(".charging")
                capture(pg, "filling-" + route)
                pg.wait_for_selector(".hit .reaction")
                assert (
                    abs(
                        pg.locator(".rail i").evaluate(
                            "x=>x.getBoundingClientRect().width/x.offsetWidth"
                        )
                        - e["crowdResponse"] / 100
                    )
                    < 0.01
                )
            if (
                (w == 390 and id in ["watch-1", "watch-3", "watch-7", "weekly-4"])
                or (w == 320 and id in ["watch-4", "watch-6", "weekly-3", "weekly-5"])
                or (w == 1440 and id == "watch-6")
            ):
                if w != 320:
                    pg.wait_for_selector(".hit")
                capture(pg, f"{id}-{w}")
            fit(pg)
            if i == 0 or title.get("changed"):
                pg.reload()
                pg.wait_for_selector(".bill canvas")
                assert not pg.locator(".charging,.hit,.moment,.premiere").count()
                assert pg.locator(".ppw-ringside-slot").text_content() == e["summary"]
            forward(pg)
        pg.wait_for_function(
            'n=>document.querySelectorAll(".bill canvas").length===n',
            arg=len(show["entries"]),
        )
        assert not pg.locator(".charging,.premiere,.moment").count()
        assert pg.locator(".ppw-ringside-slot").all_text_contents() == [
            e["summary"] for e in show["entries"]
        ]
        fit(pg)
    pg.goto(origin + "#reactions")
    pg.wait_for_selector(".example")
    assert pg.locator(".reaction").all_text_contents() == [
        "STFU!",
        "WHAT?!",
        "WEAK POP",
        "GOOD POP",
        "HOT!",
        "MASSIVE POP!",
        "MEGA POP!",
        "NUCLEAR HEAT!",
    ]
    if w in [320, 390]:
        capture(pg, f"reactions-{w}")
    for b in pg.locator(".example button").all():
        b.click()
    if w == 320:
        assert not pg.locator(".charging").count()
    else:
        pg.wait_for_selector(".charging", state="detached")
    pg.goto(origin + "#house")
    ready(pg)
    if w in [390, 1440]:
        capture(pg, f"house-{w}")
    tap(pg, "Inferno Red")
    ready(pg)
    tap(pg, "Revert")
    ready(pg)
    assert pg.locator(".preset strong").text_content() == "Prestige Gold"
    name = "West Coast International Professional Wrestling Alliance"
    pg.locator("input").fill(name)
    tap(pg, "Emerald Green")
    pick(pg, 1, 5)
    pick(pg, 2, 3)
    pick(pg, 3, 6)
    pick(pg, 4, 2)
    tap(pg, "Save appearance")
    pg.reload()
    ready(pg)
    assert pg.locator("input").input_value() == name
    pg.goto(origin + "#book")
    ready(pg)
    pg.locator("input").fill(
        "The Greatest Professional Wrestling Super Show of the Age"
    )
    ready(pg)
    tap(pg, "Entrance")
    ready(pg)
    if w in (320, 430):
        capture(pg, f"planner-{w}")
    pg.goto(origin + "#watch-demo")
    pg.wait_for_selector(".intro canvas")
    assert name in pg.locator(".intro").text_content()
    start(pg)
    pg.wait_for_selector(".bill canvas")
    fit(pg)
    pg.goto(origin + "#tapes")
    pg.wait_for_selector(".tape")
    assert "Crown Pro" in pg.locator(".tape").first.text_content()
    pg.goto(origin + "#watch")
    pg.wait_for_selector(".summary")
    tap(pg, "Replay")
    pg.wait_for_selector(".intro canvas")
    assert "Crown Pro" in pg.locator(".intro").text_content()
    for key, selector in [
        ("poster", ".ppw-event-poster img"),
        ("custom", ".custom-art"),
        ("skin", ".ppw-results-edition"),
    ]:
        pg.goto(origin + "#watch-" + key)
        pg.wait_for_selector(selector)
        if key != "skin":
            pg.wait_for_function(
                "s=>document.querySelector(s).naturalWidth>0", arg=selector
            )
        fit(pg)
        if w == 390:
            capture(pg, key)
        if key == "poster" and w == 390:
            tap(pg, "Start show")
            pg.wait_for_selector(".cinematic canvas")
            pg.wait_for_timeout(2100)
            capture(pg, "cinematic")
            pg.wait_for_selector(".bill canvas", timeout=9000)
        else:
            start(pg)
    result["layouts"][w] = dict(ppv=7, tv=5, examples=8, reduce=w == 320)
    pg.close()


def matrix(browser):
    pg = browser_page(browser, 1440)
    pg.goto(origin + "#book")
    ready(pg)
    hashes = set()
    for v in range(6):
        pick(pg, 0, v)
        for p in range(3):
            pick(pg, 1, p)
            for angle in ("Entrance", "Ringside", "Hardcam"):
                tap(pg, angle)
                ready(pg)
                digest = pg.locator(".frame canvas").evaluate("""canvas=>{
                const c=document.createElement('canvas')
                c.width=160;c.height=90
                const g=c.getContext('2d')
                g.drawImage(canvas,0,0,160,90)
                return c.toDataURL()
                }""")
                hashes.add(sha256(digest.encode()).hexdigest())
    assert len(hashes) == 54, len(hashes)
    pick(pg, 0, 1)
    for n in range(6):
        pick(pg, 2, n)
        grab(pg, ".frame canvas")
    costs = []
    for n in range(5):
        pick(pg, 3, n)
        costs.append(pg.locator(".estimate strong").text_content())
    assert len(set(costs)) == 5
    pg.goto(origin + "#house")
    ready(pg)
    for i in range(8):
        pg.locator(".swatch").nth(i).click()
        ready(pg)
    pg.goto(origin + "v5/")
    ready(pg)
    result["matrix"] = {
        "distinctVenueProductionCamera": len(hashes),
        "projections": 6,
        "tierExamples": costs,
        "presets": 8,
    }
    pg.close()


def failure(browser):
    pg = browser.new_page(viewport={"width": 320, "height": 800})
    pg.set_default_timeout(5000)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.route("**/*.webp", lambda r: r.abort())
    pg.goto(origin + "#watch-full")
    pg.wait_for_selector(".missing-belt")
    pg.wait_for_selector(".bill.no-art")
    assert pg.locator(".ppw-ringside-slot").count() == 7
    assert pg.locator(".ppw-result-photo-fallback").first.is_visible()
    fit(pg)
    pg.goto(origin + "#house")
    pg.get_by_text("Reload arena").wait_for()
    pg.unroute("**/*.webp")
    tap(pg, "Reload arena")
    ready(pg)
    result["offlineFailures"] = (
        "WebP blocked: text, initials, belt fallback, preview retry"
    )
    pg.close()


with TemporaryDirectory() as tmp:
    root = Path(tmp)
    with ZipFile(package) as archive:
        assert archive.testzip() is None
        archive.extractall(root)
    assert (root / "index.html").exists()
    with ZipFile("preview/arena-pulse-v5.zip") as historical:
        for old in historical.namelist():
            if not old.endswith("/"):
                assert (root / "v5" / old).read_bytes() == historical.read(old)
    for plate in (root / "v5/art").glob("*"):
        with Image.open(plate) as im:
            assert im.size == (1600, 900)
            im.load()
    for old in ["v4", "v4/v3", "v4/v3/v2", "v4/v3/v1"]:
        assert (root / "v5" / old / "index.html").is_file()
    for _, path, digest in images.values():
        assert (
            sha256((root / ("v5/v4/v3/media" + path)).read_bytes()).hexdigest()
            == digest
        )
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=tmp))
    origin = f"http://127.0.0.1:{server.server_port}/"
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path="/usr/bin/chromium", args=["--no-sandbox"]
        )
        result["chromium"] = browser.version
        result["performance"] = {w: performance(browser, w) for w in [390, 1440]}
        for w in [320, 390, 430, 1440]:
            journey(browser, w)
        matrix(browser)
        failure(browser)
        browser.close()
    server.shutdown()
    assert not errors, errors[:6]
    (ev / "audit.json").write_text(json.dumps(result, indent=2) + "\n")
    print("PASS", result["sha256"])
