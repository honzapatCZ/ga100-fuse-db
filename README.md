# GA100 FuseDB

A standalone, static, open-source reference and offline analysis application for GA100 and CMP 170HX. **Canonical data is human-editable YAML**, independent of React. New fields, claims, groups, sources, experiments, policies, and recipes require data changes only.

The project brief is [GA100-FuseDB-Codex-Spec-v2.md](GA100-FuseDB-Codex-Spec-v2.md), the specification supplied in this workspace (there was no file named `SPEC.md`).

Contributions and source corrections are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and [SUPPORT.md](SUPPORT.md). Community expectations are in [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), vulnerability reporting in [SECURITY.md](SECURITY.md), and known accessibility limits in [ACCESSIBILITY.md](ACCESSIBILITY.md). [Maintenance and review](docs/MAINTAINERS.md) explains evidence decisions and releases.

## Run

Requires Node.js 24+ and npm (development and CI use Node 24).

```sh
npm ci
npm run data:build
npm run dev
```

```sh
npm run data:check
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
```

`dist/` is the deployable static website. Hash routes work under a GitHub Pages repository prefix with no server rewrite. No backend, accounts, remote fonts, analytics, GPU APIs, hardware commands, or programming interfaces are included. Private imports remain in component memory and disappear on reload. Loading the site initially fetches static application assets and deployment metadata; parsing, comparison, simulation, and report generation make no network requests.

To inspect a card, open **Improvement planner** and import its capture directly, or choose **View improvements** on an imported snapshot in **Compare dumps**. The results summarize Available improvements (blue), Already present (green), Needs attention (amber), Incompatible (red), and Research only (violet). Each group is filterable. Supported targets show current observations and desired values; selecting an available optional improvement updates the review plan. Already present refers to observed target settings and does not assert functional success. Missing card metadata is kept separate from a known scope mismatch.

## Delivered milestones

1. **Database and explorers:** strict versioned Zod schema with generated JSON Schema; 311 individually editable YAML entities; source revisions and locators; reference integrity, range, mask, operation and dependency validation; client-side search; logical block/bit and main/RIR physical explorers; register diagrams; feature/group, research, source and card catalogs; canonical YAML downloads; light/dark themes and decimal/hex coordinates. Map field-family colors, observation/confidence modes, cross-block hover/focus highlighting and attributed previews keep unknown and disputed data visible.
2. **Local analysis:** inspected pico fusedump and ffcalc adapters plus generic JSON/CSV; retained original text and diagnostics; missing vs zero values; repeated FF history and conservative effective reconstruction; two-or-more snapshot comparisons; physical, register, chain and field differences; conservative redaction preview; explicit JSON/CSV exports.
3. **Constrained planner:** typed declarative predicates and FF/FPF operations, independent evidence deduplication, scoped status classification, goals and optional opt-in, dependencies, alternative recipes, shared-block merging, overlapping target conflicts, append allocation, OTP transition checks, replay simulation, fingerprinted non-executable JSON/CSV/Markdown reports. Optional CMP 170HX 8GB recipes cover PCIe Gen4/boot-policy gates and card-specific memory, GPC/TPC/PES, and NVLink DISABLE targets derived from DEFECTIVE observations. Paired memory masks, live compute relationships, readback consistency and sourced record ordering are checked. All candidates preserve unrelated bits and require manual review. Capacity, physical health, and working NVLink are not inferred from option masks.
4. **Contributions and deployment:** GitHub Actions validation and Pages deployment, a PR data/fixture-plan change summary, contribution editor, issue/PR templates, deterministic generated exports and deployment provenance.

The application is deliberately **not a complete GA100 mapping or unlock implementation**. See [docs/COVERAGE.md](docs/COVERAGE.md) for boundaries. No imported improvement currently carries a `recommended` classification: a community review has not occurred. The engine's recommended path is tested with isolated synthetic policies; it does not promote upstream success reports into recommendations. Synthetic examples are clearly labeled and do not count as functional evidence.

## Source verification

Inspected on 2026-11-29:

