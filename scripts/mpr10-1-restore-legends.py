#!/usr/bin/env python3
"""
MPR10.1-A Legend Portrait Restoration Investigation & Sample Generator.

Reads the exact deployable Legend portrait bytes (from PPW_Legends_Fixed.zip overlay
or apps/web/public/assets/legends/), verifies SHA256 against LEGEND-RESTORATIONS.csv,
and produces non-destructive pixel-restored samples (background checkerboard/white-box
removal via border-connected flood fill onto a dark Arena Pulse studio backdrop,
re-framing of tiny full-body cutouts, and gentle contrast lift on Undertaker).

NEVER fabricates faces/features, NEVER uses AI generation, and NEVER overwrites live
assets in apps/web/public/assets/legends/. All outputs stay in
docs/development/mpr10-1/portraits/restorations/ pending explicit owner approval.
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
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

REPO_ROOT = os.getcwd()
PORTRAITS_DIR = os.path.join(REPO_ROOT, "docs/development/mpr10-1/portraits")
LEGEND_CSV = os.path.join(PORTRAITS_DIR, "LEGEND-RESTORATIONS.csv")
LEDGER_JSON = os.path.join(PORTRAITS_DIR, "portrait-collection-ledger.json")
OUT_DIR = os.path.join(PORTRAITS_DIR, "restorations")


def make_studio_backdrop(w: int, h: int) -> Image.Image:
    """Create a subtle dark Arena Pulse studio radial backdrop (480x624)."""
    img = Image.new("RGB", (w, h), (16, 23, 38))
    px = img.load()
    cx, cy = w * 0.5, h * 0.38
    max_d = (w * 0.65) ** 2 + (h * 0.65) ** 2
    for y in range(h):
        dy2 = (y - cy) ** 2
        for x in range(w):
            d = ((x - cx) ** 2 + dy2) / max_d
            t = max(0.0, 1.0 - min(1.0, d))
            r = int(14 + 26 * t)
            g = int(20 + 34 * t)
            b = int(34 + 48 * t)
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
) -> Image.Image:
    """
    BFS flood-fill from seed points across neutral bright background pixels
    (checkerboard grey/white or solid white box). Returns an L-mode alpha mask
    where 255 = foreground subject, 0 = background.
    """
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    x0, y0, x1, y1 = bbox if bbox else (0, 0, w, h)

    visited = bytearray(w * h)
    q: collections.deque[tuple[int, int]] = collections.deque()

    for sx, sy in seeds:
        if x0 <= sx < x1 and y0 <= sy < y1:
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
                nidx = ny * w + nx
                if not visited[nidx]:
                    r, g, b = px[nx, ny]
                    if is_neutral_bright(r, g, b, min_luma, max_sat):
                        visited[nidx] = 1
                        q.append((nx, ny))

    # Build foreground alpha mask (255 = keep, 0 = background)
    mask = Image.new("L", (w, h), 255)
    mpx = mask.load()
    for y in range(y0, y1):
        row_off = y * w
        for x in range(x0, x1):
            if visited[row_off + x]:
                mpx[x, y] = 0

    # Slight 1px anti-alias feather on the cutout edge to remove white/grey halo fringe
    eroded = mask.filter(ImageFilter.MinFilter(3))
    feathered = eroded.filter(ImageFilter.GaussianBlur(radius=0.8))
    return feathered


def find_inner_bright_box(im: Image.Image) -> tuple[int, int, int, int]:
    """Detect the inner white/checkerboard rectangle inside an expansion Legend frame."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    # Stay strictly inside the outer rounded border (margin 14px)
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


