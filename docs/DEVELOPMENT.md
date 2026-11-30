# Development and hosting

Use Node 24 and npm. Install dependencies with `npm ci`; `npm run dev` regenerates the database and notices before starting the local app. The runtime database is generated from canonical YAML, not hand-edited JSON.

## Checks

```sh
npm run data:check
npm test
npm run typecheck
npm run data:summary
npm run build
npx playwright install chromium
```

For production browser checks, run `PLAYWRIGHT_PRODUCTION=1 npm run test:e2e` on POSIX shells, or `$env:PLAYWRIGHT_PRODUCTION = '1'; npm run test:e2e` in PowerShell. `npm run data:check` works without generated exports. PR comparisons reconstruct their baseline from canonical YAML in Git.

## Data and architecture

- `data/architectures/ga100/`: canonical YAML, one entity per file.
- `src/domain/`: pure schema, validation, import, comparison, decode and planning logic, independent of UI.
- `schemas/`: generated JSON Schema.
- `scripts/`: validation, deterministic export generation and change summary.
- `src/main.tsx`: static database-driven application.
- `tests/`: functional domain tests and browser/accessibility/offline tests.
- `public/data/`: generated JSON/CSV, canonical YAML mirrors, and build metadata. Ignored by Git and rebuilt automatically for dev, tests and production. Never edit generated data by hand.

Dev and production builds also run `notices:build` to mirror community documentation and full runtime dependency license texts into `public/`. These outputs are ignored; edit their root/docs sources instead. The app footer links to help and licensing without replacing an in-memory card session.

The normalized database uses a content SHA-256 revision to stay reproducible before a Git commit exists. CI records the deployed `GITHUB_SHA` in `data/build.json`. Local builds identify the checkout commit when one exists, or `uncommitted` before the first commit; a local build can include uncommitted changes. The content digest identifies the normalized database separately from that checkout provenance.

## Static deployment

In this repository, push to `master`, set Pages **Source: GitHub Actions**, then run the `Deploy Pages` workflow (push or manual dispatch). Only `master` can deploy. Pull requests have no publishing secrets or write permissions and generate a downloadable validation report artifact. If a fork uses a different default branch, update the workflow push filters and deployment conditions to match it.

The workflow sets `VITE_REPOSITORY_URL` from the repository identity and `VITE_REPOSITORY_BRANCH` from its default branch, enabling every detail page's **Edit on GitHub** link. For another host, set these environment variables to your GitHub repository URL and branch before building and serve `dist/`. The local fallback branch is `master`. Without a known repository, detail pages show the exact YAML path and contribution guide. Publishing a live URL requires a destination repository and is not performed by local builds.


## Branding assets

The original FuseDB mark is a connected fuse-cell F. Filled and outlined cells reflect the distinction between mapped information and unknowns. The forest background and pale green accent match the app; no vendor logos or external fonts are used.

`public/brand/mark.svg` is the editable vector source. The favicon set, touch/launcher icons, social preview and `docs/assets/fusedb-banner.svg` are checked-in assets, so normal builds do not need a browser to regenerate them. To regenerate after editing the mark or banner layout:

```sh
npx playwright install chromium
npm run branding:build
```

The generator uses the existing Playwright development dependency. Review the favicon at 16 and 32 pixels and the README banner before committing generated branding assets. `docs/assets/app-preview.png` is an actual application screenshot, taken with fictional built-in observations; it is not hardware evidence.

The public documentation mirror includes `docs/assets/` so README images resolve both in the repository and in the static build. App/icon URLs are relative to the deployment base and work under a GitHub Pages repository prefix. The manifest supplies launcher icons; it does not add a service worker or promise offline installation.

See [architecture](ARCHITECTURE.md), [contribution guidance](../CONTRIBUTING.md) and [maintenance/release procedures](MAINTAINERS.md). The project brief remains [the supplied specification](../GA100-FuseDB-Codex-Spec-v2.md).
