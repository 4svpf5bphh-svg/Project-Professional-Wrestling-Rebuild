# MPR13 owner review fixture

Build from the repository root into a fresh staging directory. Preserve the standalone
Vercel project's configured root inside the upload. The project root contains only the
static fixture and its configuration.

```sh
review_stage=$(mktemp -d /workspace/scratch/mpr13-owner-preview.XXXXXX)
review_root="$review_stage/experiments/arena-pulse-visual-lab/preview"
mkdir -p "$review_root"
npm exec -- vite build --config tests/fixtures/mpr13-preview/vite.config.mjs --outDir "$review_root/public"
cp tests/fixtures/mpr13-preview/vercel.json "$review_root/vercel.json"
(cd "$review_root" && test -s public/index.html && test -d public/assets && test ! -e public/api)
```

For an authorised Vercel preview, link the **staging directory** to the standalone
lab project from outside the game checkout. Keep the project's root directory
`experiments/arena-pulse-visual-lab/preview`, retain deployment protection, and upload
from the staging directory so Vercel receives that path. Use a Preview deployment
and leave the approved V3 alias in place. A private local review can serve the same
`public` directory with a static HTTP server.

The preview uses a synthetic receipt and existing public game art. Fit and Crop
load the approved weekly-match image locally. The bundle has no game API,
environment variables, server functions or database connection.

## Git-built owner preview

`git/vercel.json` lets an isolated Vercel project build this fixture straight from a
pushed commit (project root `tests/fixtures/mpr13-preview/git`, source files outside
the root included). It installs the repository's dependencies, builds the static
fixture into `git/public` and serves only that folder, so no API routes, environment
variables or database are involved. Git auto-deploys stay disabled; deploy a single
commit on request with deployment protection on.
