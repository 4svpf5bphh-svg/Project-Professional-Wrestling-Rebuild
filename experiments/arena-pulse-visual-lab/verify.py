"""Browser checks for the isolated static build. Run beside preview/."""

import json, os, sys, threading, functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parent
ROOT = Path(os.getenv("SITE", BASE / "preview/public")).resolve()
OUT = Path(os.getenv("EVIDENCE", BASE / "evidence"))
OUT.mkdir(exist_ok=True)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        if self.path.startswith("/media/"):
            self.send_header("Cache-Control", "public, max-age=86400")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
        )
        super().end_headers()


server = ThreadingHTTPServer(
    ("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT))
)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:" + str(server.server_port)


def snap(page, title):
    page.screenshot(path=OUT / (title + ".jpg"), quality=87, animations="disabled")


def until(page, expr):
    for _ in range(200):
        if page.evaluate(expr):
            return
        page.wait_for_timeout(100)
    raise AssertionError(expr)


def load(page):
    page.goto(URL+"/meridian.html")
    until(page, 'document.querySelectorAll(".shot").length===7')
    page.evaluate("document.fonts.ready")
    page.evaluate("Promise.all([...document.images].map(x=>x.decode()))")
    page.wait_for_timeout(150)


def prepare(p):
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on(
        "response",
        lambda r: (
            errors.append(str(r.status) + " " + r.url) if r.status >= 400 else None
        ),
    )
    p.on(
        "request",
        lambda r: (
            errors.append("External request: " + r.url)
            if not r.url.startswith(URL)
            else None
        ),
    )
    p.set_default_timeout(20000)
    return errors


def inspect(b, w, h, reduce=False):
    mobile = w < 1000
    ctx = b.new_context(
        viewport=dict(width=w, height=h),
        device_scale_factor=1,
        has_touch=mobile,
        is_mobile=mobile,
        reduced_motion="reduce" if reduce else "no-preference",
    )
    p = ctx.new_page()
    errors = prepare(p)
    load(p)
    initial = p.evaluate(
        "performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname)"
    )
    assert not any(
        any(
            t in r
            for t in (
                "intro.mp4",
                "Clean.webp",
                "surfaces.png",
                "depth.png",
                "lens.js",
                "studio.js",
            )
        )
        for r in initial
    ), initial
    assert not p.evaluate("document.documentElement.scrollWidth>innerWidth")
    snap(p, "gallery-" + str(w))
    if w in (390, 1366):
        for i in range(7):
            p.locator(".shot").nth(i).click()
            until(
                p,
                """() => {
    const im=document.querySelector('#plate');
    return im.complete && im.naturalWidth>0 && im.currentSrc.includes(document.querySelector("main").dataset.view)
   }""",
            )
        p.click("#next")
        assert p.locator(".shot").first.get_attribute("aria-current") == "true"
        p.click("#full")
        assert not p.locator("#rail").is_visible()
        p.keyboard.press("Escape")
        assert p.locator("#rail").is_visible()
        p.keyboard.press("ArrowRight")
        assert p.locator(".shot").nth(1).get_attribute("aria-current") == "true"
        p.click("#info")
        assert p.locator("#spec").is_visible()
        p.keyboard.press("Escape")
    p.click("#brand")
    p.wait_for_selector("#custom:visible")
    snap(p, "branding-" + str(w))
    assert not p.evaluate("document.documentElement.scrollWidth>innerWidth")
    if w in (390, 1366):
        c = p.locator("#custom")

        def mark():
            return c.evaluate('(el)=>el.toDataURL("image/webp",.6)')

        crown = mark()
        p.select_option("#org", index=1)
        assert p.input_value("#event") == "World Collision" and crown != mark()
        if not mobile:
            snap(p, "atlas")
        p.select_option("#org", index=3)
        p.fill("#name", "Northern Wrestling Alliance")
        p.fill("#event", "Midnight Showcase")
        p.select_option("#tone", value="violet")
        p.wait_for_timeout(300)
        assert not p.evaluate("document.documentElement.scrollWidth>innerWidth")
        if mobile:
            snap(p, "custom")
        p.click("#live")
        p.wait_for_selector("#gl:visible")
        p.wait_for_timeout(2300)
        size = p.locator("#gl").bounding_box()
        p.mouse.move(size["width"] * 0.4, size["y"] + size["height"] * 0.5)
        p.mouse.down()
        p.mouse.move(size["width"] * 0.62, size["y"] + size["height"] * 0.58, steps=4)
        p.mouse.up()
        snap(p, "lens-" + str(w))
        print("LENS", w, p.text_content("#rate"), p.text_content("#hint"), flush=True)
        p.click("#live")
        assert p.locator("#custom").is_visible()
    p.keyboard.press("Escape")
    assert p.locator("#watch").is_visible()
    if "film" in sys.argv and w in [390, 1366]:
        p.click("#watch")
        until(p, "document.querySelector('video').currentTime>.25")
        assert p.evaluate("Math.abs(document.querySelector('video').duration-8)<.01")
        if mobile:
            p.click("#closeFilm")
        else:
            p.wait_for_selector("#cinema", state="hidden")
        assert p.evaluate("document.querySelector('video').paused")
    assert not errors, errors
    ctx.close()
    print("PASS", w, h, "reduced motion" if reduce else "standard", flush=True)


def perf(b):
    results = []
    for w, h, scale in [(390, 844, 3), (1366, 768, 1)]:
        ctx = b.new_context(
            viewport=dict(width=w, height=h),
            device_scale_factor=scale,
            is_mobile=w < 500,
        )
        p = ctx.new_page()
        errors = prepare(p)
        client = ctx.new_cdp_session(p)
        client.send("Network.enable")
        client.send(
            "Network.emulateNetworkConditions",
            dict(
                offline=False,
                latency=80,
                downloadThroughput=10_000_000 / 8,
                uploadThroughput=3_000_000 / 8,
            ),
        )
        for state in ["cold", "warm"]:
            p.add_init_script(
                """window.lcp=0;new PerformanceObserver(r=>{window.lcp=r.getEntries().at(-1).startTime}).observe({type:"largest-contentful-paint",buffered:true})"""
            )
            load(p)
            p.wait_for_timeout(450)
            report = p.evaluate("""()=>{const list=performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'));
    return {bytes:list.reduce((v,r)=>v+r.transferSize,0),body:list.reduce((v,r)=>v+r.encodedBodySize,0),
    lcp:Math.round(window.lcp),load:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),files:list.map(r=>new URL(r.name).pathname)}}""")
            results.append(dict(width=w, height=h, scale=scale, cache=state, **report))
            print("PERF", w, state, report["bytes"], report["lcp"], flush=True)
        assert not errors, errors
        ctx.close()
    (OUT / "performance.json").write_text(json.dumps(results, indent=2) + "\n")


def unsupported(b):
    p = b.new_page()
    p.add_init_script(
        """const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...rest){return t==='webgl2'?null:orig.call(this,t,...rest)}"""
    )
    load(p)
    p.click("#brand")
    p.click("#live")
    until(p, "document.querySelector('#hint').textContent.includes('unavailable')")
    assert p.locator("#custom").is_visible()
    p.keyboard.press("Escape")
    p.route("**/media/Hard*.webp", lambda route: route.abort())
    p.locator(".shot").nth(2).click()
    until(p, "document.querySelector('#plate').currentSrc.endsWith('opening.jpg')")
    p.click("#next")
    until(p, "document.querySelector('#plate').currentSrc.includes('Floor')")
    if "film" in sys.argv:
        p.route("**/intro.mp4", lambda route: route.abort())
        p.click("#watch")
        p.wait_for_selector("#failure:visible")
        p.click("#closeFilm")
    print("PASS fallback", flush=True)
    p.close()


with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"),
        args=["--enable-unsafe-swiftshader"],
    )
    print("Chromium", b.version, flush=True)
    if "perf" in sys.argv:
        perf(b)
    if "fallback" in sys.argv:
        unsupported(b)
    if "ui" in sys.argv:
        for v in [(1366, 768), (390, 844, True), (320, 568), (430, 932), (844, 390)]:
            inspect(b, *v)
        unsupported(b)
    b.close()
server.shutdown()