| Source | Pinned revision / scope actually examined |
| --- | --- |
| kprinssu/ga100-ff-tools | `594e83ddd336469aea303d466d0c1d2a1edb2d05`; FF_OPTIONS, decoder/replay, PCIe planning constants, SOURCES.md |
| Kate Land's blog | 2026-11-10 article; layout, inferred chain fields, codec and control-bit discussion; retrieval SHA-256 in source YAML |
| kate-land/ga100vfi | `39b7bfe5a148731d90a052b13cad6d69188c59bf`; README only: earlier research assets have been removed upstream |
| portz3r0/pico-ga100vfi-console | `11eb41f7fc2477c01556ad1fc7d5a94b8e72e490`; fusedump writer, FF_FIELDS/defect catalog, advanced FPF annotations and exact boot IFF examples |
| sayhellotojungle/cmp170hx-ffcalc | `8242bfef696aa92e759238778f9836e06f26ee7f`; dump codec, option map, hard-row positions, unresolved aliases and copy exceptions; synthetic sample shape |
| CMP Wiki fuse reference | `oldid=2596`; region boundaries, PCIe disagreement and contested ECC paragraph |
| CMP Wiki bounded crawl | Eight revision-pinned pages covering floorsweep, SM, NVLink, ECC, constraints, archive and reference library; see [review details](docs/EVIDENCE.md) |
| darkmaniac7/cmp170hx-8gb-vfi-tools | `f422f80a716fff2c1dc112abcf2e9d43a04b6614`; primary lab results, mask relationships, ordering, external driver constraints and credited Allspark notes |
| ahnguyen17/ga100-fuse-re | 74dfb1666e35d87c9460c99c8d209330700a5aee; two-card hard-FBP anchors and IFF decoder/timing limits |
| CMPGlitch public archive | CMPGlitch-20261115-cmpwiki.zip; SHA-256 in source YAML; selected historical ga100vfi register addresses |
| NVIDIA GA100 dev_fuse.h | `41595798880394d9c6fa5e76b37ffc1bc428cfb2`; ECC_DRAM MMIO readout and NVDEC register definition |

No wholesale article copies, private lab datasets, or real-card captures are redistributed. Closely related sources retain shared origins. The four-die PCIe report is one aggregate report, not four independently identifiable testers.

Source and field views expose a transparent functional-verification signal alongside cited sources, report lineages, distinct comparable testers, scoped failures and readback-only results. It is a catalog-coverage heuristic, not a truth probability or a recommendation. [Scoring and crawl policy](docs/EVIDENCE.md) explain the calculation and limitations.

## Data and architecture

- `data/architectures/ga100/`: canonical YAML, one entity per file.
- `src/domain/`: pure schema, validation, import, comparison, decode and planning logic, independent of UI.
- `schemas/`: generated JSON Schema.
- `scripts/`: validation, deterministic export generation and change summary.
- `src/main.tsx`: static database-driven application.
- `tests/`: functional domain tests and browser/accessibility/offline tests.
- `public/data/`: generated JSON/CSV, canonical YAML mirrors, and build metadata. Ignored by Git and rebuilt automatically for dev, tests and production. Never edit generated data by hand.

Dev and production builds also run `notices:build` to mirror community documentation and full runtime dependency license texts into `public/`. These outputs are ignored; edit their root/docs sources instead. The app footer links to help and licensing without replacing an in-memory card session.

The normalized database uses a content SHA-256 revision to stay reproducible before a Git commit exists. `data/build.json` identifies the exact deployed Git commit; CI uses `GITHUB_SHA`. The UI shows deployment commit and release, and downloadable build metadata binds them together. Local uncommitted builds say `uncommitted`, not an invented commit.

## Static deployment

Push to a GitHub repository, set Pages **Source: GitHub Actions**, then run the `Deploy Pages` workflow (push to `main` or manual dispatch). Only merged `main` can deploy. Pull requests have no publishing secrets or write permissions and generate a downloadable validation report artifact.

The workflow sets `VITE_REPOSITORY_URL` from the repository identity, enabling every detail page's **Edit on GitHub** link. For another host, set this environment variable to your GitHub repository URL before building and serve `dist/`. Without a known repository, detail pages show the exact YAML path and contribution guide. Publishing a live URL requires a destination repository and is not performed by local builds.

Application code is MIT; project-authored synthetic fixtures are CC0-1.0. Source facts retain attribution and source-specific reuse notes. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

Regular OTP research includes source-derived DEFECTIVE positions, cross-row PES slices, unresolved aliases and explicit unknown locations. The physical explorer shows the slices and their attribution. Its IFF research panel compares imported words with two source-specific SS0/SS1 examples without decoding unknown opcodes or proposing IFF writes. See [research limits](docs/OTP-IFF.md).

The physical map defaults to **Mapped fields** colors, with bit strips and a field legend that highlights primary, redundant and continuation rows together. Amber hatching marks unresolved assignments; red hatching marks disputed findings. **Record region** and **Capture state** remain separate color modes. Uncaptured values stay unknown in every mode.
