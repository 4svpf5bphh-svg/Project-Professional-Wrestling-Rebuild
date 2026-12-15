#!/usr/bin/env python3
"""
MPR10.1-A2 Revised Legend Portrait Restoration (v2).

Improvements over v1 (archived in restorations/v1/):
- Consistent large head-and-upper-body portrait framing anchored comfortably near
  the top margin (32-38px below the card border) so Doink, Ken Shamrock, Roddy Piper,
  Verne Gagne, Brian Pillman, Tully Blanchard, Bruiser Brody, and Kane fill their
  cards naturally with zero excessive blank headroom or tiny floating figures.
- Source-aware hat-preserving mask for Dusty Rhodes (protects his white cowboy hat
  while removing the surrounding baked checkerboard onto a dark studio backdrop).
- Retains The Undertaker original deployable asset untouched (per owner A2 direction:
  brightness alone is not enough).
- Preserves Mick Foley original asset pending owner replacement (no freely licensed
  prime-era 1997-99 Mankind photo available on Wikimedia Commons; never invent pixels).

NEVER uses AI generation, NEVER fabricates features, and NEVER overwrites live
assets in apps/web/public/assets/legends/.
"""
from __future__ import annotations

import collections
import csv
import hashlib
import io
import json
import os
import zipfile
from datetime import datetime, timezone
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = os.getcwd()
PORTRAITS_DIR = os.path.join(REPO_ROOT, "docs/development/mpr10-1/portraits")
LEGEND_CSV = os.path.join(PORTRAITS_DIR, "LEGEND-RESTORATIONS.csv")
LEDGER_JSON = os.path.join(PORTRAITS_DIR, "portrait-collection-ledger.json")
OUT_DIR = os.path.join(PORTRAITS_DIR, "restorations")


def make_studio_backdrop(w: int, h: int) -> Image.Image:
    """Create a subtle dark Arena Pulse studio radial backdrop (480x624)."""
    img = Image.new("RGB", (w, h), (16, 23, 38))
    px = img.load()
    cx, cy = w * 0.5, h * 0.34
    max_d = (w * 0.68) ** 2 + (h * 0.68) ** 2
    for y in range(h):
        dy2 = (y - cy) ** 2
        for x in range(w):
            d = ((x - cx) ** 2 + dy2) / max_d
            t = max(0.0, 1.0 - min(1.0, d))
            r = int(14 + 28 * t)
            g = int(20 + 36 * t)
            b = int(34 + 50 * t)
            px[x, y] = (r, g, b)
    return img


def is_neutral_bright(r: int, g: int, b: int, min_luma: int, max_sat: int) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    return mn >= min_luma and (mx - mn) <= max_sat


def flood_fill_bg_mask(
    im: Image.Image,
    seeds: list[tuple[int, int]],
    min_luma: int = 175,
    max_sat: int = 24,
    bbox: tuple[int, int, int, int] | None = None,
    protected_fn=None,
) -> Image.Image:
    """
    BFS flood-fill from seed points across neutral bright background pixels.
    Optional protected_fn(x, y) -> bool prevents flood-fill from entering protected
    subject regions (e.g., Dusty Rhodes's white cowboy hat).
    """
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    x0, y0, x1, y1 = bbox if bbox else (0, 0, w, h)

    visited = bytearray(w * h)
    q: collections.deque[tuple[int, int]] = collections.deque()

    for sx, sy in seeds:
        if x0 <= sx < x1 and y0 <= sy < y1:
            if protected_fn and protected_fn(sx, sy):
                continue
            r, g, b = px[sx, sy]
            if is_neutral_bright(r, g, b, min_luma, max_sat):
                idx = sy * w + sx
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((sx, sy))

    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if x0 <= nx < x1 and y0 <= ny < y1:
                if protected_fn and protected_fn(nx, ny):
                    continue
                nidx = ny * w + nx
                if not visited[nidx]:
                    r, g, b = px[nx, ny]
                    if is_neutral_bright(r, g, b, min_luma, max_sat):
                        visited[nidx] = 1
                        q.append((nx, ny))

    mask = Image.new("L", (w, h), 255)
    mpx = mask.load()
    for y in range(y0, y1):
        row_off = y * w
        for x in range(x0, x1):
            if visited[row_off + x]:
                mpx[x, y] = 0

    eroded = mask.filter(ImageFilter.MinFilter(3))
    feathered = eroded.filter(ImageFilter.GaussianBlur(radius=0.8))
    return feathered