def restore_expansion_cutout(
    im: Image.Image,
    min_luma: int = 178,
    max_sat: int = 24,
    zoom_upper_body: bool = False,
) -> Image.Image:
    """
    Extract subject from an expansion card with a baked checkerboard or white-box
    rectangle, composite cleanly onto a dark Arena Pulse studio backdrop, and
    optionally re-frame full-body tiny figures into a balanced portrait crop.
    Preserves the outer rounded border frame from the original asset!
    """
    w, h = im.size
    bx0, by0, bx1, by1 = find_inner_bright_box(im)

    # Seed along the entire perimeter of the detected bright rectangle
    seeds: list[tuple[int, int]] = []
    for x in range(bx0, bx1, 2):
        seeds.append((x, by0 + 1))
        seeds.append((x, by1 - 2))
    for y in range(by0, by1, 2):
        seeds.append((bx0 + 1, y))
        seeds.append((bx1 - 2, y))

    alpha = flood_fill_bg_mask(im, seeds, min_luma=min_luma, max_sat=max_sat, bbox=(bx0, by0, bx1, by1))

    # Extract only the inner rectangle with transparency
    fg_rgba = im.convert("RGBA").crop((bx0, by0, bx1, by1))
    fg_alpha = alpha.crop((bx0, by0, bx1, by1))
    fg_rgba.putalpha(fg_alpha)

    # Find tight bounding box of the actual non-transparent subject
    sb = fg_alpha.getbbox()
    if sb:
        sx0, sy0, sx1, sy1 = sb
        subj = fg_rgba.crop((sx0, sy0, sx1, sy1))
    else:
        subj = fg_rgba

    if zoom_upper_body:
        # Keep top ~62% of full-body figure (head + torso + arms) so face is portrait-sized
        sw, sh = subj.size
        subj = subj.crop((0, 0, sw, int(sh * 0.64)))

    # Build clean studio interior fitting inside the original rounded frame (margin 12px)
    backdrop = make_studio_backdrop(w, h).convert("RGBA")
    inner_w = w - 28
    inner_h = h - 28
    sw, sh = subj.size
    scale = min(inner_w / max(1, sw), inner_h / max(1, sh))
    # Cap upscaling to avoid soft artifacts while letting small cutouts fill the portrait frame
    scale = min(scale, 2.25)
    nw = max(1, int(sw * scale))
    nh = max(1, int(sh * scale))
    subj_resized = subj.resize((nw, nh), Image.Resampling.LANCZOS)

    paste_x = (w - nw) // 2
    # Anchor bottom-aligned or slightly below top margin so head has breathing room
    paste_y = max(24, h - 14 - nh)
    backdrop.alpha_composite(subj_resized, (paste_x, paste_y))

    # Re-apply the original outer 14px rounded border so the card styling matches all other Legends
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


def restore_framed_card_checkerboard(
    im: Image.Image,
    min_luma: int = 175,
    max_sat: int = 24,
    stop_y: int = 505,
    extra_seeds: list[tuple[int, int]] | None = None,
) -> Image.Image:
    """
    Restore Dusty Rhodes and Mick Foley (PPW_Legends_Fixed.zip framed cards):
    flood-fill ONLY the baked checkerboard inside the upper card area (above the
    bottom nameplate) from verified interior checkerboard seeds, replacing it with
    a dark studio backdrop while preserving the wrestler, nameplate, and outer frame.
    """
    w, h = im.size
    bbox = (16, 16, w - 16, stop_y)
    seeds: list[tuple[int, int]] = list(extra_seeds or [])
    # Scan upper corners inside the card vignette for bright neutral checkerboard pixels
    for y in range(45, 220, 12):
        for x in (45, 70, 95, w - 45, w - 70, w - 95):
            seeds.append((x, y))

    alpha = flood_fill_bg_mask(im, seeds, min_luma=min_luma, max_sat=max_sat, bbox=bbox)
    backdrop = make_studio_backdrop(w, h)
    return Image.composite(im.convert("RGB"), backdrop, alpha)


