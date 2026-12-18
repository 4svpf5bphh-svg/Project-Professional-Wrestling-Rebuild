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

ev = Path("v5-evidence")
package = Path("preview/arena-pulse-v5.zip")
errors = []
result = {
    "bytes": package.stat().st_size,
    "sha256": sha256(package.read_bytes()).hexdigest(),
    "layouts": {},
    "issues": errors,
}
images = json.loads((ev / "portraits.json").read_text())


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


def performance(browser, w):
    pg = browser_page(browser, w)
    # Account for native image dimensions separately from the JS heap.
    pg.add_init_script("""window.decoded=new Map();const decode=Image.prototype.decode;
    Image.prototype.decode=async function(){await decode.call(this);window.decoded.set(this.src,this.naturalWidth*this.naturalHeight*4)}""")
    pg.goto(origin, wait_until="domcontentloaded")
    ready(pg)
    data = {"cold": metrics(pg)}
    data["cold"]["decodedRGBABytes"] = pg.evaluate(
        "[...decoded.values()].reduce((a,b)=>a+b,0)"
    )
    pg.reload(wait_until="domcontentloaded")
    ready(pg)
    data["warm"] = metrics(pg)
    client = pg.context.new_cdp_session(pg)

    def memory():
        client.send("HeapProfiler.collectGarbage")
        return round(client.send("Runtime.getHeapUsage")["usedSize"] / 1024)

    data["initialHeapKiB"] = memory()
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