def find_inner_bright_box(im: Image.Image) -> tuple[int, int, int, int]:
    """Detect the inner white/checkerboard rectangle inside an expansion Legend frame."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    x0, x1 = w, 0
    y0, y1 = h, 0
    for y in range(18, h - 18):
        for x in range(18, w - 18):
            r, g, b = px[x, y]
            if is_neutral_bright(r, g, b, 195, 20):
                if x < x0:
                    x0 = x
                if x > x1:
                    x1 = x
                if y < y0:
                    y0 = y
                if y > y1:
                    y1 = y
    if x1 <= x0 or y1 <= y0:
        return (18, 18, w - 18, h - 18)
    return (x0, y0, x1 + 1, y1 + 1)


def restore_expansion_portrait(
    im: Image.Image,
    min_luma: int = 180,
    max_sat: int = 22,
    crop_top_fraction: float = 1.0,
    top_margin: int = 34,
    max_scale: float = 2.4,
    fill_height: bool = True,
) -> Image.Image:
    """
    Extract subject from an expansion card with a baked checkerboard or white-box
    rectangle and frame as a consistent large head-and-upper-body portrait anchored
    comfortably near the top margin (top_margin px), filling the card naturally down
    to the bottom border without stretching or excessive empty headroom.
    Preserves the outer 14px rounded card border from the original asset.
    """
    w, h = im.size
    bx0, by0, bx1, by1 = find_inner_bright_box(im)

    seeds: list[tuple[int, int]] = []
    for x in range(bx0, bx1, 2):
        seeds.append((x, by0 + 1))
        seeds.append((x, by1 - 2))
    for y in range(by0, by1, 2):
        seeds.append((bx0 + 1, y))
        seeds.append((bx1 - 2, y))

    alpha = flood_fill_bg_mask(im, seeds, min_luma=min_luma, max_sat=max_sat, bbox=(bx0, by0, bx1, by1))

    fg_rgba = im.convert("RGBA").crop((bx0, by0, bx1, by1))
    fg_alpha = alpha.crop((bx0, by0, bx1, by1))
    fg_rgba.putalpha(fg_alpha)

    sb = fg_alpha.getbbox()
    if sb:
        sx0, sy0, sx1, sy1 = sb
        subj = fg_rgba.crop((sx0, sy0, sx1, sy1))
    else:
        subj = fg_rgba

    if crop_top_fraction < 1.0:
        sw, sh = subj.size
        subj = subj.crop((0, 0, sw, max(1, int(sh * crop_top_fraction))))

    sw, sh = subj.size
    target_h = h - top_margin - 14
    target_w = w - 28

    if fill_height:
        # Scale primarily to fill vertical portrait height so head sits near top_margin
        # and upper torso fills the frame naturally (never shrinking to leave empty sky).
        scale = target_h / max(1, sh)
        # Ensure subject isn't narrower than 78% of card width if possible, nor excessively wide
        scale = min(scale, max_scale)
        # Keep horizontal overflow bounded so shoulders/arms aren't excessively clipped
        if sw * scale > w * 1.48:
            scale = (w * 1.48) / max(1, sw)
    else:
        scale = min(target_w / max(1, sw), target_h / max(1, sh), max_scale)

    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))
    subj_resized = subj.resize((nw, nh), Image.Resampling.LANCZOS)

    backdrop = make_studio_backdrop(w, h).convert("RGBA")
    paste_x = (w - nw) // 2
    # Anchor head comfortably near top_margin; if slightly shorter than target_h, still keep head high (<= 56px)
    paste_y = top_margin if nh >= target_h - 12 else max(top_margin, min(54, h - 14 - nh))
    backdrop.alpha_composite(subj_resized, (paste_x, paste_y))

    # Re-apply the original outer 14px rounded border
    orig_rgb = im.convert("RGB")
    result = backdrop.convert("RGB")
    rpx = result.load()
    opx = orig_rgb.load()
    border = 14
    for y in range(h):
        for x in range(w):
            if x < border or x >= w - border or y < border or y >= h - border:
                rpx[x, y] = opx[x, y]
    return result


def restore_dusty_rhodes_hat_preserving(im: Image.Image) -> Image.Image:
    """
    Source-aware restoration for Dusty Rhodes (PPW_Legends_Fixed.zip):
    protects Dusty's white cowboy hat crown & brim via an explicit geometric guard
    while flood-filling the baked checkerboard around the cutout onto a dark studio
    backdrop. Preserves gold card border, nameplate, hat, face, and blue denim shirt.
    """
    w, h = im.size
    bbox = (16, 16, w - 16, 512)

    # Dusty's cowboy hat sits cleanly inside two overlapping ellipses:
    # Crown: center (210, 88), rx=84, ry=52
    # Brim:  center (212, 126), rx=118, ry=30
    def is_protected_hat(x: int, y: int) -> bool:
        dx1 = (x - 210) / 84.0
        dy1 = (y - 88) / 52.0
        if dx1 * dx1 + dy1 * dy1 <= 1.0:
            return True
        dx2 = (x - 212) / 118.0
        dy2 = (y - 126) / 30.0
        if dx2 * dx2 + dy2 * dy2 <= 1.0:
            return True
        return False

    seeds: list[tuple[int, int]] = []
    # Seed inside upper-left, upper-right, mid-left, mid-right, and lower-right checkerboard zones
    for y in range(42, 340, 14):
        for x in (48, 70, w - 48, w - 70, w - 95):
            seeds.append((x, y))
    for x in (400, 420, 440):
        for y in (440, 465, 485):
            seeds.append((x, y))

    alpha = flood_fill_bg_mask(
        im,
        seeds,
        min_luma=175,
        max_sat=24,
        bbox=bbox,
        protected_fn=is_protected_hat,
    )
    backdrop = make_studio_backdrop(w, h)
    return Image.composite(im.convert("RGB"), backdrop, alpha)


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    zf = zipfile.ZipFile(os.path.join(REPO_ROOT, "PPW_Legends_Fixed.zip"))
    zip_names = set(zf.namelist())

    with open(LEGEND_CSV, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    with open(LEDGER_JSON, encoding="utf-8") as f:
        ledger = json.load(f)

    manifest_items = []
    pairs: list[tuple[str, Image.Image, Image.Image, str]] = []

    for r in rows:
        sid = r["stable_id"]
        name = r["name"]
        asset = r["current_asset"]
        expected_sha = r["current_sha256"]
        out_name = r["replacement_filename"]
        zip_path = "overlay/apps/web/public" + asset
        disk_path = os.path.join(REPO_ROOT, "apps/web/public" + asset)

        if zip_path in zip_names:
            raw_bytes = zf.read(zip_path)
            source_ref = f"PPW_Legends_Fixed.zip:{zip_path}"
        else:
            with open(disk_path, "rb") as df:
                raw_bytes = df.read()
            source_ref = f"apps/web/public{asset}"

        actual_sha = hashlib.sha256(raw_bytes).hexdigest()
        if actual_sha != expected_sha:
            raise RuntimeError(f"SHA256 mismatch for {sid}: expected {expected_sha}, got {actual_sha}")

        orig_im = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        status = "RESTORED_PENDING_APPROVAL"
        note = ""
        write_sample = True

        if sid == "legend:undertaker:0":
            restored_im = orig_im.copy()
            status = "VERIFIED_EXISTING"
            write_sample = False
            note = "Retained original deployable Undertaker asset untouched per owner A2 direction (brightness-only adjustment not warranted)."
        elif sid == "legend:dusty-rhodes:0":
            restored_im = restore_dusty_rhodes_hat_preserving(orig_im)
            note = "v2 hat-preserving mask removed baked checkerboard onto dark studio backdrop while protecting Dusty's white cowboy hat, likeness, gold frame, and nameplate."
        elif sid == "legend:mick-foley:0":
            restored_im = orig_im.copy()
            status = "NEEDS_MANUAL"
            write_sample = False
            note = "Original deployable asset preserved pending owner replacement: no freely licensed 1997-99 Mankind photo available on Wikimedia Commons; physical top-of-head crop never invented."
        elif sid == "legend:doink-the-clown:0":
            restored_im = restore_expansion_portrait(orig_im, min_luma=180, max_sat=22, crop_top_fraction=1.0, top_margin=34, max_scale=2.35, fill_height=True)
            note = "v2 removed baked checkerboard and framed head-and-upper-body near top margin (eliminating v1 empty headroom); white face makeup preserved."
        elif sid == "legend:brian-pillman:0":
            restored_im = restore_expansion_portrait(orig_im, min_luma=180, max_sat=22, crop_top_fraction=0.86, top_margin=34, max_scale=1.9, fill_height=True)
            note = "v2 removed baked checkerboard and improved head-and-upper-body framing near top margin."
        elif sid == "legend:tully-blanchard:0":
            restored_im = restore_expansion_portrait(orig_im, min_luma=232, max_sat=18, crop_top_fraction=0.90, top_margin=34, max_scale=1.75, fill_height=True)
            note = "v2 removed bright white box and tightened head-and-upper-body framing on dark studio backdrop."
        elif sid == "legend:ken-shamrock:0":
            restored_im = restore_expansion_portrait(orig_im, min_luma=180, max_sat=22, crop_top_fraction=0.48, top_margin=34, max_scale=2.65, fill_height=True)
            note = "v2 removed baked checkerboard and cropped to upper-body portrait anchored near top margin (eliminating v1 small floating figure)."
        elif sid == "legend:roddy-piper:0":
            restored_im = restore_expansion_portrait(orig_im, min_luma=180, max_sat=22, crop_top_fraction=0.52, top_margin=34, max_scale=2.45, fill_height=True)
            note = "v2 removed baked checkerboard and cropped to upper-body portrait anchored near top margin (eliminating v1 small floating figure)."
        elif sid == "legend:kane:0":
            restored_im = restore_expansion_portrait(orig_im, min_luma=180, max_sat=22, crop_top_fraction=0.88, top_margin=32, max_scale=1.75, fill_height=True)
            note = "v2 removed baked checkerboard and framed upper-body portrait cleanly near top margin."
        elif sid == "legend:bruiser-brody:0":
            restored_im = restore_expansion_portrait(orig_im, min_luma=232, max_sat=18, crop_top_fraction=1.0, top_margin=34, max_scale=1.85, fill_height=True)
            note = "v2 removed white box and dark letterbox bars with consistent top-anchored upper-body framing."
        elif sid == "legend:verne-gagne:0":
            restored_im = restore_expansion_portrait(orig_im, min_luma=238, max_sat=12, crop_top_fraction=0.95, top_margin=34, max_scale=2.15, fill_height=True)
            note = "v2 removed white box and dark bars and framed vintage B&W portrait naturally near top margin (eliminating v1 empty headroom)."
        else:
            raise RuntimeError(f"Unexpected legend id: {sid}")

        out_path = os.path.join(OUT_DIR, out_name)
        if write_sample:
            restored_im.save(out_path, format="WEBP", quality=88, method=4)
            with open(out_path, "rb") as rf:
                restored_bytes = rf.read()
            restored_sha = hashlib.sha256(restored_bytes).hexdigest()
            rel_out = os.path.relpath(out_path, REPO_ROOT)
        else:
            if os.path.exists(out_path):
                os.remove(out_path)
            restored_bytes = raw_bytes
            restored_sha = actual_sha
            rel_out = ""

        manifest_items.append(
            {
                "stable_id": sid,
                "name": name,
                "source_provenance": source_ref,
                "original_sha256": actual_sha,
                "restored_file": rel_out,
                "restored_sha256": restored_sha,
                "width": restored_im.width,
                "height": restored_im.height,
                "bytes": len(restored_bytes),
                "status": status,
                "approved": False,
                "notes": note,
            }
        )

        lkey = f"legend:{sid}"
        if lkey in ledger["entries"]:
            e = ledger["entries"][lkey]
            e["status"] = status
            e["source_page"] = source_ref
            e["local_file"] = rel_out
            e["width"] = restored_im.width
            e["height"] = restored_im.height
            e["bytes"] = len(restored_bytes)
            e["sha256"] = restored_sha
            e["checked_at"] = datetime.now(timezone.utc).isoformat()
            e["next_action"] = (
                "Owner visual review of v2 before/after sheet before explicit overlay adoption"
                if status == "RESTORED_PENDING_APPROVAL"
                else ("Retain original deployable asset" if status == "VERIFIED_EXISTING" else "Supply prime-era 1997-99 Mankind photo via owner ZIP")
            )
            e["notes"] = f"Original SHA256={actual_sha[:12]}; {note}"

        pairs.append((name, orig_im, restored_im, status))

    # Build side-by-side Before / After comparison sheet (v2)
    tw, th = 220, 286
    gap = 8
    pair_gap = 24
    cap_h = 34
    header_h = 44
    pairs_per_row = 2
    nrows = (len(pairs) + pairs_per_row - 1) // pairs_per_row
    pair_w = tw * 2 + gap
    sheet_w = pairs_per_row * pair_w + (pairs_per_row + 1) * pair_gap
    sheet_h = header_h + nrows * (th + cap_h + pair_gap) + pair_gap

    sheet = Image.new("RGB", (sheet_w, sheet_h), (15, 23, 42))
    draw = ImageDraw.Draw(sheet)
    draw.text(
        (20, 14),
        "MPR10.1-A2 Legend Restorations v2 (11 Candidates) - LEFT: Original Deployable | RIGHT: v2 Sample (or Retained Original)",
        fill=(248, 250, 252),
    )

    for i, (name, orig_im, rest_im, st) in enumerate(pairs):
        col = i % pairs_per_row
        row = i // pairs_per_row
        px0 = pair_gap + col * (pair_w + pair_gap)
        py0 = header_h + pair_gap + row * (th + cap_h + pair_gap)
        sheet.paste(orig_im.resize((tw, th), Image.Resampling.LANCZOS), (px0, py0))
        sheet.paste(rest_im.resize((tw, th), Image.Resampling.LANCZOS), (px0 + tw + gap, py0))
        draw.rectangle([px0, py0 + th, px0 + pair_w, py0 + th + cap_h], fill=(30, 41, 59))
        tag = "v2 RESTORED" if st == "RESTORED_PENDING_APPROVAL" else ("ORIGINAL RETAINED" if st == "VERIFIED_EXISTING" else "NEEDS OWNER PHOTO")
        draw.text((px0 + 8, py0 + th + 9), f"{i+1}. {name} - {tag}", fill=(248, 250, 252))

    sheet_path = os.path.join(OUT_DIR, "legends-11-before-after.webp")
    sheet.save(sheet_path, format="WEBP", quality=86)

    with open(os.path.join(OUT_DIR, "restoration-manifest.json"), "w", encoding="utf-8") as mf:
        json.dump(
            {
                "schemaVersion": 2,
                "generatedAt": datetime.now(timezone.utc).isoformat(),
                "previousVersionArchive": "docs/development/mpr10-1/portraits/restorations/v1/",
                "count": len(manifest_items),
                "comparisonSheet": os.path.relpath(sheet_path, REPO_ROOT),
                "items": manifest_items,
            },
            mf,
            indent=2,
        )
        mf.write("\n")

    ledger["updatedAt"] = datetime.now(timezone.utc).isoformat()
    with open(LEDGER_JSON, "w", encoding="utf-8") as lf:
        json.dump(ledger, lf, indent=2)
        lf.write("\n")

    counts = collections.Counter(x["status"] for x in manifest_items)
    print(f"Completed v2 Legend restorations: {dict(counts)} -> {sheet_path}")


if __name__ == "__main__":
    main()