def restore_undertaker_contrast(im: Image.Image) -> Image.Image:
    """Gentle non-destructive brightness/contrast lift for Undertaker without fabricating pixels."""
    out = ImageEnhance.Brightness(im.convert("RGB")).enhance(1.18)
    out = ImageEnhance.Contrast(out).enhance(1.08)
    return out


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
        if sid == "legend:undertaker:0":
            restored_im = restore_undertaker_contrast(orig_im)
            note = "Gentle brightness (+18%) and contrast (+8%) lift preserving authentic pixels; ring-rope framing cannot be removed without a new owner source photo."
        elif sid == "legend:dusty-rhodes:0":
            restored_im = orig_im.copy()
            status = "NEEDS_MANUAL"
            note = "Original preserved untouched: Dusty's white cowboy hat merges directly into the baked white/grey checkerboard and gold vignette, so automated flood-fill damages the hat. Supply clean un-checkerboarded source cutout via owner ZIP."
        elif sid == "legend:mick-foley:0":
            restored_im = restore_framed_card_checkerboard(
                orig_im,
                min_luma=175,
                max_sat=24,
                stop_y=505,
                extra_seeds=[(420, 440), (410, 470), (60, 440), (70, 470)],
            )
            note = "Removed baked checkerboard (upper and lower pockets) onto dark studio backdrop; physical top-of-head crop in original asset cannot be invented (owner replacement recommended if uncropped head desired)."
        elif sid == "legend:doink-the-clown:0":
            restored_im = restore_expansion_cutout(orig_im, min_luma=180, max_sat=22, zoom_upper_body=False)
            note = "Removed baked checkerboard box onto dark Arena Pulse studio backdrop; white face makeup preserved."
        elif sid == "legend:brian-pillman:0":
            restored_im = restore_expansion_cutout(orig_im, min_luma=180, max_sat=22, zoom_upper_body=False)
            note = "Removed baked checkerboard box onto dark Arena Pulse studio backdrop; original likeness and attire preserved."
        elif sid == "legend:tully-blanchard:0":
            restored_im = restore_expansion_cutout(orig_im, min_luma=232, max_sat=18, zoom_upper_body=False)
            note = "Removed bright white rectangular box onto dark Arena Pulse studio backdrop."
        elif sid == "legend:ken-shamrock:0":
            restored_im = restore_expansion_cutout(orig_im, min_luma=180, max_sat=22, zoom_upper_body=True)
            note = "Removed baked checkerboard and re-framed small full-body figure into upper-body portrait crop on dark studio backdrop."
        elif sid == "legend:roddy-piper:0":
            restored_im = restore_expansion_cutout(orig_im, min_luma=180, max_sat=22, zoom_upper_body=True)
            note = "Removed baked checkerboard and re-framed small full-body figure into upper-body portrait crop on dark studio backdrop."
        elif sid == "legend:kane:0":
            restored_im = restore_expansion_cutout(orig_im, min_luma=180, max_sat=22, zoom_upper_body=False)
            note = "Removed baked checkerboard box onto dark Arena Pulse studio backdrop."
        elif sid == "legend:bruiser-brody:0":
            restored_im = restore_expansion_cutout(orig_im, min_luma=232, max_sat=18, zoom_upper_body=False)
            note = "Removed white rectangular box and dark letterbox bars onto dark Arena Pulse studio backdrop."
        elif sid == "legend:verne-gagne:0":
            restored_im = restore_expansion_cutout(orig_im, min_luma=238, max_sat=12, zoom_upper_body=False)
            note = "Removed bright white rectangular box onto dark Arena Pulse studio backdrop; vintage B&W portrait preserved."
        else:
            raise RuntimeError(f"Unexpected legend id: {sid}")

        out_path = os.path.join(OUT_DIR, out_name)
        restored_im.save(out_path, format="WEBP", quality=88, method=4)
        with open(out_path, "rb") as rf:
            restored_bytes = rf.read()
        restored_sha = hashlib.sha256(restored_bytes).hexdigest()

        rel_out = os.path.relpath(out_path, REPO_ROOT)
        manifest_items.append(
            {
                "stable_id": sid,
                "name": name,
                "source_provenance": source_ref,
                "original_sha256": actual_sha,
                "restored_file": rel_out if status == "RESTORED_PENDING_APPROVAL" else "",
                "restored_sha256": restored_sha if status == "RESTORED_PENDING_APPROVAL" else actual_sha,
                "width": restored_im.width,
                "height": restored_im.height,
                "bytes": len(restored_bytes),
                "status": status,
                "approved": False,
                "notes": note,
            }
        )

        # Update ledger entry
        lkey = f"legend:{sid}"
        if lkey in ledger["entries"]:
            e = ledger["entries"][lkey]
            e["status"] = status
            e["source_page"] = source_ref
            e["local_file"] = rel_out if status == "RESTORED_PENDING_APPROVAL" else ""
            e["width"] = restored_im.width
            e["height"] = restored_im.height
            e["bytes"] = len(restored_bytes)
            e["sha256"] = restored_sha if status == "RESTORED_PENDING_APPROVAL" else actual_sha
            e["checked_at"] = datetime.now(timezone.utc).isoformat()
            e["next_action"] = (
                "Owner visual review of before/after sheet before explicit overlay adoption"
                if status == "RESTORED_PENDING_APPROVAL"
                else "Supply clean un-checkerboarded owner source cutout via ZIP"
            )
            e["notes"] = f"Original SHA256={actual_sha[:12]}; {note}"

        pairs.append((name, orig_im, restored_im, note))

    # Build side-by-side Before / After comparison sheet (2 pairs per row = 4 columns)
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
    draw.text((20, 14), "MPR10.1-A Legend Restorations (11 Candidates) - LEFT: Original Deployable | RIGHT: Restored Sample (Pending Approval)", fill=(248, 250, 252))

    for i, (name, orig_im, rest_im, _) in enumerate(pairs):
        col = i % pairs_per_row
        row = i // pairs_per_row
        px0 = pair_gap + col * (pair_w + pair_gap)
        py0 = header_h + pair_gap + row * (th + cap_h + pair_gap)
        sheet.paste(orig_im.resize((tw, th), Image.Resampling.LANCZOS), (px0, py0))
        sheet.paste(rest_im.resize((tw, th), Image.Resampling.LANCZOS), (px0 + tw + gap, py0))
        draw.rectangle([px0, py0 + th, px0 + pair_w, py0 + th + cap_h], fill=(30, 41, 59))
        draw.text((px0 + 8, py0 + th + 9), f"{i+1}. {name} - BEFORE (left) vs AFTER (right)", fill=(248, 250, 252))

    sheet_path = os.path.join(OUT_DIR, "legends-11-before-after.webp")
    sheet.save(sheet_path, format="WEBP", quality=86)

    with open(os.path.join(OUT_DIR, "restoration-manifest.json"), "w", encoding="utf-8") as mf:
        json.dump(
            {
                "schemaVersion": 1,
                "generatedAt": datetime.now(timezone.utc).isoformat(),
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

    print(f"Restored {len(manifest_items)} Legend samples and wrote before/after sheet to {sheet_path}")


if __name__ == "__main__":
    main()
