# MPR11 private beta portrait import

Use the original `PPW-MPR11-Beta-Inputs.zip` supplied by the owner. Its SHA-256 is
`36c80d1f0ff47e4aa4cfd52f9b11a3b44ca2d19698f3d7c8febb6a2f1b6c7c73`.
The archive contains an 18-image approved batch and a 20-image priority batch.
The owner authorised both for private beta. Photographer and redistribution
rights remain unverified.

## Prepare a private build

From the integration checkout, export the reviewed source using the existing
offline exporter. The reviewed original-main commit is
`039a76481412df289704a5710d1622dc20f74fec`. Use a trusted local clone of
`4svpf5bphh-svg/Project-Professional-Wrestling` on its `main` branch and an
owner-controlled work directory outside all Git checkouts. The examples use
absolute paths and a new private stage. The importer uses Python 3.10+ and
Pillow with WebP support. Install Pillow into a local virtual environment if
needed. The verified build used Pillow 13.0.0.

```sh
rebuild=/absolute/path/to/rebuild-integration-checkout
original=/absolute/path/to/original-main-clone
scratch=/absolute/path/to/private-work-directory
zip=/absolute/path/to/PPW-MPR11-Beta-Inputs.zip
stage="$scratch/source"

umask 077
mkdir -p "$scratch"
mkdir "$stage"
cd "$rebuild"
npm install --no-audit --no-fund
npm run playtest:export-original -- --original-root "$original" \
  --seed 20261019 --out "$scratch/genesis.json"
git archive HEAD | tar -xf - -C "$stage"

python3 scripts/import-mpr11-private-portraits.py "$zip" --stage "$stage" \
  --genesis-source "$scratch/genesis.json" --check > "$scratch/portrait-check.json"
python3 scripts/import-mpr11-private-portraits.py "$zip" --stage "$stage" \
  --genesis-source "$scratch/genesis.json" > "$scratch/portrait-import.json"
(cd "$stage" && npm install --no-audit --no-fund && npm run web:release)
```

Keep the ZIP, stage, receipt, and `$stage/dist/web` in the owner-controlled
private workspace. The release command builds locally. A private build uses
the ordinary stable-ID registry and credits page in the stage, so roster,
market, dossier, and results consumers resolve the same files. Dusty Rhodes
and Mick Foley use the stage overlays through the real Legend resolver.
Collectible cards and their original portrait assets retain their original
paths and bytes.

The importer verifies both nested archive hashes, file manifests, all 38
original SHA-256 values, exact roster names at stable IDs, the two Legend
IDs, and decoded WebP dimensions. It appends the photos using the existing
approved-overlay directory and credit format. Crops fit 3:4 without stretching
or enlarging source pixels. The original ZIP is the source of record. The
receipt records the input and build checksums, output dimensions and paths.
Repeat the apply command with the same Pillow version for an identical
receipt and files. The intended totals are 197 public overlays preserved,
36 private roster portraits and two private Legend overlays added, 235
private-build overlays, and 95 original Legend assets verified by the release
gate. The roster files in the ZIP are implemented in fresh Genesis code
on the branch. The portrait importer has no database or network step.