def journeys(browser, w, show):
    print("Journey", w, flush=True)
    pg = browser_page(browser, w, w == 320)
    pg.goto(origin)
    ready(pg)
    if w == 390 or w == 1440:
        capture(pg, "studio-" + str(w))
    tap(pg, "Full size")
    pg.wait_for_selector("dialog canvas")
    tap(pg, "Close ×")
    pick(pg, 0, 3)
    assert len(pg.locator("input").first.input_value()) == 56
    for a in ["Entrance", "Ringside", "Hardcam"]:
        tap(pg, a)
        ready(pg)
    if w in (320, 390):
        capture(pg, "long-" + str(w))
    pick(pg, 0, 0)
    tap(pg, "Emerald Green")
    ready(pg)
    pg.goto(origin + "#planner")
    ready(pg)
    pick(pg, 0, 1)
    pick(pg, 1, 0)
    pick(pg, 2, 2)
    assert "Crown Live" in pg.locator(".viewer").text_content()
    pg.locator("summary").click()
    tap(pg, "Prestige Gold")
    ready(pg)
    if w == 390:
        capture(pg, "planner-390")
    pick(pg, 1, 2)
    pick(pg, 2, 0)
    pick(pg, 3, 4)
    pg.goto(origin + "#watch")
    pg.wait_for_selector(".intro canvas")
    if w == 390:
        capture(pg, "opening-390")
    tap(pg, "Skip introduction")
    pg.wait_for_selector(".ppw-ringside-slot")
    tap(pg, "Replay")
    tap(pg, "Start show")
    for j, entry in enumerate(show["entries"]):
        pg.wait_for_selector('[data-slot="card-' + str(j) + '"]')
        match = entry["type"] == "MATCH"
        original_card = pg.locator(".segment").element_handle()
        before = pg.locator(".segment").inner_text()
        assert (
            entry["summary"] not in before
            and not pg.locator(
                "[data-winner],.score,.decision,.ppw-pulse-winner,.ppw-ringside-slot"
            ).count()
        ), before
        if match:
            pg.wait_for_selector(".bill canvas")
            assert (
                "NEW CHAMPION" not in before.upper() and "WINNER" not in before.upper()
            )
        if j == 6 and w == 390:
            capture(pg, "main-before")
        fit(pg)
        tap(pg, "Reveal result" if match else "Reveal segment")
        assert pg.locator(".ppw-ringside-slot").text_content() == entry["summary"]
        assert original_card.evaluate("el=>el.isConnected")
        assert pg.locator(".ppw-result-story img").count() == 0
        if match:
            pg.wait_for_selector(".bill canvas")
            crew = entry["matchContext"]
            names = [n for side in crew["sides"] for n in side]
            portraits = pg.locator(".segment img")
            assert portraits.count() == len(names)
            for k, n in enumerate(names):
                node = portraits.nth(k)
                node.evaluate("async i=>await i.decode()")
                assert node.get_attribute("src") == "v4/v3/media" + images[n][1]
                assert node.evaluate(
                    'i=>i.naturalWidth===480 && i.naturalHeight===624 && getComputedStyle(i).objectFit==="contain"'
                )
            assert (
                pg.locator(
                    "[data-winner=true] .ppw-result-competitor-name"
                ).all_text_contents()
                == crew["winnerNames"]
            )
            assert (
                str(entry["fallout"]["actualMinutes"]) + " min"
                in pg.locator(".score").inner_text()
            )
        if w == 320:
            assert pg.evaluate("document.getAnimations().length===0")
        if w == 390:
            capture(pg, "segment-" + str(j + 1))
        if j == 6:
            capture(pg, "championship-" + str(w))
        fit(pg)
        if j == 2:
            tap(pg, "Previous")
            tap(pg, "Next")
            assert pg.locator(".ppw-ringside-slot").text_content() == entry["summary"]
        tap(pg, "Show summary" if j == 6 else "Reveal next segment")
    pg.wait_for_selector(".summary")
    assert (
        pg.locator(".segment").count() == 7 and pg.locator(".segment img").count() == 11
    )
    assert "AJ Styles" in pg.locator(".summary").inner_text()
    if w == 390:
        capture(pg, "summary-390", ".summary")
    pg.reload()
    pg.wait_for_selector(".summary")
    pg.locator(".ppw-v22-ringside-archive").click()
    pg.wait_for_selector(".tape")
    assert "Prestige Gold" in pg.locator(".tape").inner_text()
    pg.locator(".complete").click()
    pg.wait_for_selector(".summary")
    tap(pg, "Replay")
    tap(pg, "Complete results")
    pg.wait_for_selector(".summary")
    if w == 390:
        pg.goto(origin + "#original")
        pg.wait_for_selector(".ppw-result-entry")
        original = pg.locator(".ppw-result-entry").last
        original.scroll_into_view_if_needed()
        original.screenshot(path=ev / "game-report.jpg", quality=94)
        for i, e in enumerate(show["entries"]):
            assert (
                pg.locator(".ppw-ringside-slot").nth(i).text_content() == e["summary"]
            )
    pg.goto(origin + "#studio")
    ready(pg)
    pick(pg, 0, 2)
    pg.goto(origin + "#tapes")
    pg.wait_for_selector(".tape")
    assert "Chaotic Wrestling Alliance" in pg.locator(".tape").inner_text()
    pg.close()
    for view in ["public", "ai"]:
        pg = browser_page(browser, w)
        pg.goto(origin + "#" + view)
        pg.wait_for_selector(".ppw-public-result")
        assert not pg.locator("canvas,.ppw-ringside-slot,.swatch").count()
        assert pg.locator(".ppw-public-result").count() == 7
        urls = pg.evaluate('performance.getEntriesByType("resource").map(x=>x.name)')
        assert not any(
            "/art/" in u or "/show.json" in u or "portrait.webp" in u for u in urls
        ), urls
        fit(pg)
        pg.close()
    result["layouts"][w] = (
        "studio, long name, planner, reveal ×7, previous, replay, complete, archive, AI and public passed"
    )


