#!/usr/bin/env python3
"""Install the verified owner ZIP into a private, non-Git PPW build tree."""
import argparse
import csv
from hashlib import sha256
from html import escape
from io import BytesIO, StringIO
import json
from pathlib import Path
import re
from subprocess import DEVNULL, run
import tempfile
from zipfile import ZipFile

from PIL import Image, ImageOps

ARCHIVE = "36c80d1f0ff47e4aa4cfd52f9b11a3b44ca2d19698f3d7c8febb6a2f1b6c7c73"
COMPLETE = "67c0c01644dc592e1e1b7fd55348bef57d60b3b0e51083e56fb5d9d54bad41f7"
PRIORITY = "7eabbc55e8a943ee5e04ae662d1d5532532eddddf169de4c23effc61fee393ff"
PRIVATE_CREDIT = "Owner supplied for private beta"
RIGHTS = "Redistribution rights unverified"
CREDIT_MARKER = '<!-- MPR11 private portrait credits -->'
REGISTRY = Path("src/ui/approved-portrait-overlays.json")
PUBLIC = Path("apps/web/public")
CREDITS = PUBLIC / "approved-portrait-credits.html"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return sha256(data).hexdigest()


def checked(data, checksum, label):
    require(digest(data) == checksum, f"SHA-256 mismatch for {label}")
    return data


def entries(data):
    """Read bounded regular files by basename. Never extract input paths."""
    with ZipFile(BytesIO(data)) as archive:
        rows = archive.infolist()
        require(len(rows) <= 40 and sum(row.file_size for row in rows) <= 4_000_000,
                "ZIP exceeds the private portrait intake limits")
        result = {}
        for row in rows:
            name = row.filename
            require(re.fullmatch(r"[A-Za-z0-9_.-]+", name) and name not in {".", ".."}
                    and name not in result and not row.is_dir()
                    and (row.external_attr >> 16) & 0o170000 in {0, 0o100000},
                    f"Unexpected ZIP entry {name}")
            result[name] = archive.read(row)
        return result


def read_batches(path):
    require(path.stat().st_size == 1_267_035, "Unexpected owner ZIP size")
    outer = entries(checked(path.read_bytes(), ARCHIVE, path.name))
    complete = entries(checked(outer["PPW-Owner-Portraits-Complete.zip"], COMPLETE, "Complete batch"))
    priority = entries(checked(outer["PPW-Priority-20.zip"], PRIORITY, "Priority batch"))
    approval = json.loads(outer["OWNER-APPROVAL-PRIVATE-BETA.json"])
    require(approval["archiveSha256"] == COMPLETE and approval["scope"] == "Private beta",
            "Complete batch approval scope or checksum differs")
    approved = {item["stable_id"]: item for item in approval["items"] if item["approved"] is True}
    manifest = list(csv.DictReader(StringIO(complete.pop("owner-portrait-manifest.csv").decode())))
    del complete["README.txt"]
    require(len(manifest) == len(approved) == 18, "Expected 18 individually approved originals")
    for row in manifest:
        item = approved[row["stable_id"]]
        require(all(item[field] == row[field] for field in ("name", "filename", "sha256")),
                f"Approval does not match manifest for {row['stable_id']}")
    priority_manifest = json.loads(priority.pop("manifest.json"))
    require(priority_manifest["scope"] == "Private beta" and len(priority_manifest["items"]) == 20,
            "Expected 20 private priority portraits")
    for rows, files in ((manifest, complete), (priority_manifest["items"], priority)):
        require(len(rows) == len(files) and {row["filename"] for row in rows} == files.keys(),
                "Unexpected or repeated portrait file")
        for row in rows:
            yield row, checked(files[row["filename"]], row["sha256"], row["filename"])


