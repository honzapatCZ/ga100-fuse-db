<p align="center">
  <img src="docs/assets/fusedb-banner.svg" alt="FuseDB — Explore your card. Follow the evidence." width="1200"/>
</p>

# GA100 FuseDB

An open community reference for **GA100 and CMP 170HX**. Explore fuses and registers, compare your card's captures, and see which possible improvements fit its observed configuration.

Your captures stay in your browser. No account, upload service or hardware connection is required.

**[Open FuseDB](https://honzapatcz.github.io/ga100-fuse-db/)** · **[Analyze a card](#analyze-a-card)** · **[Run locally](#get-started)** · **[Browse the data](data/architectures/ga100)** · **[Contribute](CONTRIBUTING.md)**

## What can I do with it?

| Your question | Where to look |
| --- | --- |
| What does this fuse or bit control? | Explore physical rows and logical chains, with field colors, hover details and source links. |
| What does my card already have? | Import a capture in the improvement planner to see current settings and already-present targets. |
| What could I change, and what is incompatible? | Review available options, dependencies, known scope mismatches and missing information in separate result groups. |
| What changed between two captures? | Compare physical bits, registers, decoded fields and FF history side by side. |
| How reliable is this finding? | Open the evidence: original labels, source revisions, comparable tests, conflicting results and unknowns remain visible. |

<img src="docs/assets/app-preview.png" alt="FuseDB improvement planner showing grouped results and current versus target settings for a fictional example card." width="1440"/>

*The app running with a built-in fictional capture. Example settings are not values to copy to your card.*

## Analyze a card

1. Open **Improvement planner** and choose your capture file. Supported inputs include Pico console `dump.json`, ffcalc captures and FuseDB JSON/CSV. See [supported formats](docs/IMPORTS.md).
2. Read **Your card at a glance**. Results separate available improvements, already-present settings, items needing attention, incompatible options and research-only findings. Missing information is kept separate from known incompatibility.
3. Select an available optional change to inspect its current and target values, prerequisites and tradeoffs. Supported mappings produce offline simulation and reviewable FF/FPF differences that you can export.

No card file yet? Choose **Try synthetic examples** to explore the workflow. You can also browse every mapping and source without importing anything.

Analysis runs locally after the app loads. Captures are held in memory and disappear on reload. Exports happen only when you request them; raw comparisons and plans can contain identifying observations, so review them before sharing.

## Built around evidence

FuseDB keeps the mapping, the experiment and the recommendation separate. A reported success on one card is not a universal result. An option-bit readback is not proof that a feature works, and an uncaptured value is not assumed to be zero.

Current coverage includes logical chain mappings, regular OTP research, register definitions and source-specific IFF examples. Optional recipes for the **CMP 170HX 8GB** analyze PCIe gates and selected memory, compute and NVLink masks using that same card's observations. General IFF/RIR decoding, physical-health checks and hardware programming remain outside the supported workflow.

This is an evolving research database. **No imported change currently carries a community-reviewed “recommended” classification.** Candidates require review; they do not guarantee a working feature or a safe hardware modification. [Coverage and limitations](docs/COVERAGE.md) explains the current boundaries.

## Get started

With **Node.js 24+** and npm installed:

```sh
git clone https://github.com/honzapatCZ/ga100-fuse-db.git
cd ga100-fuse-db
npm ci
npm run dev
```

Open the local address printed in your terminal. The app generates its database automatically when it starts.

To create a static site:

```sh
npm run build
npm run preview
```

The `dist/` folder can be served by a static host. GitHub Pages deployment is included. [Development and hosting](docs/DEVELOPMENT.md) covers validation, browser tests and deployment configuration.

## Help improve the map

The database lives in small, human-editable **[YAML files](data/architectures/ga100)**. You can add a source, correct a coordinate, preserve a conflicting finding or report a scoped experiment through a pull request. New mappings for supported formats do not need frontend changes.

Documentation, usability and accessibility contributions are welcome too. You do not need to own a card or perform an irreversible experiment to help.

Start with [CONTRIBUTING.md](CONTRIBUTING.md). For a bug or a question, see [SUPPORT.md](SUPPORT.md); for a vulnerability or private-data concern, use [SECURITY.md](SECURITY.md). Please follow the [code of conduct](CODE_OF_CONDUCT.md).

## Credit and further reading

FuseDB brings together work from [ga100-ff-tools](https://github.com/kprinssu/ga100-ff-tools), [Kate Land's research](https://blog.kate.land/posts/using-voltage-glitching-to-unlock-the-a100/) and [ga100vfi](https://github.com/kate-land/ga100vfi), [pico-ga100vfi-console](https://github.com/portz3r0/pico-ga100vfi-console), [ffcalc](https://github.com/sayhellotojungle/cmp170hx-ffcalc), the [CMP Wiki](https://cmp.wiki/) and other credited researchers. Original authors, exact revisions and reuse notes are retained with each source. [The research index](docs/SOURCES.md) records what was examined.

[Import formats](docs/IMPORTS.md) · [Evidence signals](docs/EVIDENCE.md) · [OTP and IFF research](docs/OTP-IFF.md) · [Accessibility](ACCESSIBILITY.md) · [Architecture](docs/ARCHITECTURE.md) · [Maintenance](docs/MAINTAINERS.md)

Project code, schema and original database contributions use the [MIT license](LICENSE); fictional capture fixtures use CC0-1.0. Third-party research retains its own attribution and reuse terms. See [third-party notices](THIRD_PARTY_NOTICES.md). This is an independent community project, unaffiliated with NVIDIA.