def matrix(browser):
    pg = browser_page(browser, 390, True)
    pg.goto(origin)
    ready(pg)
    print("Rendering matrix", flush=True)
    # Use real controls. Sample the projected lettering on the plane, away from steps and borders.
    result["aprons"] = pg.evaluate("""async()=>{
 const sync=async()=>{while(document.querySelector(".frame").getAttribute("aria-busy")==="true")await new Promise(ok=>setTimeout(ok,3))}
 const pick=async(k,i)=>{const s=document.querySelectorAll('select')[k];s.selectedIndex=i;s.dispatchEvent(new Event('change'));await sync()}
 let total=0,min=1
 for(const name of [2,3]){
 await pick(0,name)
 for(let v=0;v<6;v++){
 await pick(1,v)
 for(let a=0;a<2;a++){
 document.querySelectorAll('.cameras button')[a].click();await sync()
 for(let p=0;p<3;p++){
 await pick(2,p)
 for(const swatch of document.querySelectorAll('.swatch')){
 swatch.click();await sync()
 const c=document.querySelector(".frame canvas")
 if(!c)throw Error("No rendered surface")
 const pixels=c.getContext("2d").getImageData(...(a?[902,676,380,93]:[550,690,490,84])).data
 let n=0;for(let k=0;k<pixels.length;k+=4)if(pixels[k]>140&&pixels[k+1]>140&&pixels[k+2]>140)n++
 min=Math.min(min,n*4/pixels.length);total++
 }
 }
 }
 }
 }
 return {total,minLightFraction:min}
 }""")
    assert (
        result["aprons"]["total"] == 576 and result["aprons"]["minLightFraction"] > 0.04
    ), result["aprons"]
    pick(pg, 0, 0)
    pick(pg, 1, 1)
    pick(pg, 2, 2)
    for a in range(3):
        pg.locator(".cameras button").nth(a).click()
        ready(pg)
        grab(pg, ".frame canvas").save(ev / f"meridian-{a}.webp", quality=95)
    for v in range(6):
        pick(pg, 1, v)
        for a in range(3):
            pg.locator(".cameras button").nth(a).click()
            ready(pg)
            checks = set()
            for f in range(6):
                pick(pg, 3, f)
                fingerprint = pg.locator(".frame canvas").evaluate(
                    'c=>c.toDataURL("image/jpeg",.5).length'
                )
                checks.add(fingerprint)
                if a == 0 and (f == 5 or v == 1 and f in [0, 1, 3]):
                    grab(pg, ".frame canvas").resize((800, 450)).save(
                        ev / f"house-{v}-{f}.webp", quality=90
                    )
            assert len(checks) == 6, (v, a, checks)
    result["attendanceFrames"] = 108
    pick(pg, 1, 1)
    for i in range(8):
        pick(pg, 0, [0, 1, 0, 3, 2, 2, 1, 0][i % 8])
        pg.locator(".swatch").nth(i).click()
        ready(pg)
        for a in [0, 2]:
            pg.locator(".cameras button").nth(a).click()
            ready(pg)
            grab(pg, ".frame canvas").resize((800, 450)).save(
                ev / f"colour-{i}-{a}.webp", quality=92
            )
    pg.locator("input").nth(1).fill("Evening Showcase")
    ready(pg)
    one = grab(pg, ".frame canvas").tobytes()
    pg.locator("input").nth(1).fill("Crown Live")
    ready(pg)
    assert one != grab(pg, ".frame canvas").tobytes()
    pg.locator("input").first.fill("A Custom Wrestling Company")
    pg.locator(".swatch").nth(1).click()
    ready(pg)
    assert "Inferno Red" in pg.locator(".palette").inner_text()
    assert "A Custom Wrestling Company" in pg.locator(".frame canvas").get_attribute(
        "aria-label"
    )
    pg.goto(origin + "v4/?m=3&v=1&a=0&p=2&f=100")
    pg.wait_for_function('document.body.dataset.ready==="yes"')
    grab(pg, "#shot canvas").save(ev / "v4-hardcam.webp", quality=94)
    pg.close()


with TemporaryDirectory() as tmp:
    root = Path(tmp)
    with ZipFile(package) as archive:
        assert archive.testzip() is None
        archive.extractall(root)
    assert (root / "index.html").exists()
    with ZipFile("preview/arena-pulse-v4.zip") as historical:
        for old in historical.namelist():
            if not old.endswith("/"):
                assert (root / "v4" / old).read_bytes() == historical.read(old)
    for plate in (root / "art").glob("*"):
        with Image.open(plate) as im:
            assert im.size == (1600, 900)
            im.load()
    for old in ["v4", "v4/v3", "v4/v3/v2", "v4/v3/v1"]:
        assert (root / old / "index.html").is_file()
    for _, path, digest in images.values():
        assert (
            sha256((root / ("v4/v3/media" + path)).read_bytes()).hexdigest() == digest
        )
    show = json.loads((root / "show.json").read_text())
    assert not set(json.loads((root / "public.json").read_text())).intersection(
        {"economics", "notes", "booking", "matchContext"}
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
            journeys(browser, w, show)
        matrix(browser)
        browser.close()
    server.shutdown()
    assert not errors, errors[:6]
    (ev / "audit.json").write_text(json.dumps(result, indent=2) + "\n")
    print("PASS", result["sha256"])
