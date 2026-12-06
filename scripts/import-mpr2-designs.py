#!/usr/bin/env python3
"""Verify and import owner-approved MPR2 reference files; standard library only."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import tempfile
import zipfile

PACKAGES = {
    'results': (4, 16, 'bec42a98d38d0c74a424ae8cdc883c29b829b119fbcefd76dedf317d2a51651e'),
    'tv': (9, 27, 'a5a0c032fc2488b410442a11d18e32d041a2aaa18125f57930a2603f2bf2feaf'),
    'ppv': (18, 54, 'e40eeed1aea11adcd5c0b3d21790ecdd2472c665c87884de64aede71c0d80dec'),
    'office': (9, 27, 'cf40795387d4b0ed61e4fb253053f36a3b959d3c19198d236242852e0c92e1d6'),
}
META = {'manifest.json', 'INTEGRATION.md', 'HISTORICAL-DESIGN-NOTES.md'}
DEFAULT = Path(__file__).resolve().parents[1] / 'docs/design/mpr2-approved'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def verify(category, names, read):
    skin_count, file_count, _ = PACKAGES[category]
    skins = json.loads(read('manifest.json'))['skins']
    require(len(skins) == skin_count and len({s['id'] for s in skins}) == skin_count, f'{category}: skin count')
    paths = set()
    for skin in skins:
        require(skin['category'] == category and skin.get('approved'), f'{category}: unapproved entry')
        for entry in skin['files']:
            name = entry['path']
            p = PurePosixPath(name)
            require(not p.is_absolute() and len(p.parts) == 3 and p.parts[0] == category and '..' not in p.parts and '\\' not in name and name == str(p) and p.suffix in {'.png', '.html'}, f'Unsafe path: {name}')
            require(name not in paths, f'Duplicate path: {name}')
            data = read(name)
            require(len(data) == entry['bytes'] and sha(data) == entry['sha256'], f'Integrity failure: {name}')
            paths.add(name)
    require(len(paths) == file_count and len(names) == len(set(names)) and set(names) == paths | META, f'{category}: unexpected entries')
    return paths


def verify_directory(dest):
    for category in PACKAGES:
        root = dest / category
        names = [p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file()]
        verify(category, names, lambda n: (root / n).read_bytes())
    print('Verified all 40 approved designs / 124 design files.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive_dir', type=Path, nargs='?', help='Directory containing all four owner-approved ZIP files')
    parser.add_argument('--dest', type=Path, default=DEFAULT)
    args = parser.parse_args()
    dest = args.dest.resolve()
    if args.archive_dir is None:
        verify_directory(dest)
        return
    if dest.exists():
        verify_directory(dest)
        print('Already imported; no files changed.')
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        staging = Path(temp) / 'approved'
        for category, (_, _, digest) in PACKAGES.items():
            archive = args.archive_dir / f'PPW-MPR2-approved-{category}-40.zip'
            require(sha(archive.read_bytes()) == digest, f'Archive checksum mismatch: {archive.name}')
            with zipfile.ZipFile(archive) as z:
                paths = verify(category, z.namelist(), z.read)
                for name in sorted(paths | META):
                    out = staging / category / name
                    out.parent.mkdir(parents=True, exist_ok=True)
                    out.write_bytes(z.read(name))
        verify_directory(staging)
        staging.rename(dest)
    print(f'Imported references to {dest}; commit this directory, not the ZIPs.')


if __name__ == '__main__':
    main()