def portrait(data, row):
    with Image.open(BytesIO(data), formats=["WEBP"]) as original:
        expected = (int(row["width"]), int(row["height"]))
        require(original.size == expected and max(expected) <= 2400 and original.n_frames == 1,
                f"Invalid WebP dimensions or animation for {row['filename']}")
        original.load()
        corrected = ImageOps.exif_transpose(original)
        width, height = corrected.size
        unit = min(width // 3, height // 4, 160)
        require(unit > 0, "Portrait is too small")
        size = (3 * unit, 4 * unit)
        if size == expected and corrected.size == original.size and not original.getexif().get(274):
            return data, size, "Original portrait WebP"
        top = 0.0 if row["stable_id"] == "person-0388" else 0.12
        cropped = ImageOps.fit(corrected, size, Image.Resampling.LANCZOS, centering=(0.5, top))
        output = BytesIO()
        cropped.save(output, format="WEBP", quality=90, method=6)
        return output.getvalue(), size, "Cropped to 3:4 and resized only when needed"


def atomic_write(path, data):
    if path.is_file() and path.read_bytes() == data:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as handle:
        temporary = Path(handle.name)
        try:
            handle.write(data)
            handle.close()
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


def install(archive, stage, source, check):
    git = run(["git", "-C", str(stage), "rev-parse", "--git-dir"], stdout=DEVNULL, stderr=DEVNULL)
    require(git.returncode != 0 and not (stage / ".git").exists(),
            "Choose a private snapshot outside every Git checkout")
    roster = json.loads(source.read_bytes())["people"]
    names = {row["id"]: row["name"] for row in roster}
    require(len(roster) == len(names) == 643, "Use the authentic 643-person Genesis export")
    legend_code = (stage / "src/ui/legend-portrait-assets.ts").read_text()
    for stable_id, name in (("legend:dusty-rhodes:0", "Dusty Rhodes"),
                            ("legend:mick-foley:0", "Mick Foley")):
        require(f'"{stable_id}": "/assets/legends/' in legend_code, f"Unknown Legend {stable_id}")
        names[stable_id] = name

    registry_path = stage / REGISTRY
    require(all(path.resolve().is_relative_to(stage) for path in (
        registry_path, stage / CREDITS, stage / PUBLIC / "assets/approved-portraits",
    )), "Private build paths must stay inside the source snapshot")
    registry = json.loads(registry_path.read_bytes())
    credits = (stage / CREDITS).read_text()
    base_credits = credits.split(CREDIT_MARKER, 1)[0] if CREDIT_MARKER in credits else credits.removesuffix("</ul></html>\n")
    require(base_credits != credits, "Unrecognized portrait credits layout")
    additions = {}
    assets = {}
    report = []
    for row, original in read_batches(archive):
        stable_id = row["stable_id"]
        require(re.fullmatch(r"(?:person-[0-9]{4}|legend:[a-z-]+:0)", stable_id)
                and names.get(stable_id) == row["name"] and stable_id not in additions,
                f"Unknown, mismatched or repeated stable ID {stable_id}")
        data, (width, height), correction = portrait(original, row)
        checksum = digest(data)
        path = f"/assets/approved-portraits/{stable_id.replace(':', '-')}-{checksum[:12]}.webp"
        item = {
            "path": path, "sha256": checksum, "source": PRIVATE_CREDIT,
            "author": "Photographer unverified", "licence": RIGHTS, "transformation": correction,
        }
        require(stable_id not in registry or registry[stable_id] == item,
                f"Import would replace an existing overlay for {stable_id}")
        target = stage / PUBLIC / path.lstrip("/")
        require(not target.exists() or target.read_bytes() == data, f"Conflicting file {target.name}")
        additions[stable_id] = item
        assets[target] = data
        report.append({"stableId": stable_id, "name": row["name"], "inputSha256": row["sha256"],
                       "bundleSha256": checksum, "path": path, "width": width, "height": height,
                       "transformation": correction})

    require(len(additions) == 38, "Expected 38 distinct private overlays")
    public_registry = {key: item for key, item in registry.items() if key not in additions}
    require(len(public_registry) >= 197, "The approved public overlay baseline is incomplete")
    for key, item in public_registry.items():
        asset = stage / PUBLIC / item["path"].lstrip("/")
        require(f'id="{key}"' in base_credits, f"Missing public credit for {key}")
        checked(asset.read_bytes(), item["sha256"], key)

    if not check:
        for target, data in assets.items():
            atomic_write(target, data)
        lines = [
            f'<li id="{row["stableId"]}"><strong>{escape(row["name"])}</strong> — '
            f'{PRIVATE_CREDIT} · Photographer unverified · {RIGHTS}. {row["transformation"]}.</li>\n'
            for row in report
        ]
        atomic_write(stage / CREDITS, (base_credits + CREDIT_MARKER + "\n" +
                                       "".join(lines) + "</ul></html>\n").encode())
        combined = dict(sorted((registry | additions).items()))
        atomic_write(registry_path, (json.dumps(combined, indent=2, ensure_ascii=False) + "\n").encode())
    return {"status": "validated" if check else "applied", "archiveSha256": ARCHIVE,
            "preservedPublicOverlays": len(public_registry), "privateOverlays": len(additions),
            "totalOverlays": len(public_registry) + len(additions), "portraits": report}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--stage", type=Path, required=True, help="Private non-Git source snapshot")
    parser.add_argument("--genesis-source", type=Path, required=True, help="Authentic fresh Genesis JSON")
    parser.add_argument("--check", action="store_true", help="Verify everything without writing")
    args = parser.parse_args()
    try:
        print(json.dumps(install(args.archive, args.stage.resolve(), args.genesis_source, args.check), indent=2))
    except (ValueError, OSError, KeyError) as error:
        parser.exit(1, f"Private portrait import failed: {error}\n")


if __name__ == "__main__":
    main()
