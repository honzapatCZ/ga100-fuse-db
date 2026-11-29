# GA100 FuseDB — Codex project specification

## 1. Objective

Build a standalone, open-source, public web database for NVIDIA GPU fuse and register reverse engineering, initially focused on GA100 (CMP 170HX and A100). The site combines a structured register/field reference, an interactive physical fuse and logical chain explorer, an offline card dump comparison tool, a curated research database with evidence for every mapping, and a card-specific improvement planner.

Think of a PCI ID database combined with a hardware register browser and a community research catalog. This is not a GPU control panel or a programming utility. The website may calculate and present offline, reviewable improvement plans (including supported FF and FPF row candidates), but must never execute a plan, access a live GPU or perform hardware writes. The core product is a community database first; the planner is built on top of it in the next milestone.

The database must be useful without uploading a card dump. Make the architecture extensible to other NVIDIA chips without assuming that their layouts match GA100.

## 2. Recommended architecture

- React + TypeScript + Vite, with Tailwind CSS or an equivalent lightweight UI system.
- Canonical database: human-editable, Git-versioned YAML (one small file per feature, mapping, source or experiment) validated with JSON Schema or Zod. YAML is the single source of truth; generate deterministic normalized JSON and CSV for the website and external tools. Data changes go through pull requests. Use quoted hexadecimal values, safe YAML parsing and explicit schema versions; do not maintain a second hand-edited JSON database.
- Generate a static website and downloadable, versioned JSON/CSV datasets. Build a client-side search index. Use hash routes or configure static hosting fallback for deep links.
- All private dump parsing and comparisons run locally in the browser. No uploads to a backend, analytics on file contents, or persistence by default.
- Public example dumps are separately curated and sanitized, with explicit permission to redistribute. An optional submission workflow can be added later; no accounts, server, or database service are necessary for MVP.
- Provide reproducible builds, a lockfile, unit tests, data validation, and CI. Deploy to GitHub Pages or any static hosting service.

## 3. Main pages

| Route | Purpose |
|---|---|
| `/` | Global search, architecture selector, dataset version, mapping coverage and recent findings |
| `/ga100/chains` | Interactive logical chain/block/bit explorer |
| `/ga100/physical` | Main physical OTP array and separate macro views |
| `/ga100/registers` | Searchable register and bit-field reference |
| `/ga100/features` | Feature-centric reference, e.g. ECC, PCIe, NVLink, SMs, HBM, MIG |
| `/ga100/compare` | Local dump import, decoding and side-by-side comparison |
| `/ga100/improve` | Card-specific improvement plan, candidate row changes, alternatives, blockers and verification checklist |
| `/ga100/cards` | Curated public card profiles and observations |
| `/ga100/research` | Claims, evidence, contradictions and open research questions |
| `/sources` | Source catalog, revisions, attribution and licensing |
| `/data` | Download schema, datasets, changelog and contribution instructions |

Every field, register, chain block and evidence item should have a stable deep-linkable identifier.

## 4. Core graphical explorers

### Logical chain explorer

Provide a zoomable/scrollable matrix of chains and their 16-bit blocks. Support chain selection, block range navigation, search and filtering. Only render documented dimensions as known; an encoding's maximum addressable range is not proof that every chain or block physically exists.

Click a block to open a detail panel with its binary and hexadecimal representations, individual bits, mapped fields, register references, evidence, known ambiguities and observations across example cards. When a dump is loaded, show observed records, the last effective record if decoding is unambiguous, superseded records and unknown bits. Do not infer a factory value merely from the earliest recorded override. Distinguish a full observed chain value from a partial reconstruction.

### Physical fuse explorer

Show the GA100 main array as an interactive grid of 512 physical rows, each 32 bits wide when supported by the selected architecture definition. Provide row hex values, expandable bit cells, known field overlays, record classifications and region annotations. Show RIR in its own address space, not as extra main-array rows. Show IFF records separately from ordinary FF records. Do not treat a missing row as a zero row.

For region boundaries, use architecture metadata and dump-specific evidence. The published sources differ on how they describe row 487; the stock IFF window can also vary. Keep these differences visible rather than silently hardcoding one universal layout.

### Register explorer

Provide a searchable address table and register detail pages with bit diagrams, aliases, access metadata if known, enumeration values and links to logical and physical mappings. Distinguish MMIO bit indices from chain bit indices and physical row bit indices. An official register definition alone does not prove a physical fuse location.

### Visual language

Use a dense engineering-tool layout: left navigation, large center data view and a right-hand details inspector. Support dark/light themes, monospace numeric values, keyboard navigation, hex/decimal toggles, and accessible labels. Overlay semantic group labels on related bits, including fields spanning multiple blocks, with a selectable legend and search by alias/tag. Show mapping confidence, recommendation status and observed card state as independent indicators. Do not conflate observed bit values with mapping confidence. Use independent visual markers for known, unknown, disputed, changed, and unavailable data.

## 5. Database model

Use stable IDs, references between entities, explicit address spaces, and nullable unknowns. Do not use zero as a placeholder for unknown positions.

| Entity | Required content |
|---|---|
| Architecture | ID, chip, supported SKUs, macro definitions, documented dimensions, layout revisions |
| Macro/region | Address space, row/bit width, range or boundary rule, evidence |
| Register | Architecture, name, aliases, address, width, register fields, source references |
| Field | ID, canonical name, aliases, category, description, links to claims |
| Mapping claim | Field ID, mapping kind, location, bit range, polarity/semantics if known, applicability, confidence, evidence IDs |
| Card profile | Architecture, marketed SKU, memory size, board revision if known, pseudonymous ID, provenance |
| Snapshot | Card ID, capture time, tool/version, observed state (stock/modified/unknown), raw rows, registers, capture completeness |
| Observation | Snapshot or experiment ID, field, observed value or result, context and evidence |
| Evidence | Source ID, exact locator, date, author attribution, claim supported/refuted, notes |
| Source | URL, revision/commit, retrieval date, author, license/redistribution terms |
| Bit group | ID, related fields, possibly disjoint slices across blocks/rows/registers, tags, rationale, group semantics and evidence |
| Experiment | ID, distinct tester or anonymized contributor, card/snapshot references, conditions, before/after data, functional test, outcome and evidence |
| Improvement | ID, desired feature state, policy classification, applicability, prerequisites, conflicts, dependency IDs, recipe alternatives, supporting/refuting evidence and verification criteria |
| Recipe | ID, improvement ID, mechanism (FF, FPF, IFF, software, manual research), typed declarative operations, risk, preconditions, expected effects, scope and independent test outcomes |
| Plan result | Input snapshot fingerprint, data release, chosen targets, ordered candidates, expected state, unresolved blockers, warnings, evidence IDs and excluded alternatives |

Mapping claims must support multiple independent location types:
- `physical`: macro, row, bit range, optional primary/redundant relationship
- `chain`: chain ID, absolute bit or block and intra-block bit range
- `register`: register ID, bit range
- `runtime`: observed feature/state or software-dependent relationship

A field may span blocks or have more than one alternative mapping claim. Keep alternatives as separate records. Derive masks and coordinate conversions from documented ranges; validate them. Represent uint32 values as normalized fixed-width hexadecimal strings in data interchange. Preserve original raw input and parsing diagnostics locally.

### Example research entry (illustrative, not a verified hardware mapping)

```json
{
  "id": "ga100.ecc.enable",
  "architecture": "ga100",
  "name": "ECC_EN",
  "category": "memory.ecc",
  "claims": [
    {
      "id": "ga100.ecc.enable.physical.community",
      "kind": "physical",
      "confidence": "contested",
      "location": null,
      "evidenceIds": [],
      "note": "Populate only after examining the actual source and recording its precise locator."
    }
  ]
}
```

This illustrates how incomplete research should be represented. Do not ship the empty example as verified seed data.

## 6. Evidence and confidence

Every published mapping claim needs at least one source locator. Use separate dimensions for mapping confidence and observed feature behavior:

- Mapping confidence: `documented`, `corroborated`, `reported`, `inferred`, `contested`, `unknown`.
- Functional evidence: `not_tested`, `reported_working`, `independently_reproduced`, `reported_failed`, `mixed`.
- Scope: architecture, SKU/board revision, firmware/driver version, capture state and test conditions where relevant.

A source can support one layer without proving another. For example, a named ECC register in NVIDIA's header, a proposed physical mapping, an enabled register readback and functioning error correction are four distinct claims. A wiki repeating a GitHub finding is not independent confirmation. Display contradictions and historical revisions; never overwrite a disputed claim with a single undocumented conclusion.

### Independent confirmation and conflicts

Count independent experiments, not citations or GitHub stars. A primary source and five mirrors of its result are one evidence lineage. Record a pseudonymous tester ID, experiment ID, scope and origin ID; expose counts of independent supporting and refuting tests. Derive a reproducibility badge only from comparable, independent functional tests (default policy: at least two distinct testers with independent experiments; allow stricter policy per improvement). Maintain mapping confidence separately from functional reproduction. A reviewer may mark a claim contested even when there are more supporting reports than failures; do not resolve scientific disagreements by majority vote.

Each bit group should expose tags such as subsystem, feature, permanent/volatile mechanism, target SKU, polarity if known and evidence status. Related bits should be described and evaluated as a group when changing one alone is meaningless or unsafe. Model conflicting locations separately from mutually exclusive feature targets and overlapping edit conflicts. Each type has a different resolution rule.

## 7. Local dump import and comparison

Implement explicit adapters for pico-ga100vfi-console JSON, cmp170hx-ffcalc JSON and a documented generic CSV/JSON format. Inspect real upstream schemas and fixtures before implementing adapters; do not guess field names. Validate architecture, row ranges, widths, duplicate rows and capture completeness. Unsupported versions produce actionable errors without losing the original file.

The compare view supports two or more snapshots, including stock versus modified captures of the same card and different SKUs. Display:
- Physical row/bit differences, including missing data as unknown.
- Logical block changes where the source-defined decode is supported; preserve full record history and mark ambiguity or unsupported record classes.
- Register changes, field-level differences, and optional feature summaries with provenance.
- Identical/changed/unknown filters and CSV/JSON export.
- Local redaction preview for serial numbers, UUIDs, die IDs, board IDs, paths and any other potentially identifying metadata. Export only on explicit user action.

Never treat a different card's observed values as a universal reference or assume that a feature is functional based solely on an option bit. Use the imported snapshot as the input to the offline improvement planner; raw card-specific defect masks, missing observations and capture provenance must carry through. No hardware commands or direct device interaction.

## 8. Card-specific improvement planner (milestone 2)

### Recommendation policy

Each improvement has an explicit community-reviewed classification, independent of whether its mapping is correct or whether it has worked before:

| Classification | Default behavior |
|---|---|
| `recommended` | Automatically include as a candidate only when applicable, sufficiently evidenced, and all prerequisites are satisfied |
| `optional` | Display separately; include only after the user opts in (e.g. alternative feature tradeoffs or identity changes) |
| `experimental` | Display evidence and unresolved questions; exclude from default plan |
| `discouraged` | Explain known failures or downsides; never include by default |
| `unknown` | Insufficient evidence for a recommendation; research only |

A recommendation is not a universal guarantee of benefit. Classify benefits relative to a goal (compute, memory, reliability, connectivity, compatibility), SKU and tested conditions. Record tradeoffs, irreversibility, confidence, rationale and review date. A `recommended` label is necessary but not sufficient for automatic selection. A disputed mapping, missing defect information, unmet dependency, conflicting change, incomplete input or ambiguous row layout blocks automatic inclusion even if the feature is desired. Present reported and experimentally supported alternatives without claiming that every card can achieve them.

### Declarative recipes

Use a typed, declarative DSL rather than arbitrary scripts or executable expressions embedded in YAML. Support exact feature-state predicates, equality/masked comparisons, required fields, card-specific constraints, dependencies, conflicts and expected observations. Design separate schemas for ordinary FF records, physical FPF deltas, IFF/volatile state and documentation-only/software alternatives. Include an explicit unsupported mechanism for RIR and other unresolved formats until their semantics are implemented and tested. Do not mix these mechanisms or silently reinterpret records across them.

For verified and supported mappings, the offline planner should be able to derive the proposed FF record candidates, affected blocks and candidate physical placement from the uploaded baseline; FPF candidates must display the physical row, original value, proposed delta and expected result separately. An FPF entry is not an FF record, and a documented register value is not automatically a physical fuse mapping. Do not invent a row, bit, polarity, allocation rule or formula when it is missing or disputed. Never copy a complete word or defect mask from an unrelated card as a default. Do not offer device commands, controller sequences or automatic programming.

### Planner pipeline

1. Validate the imported dump and architecture/SKU applicability, identify baseline completeness, and distinguish observed, reconstructed, unknown and conflicting states.
2. Evaluate each improvement's current state (`already_present`, `eligible`, `optional`, `experimental`, `blocked`, `not_applicable`, `unknown`) using documented predicates. An already-present target requires adequate observations, not merely absence of a contrary value.
3. Select eligible recommended improvements for the selected goals; let the user explicitly select optional candidates and choose among mutually exclusive alternatives. Explain all exclusions.
4. Resolve dependencies and ordering, then combine compatible edits to shared logical blocks. Detect contradictory target bits, incompatible alternatives, missing prerequisite data, allocation collisions, unsupported row types and invalid transitions. Preserve unrelated observed bits and card-specific defect constraints. Never treat unknown bits as zero.
5. Derive candidates using source-backed semantics only. Simulate the proposed logical/physical changes offline, including superseded records and effective-state consequences when supported. Distinguish `already_present`, `proposed`, `manual_review` and `blocked` at operation level. No proposed state should be displayed as a measured result.
6. Show a human-reviewable ordered plan, baseline fingerprint, current/desired values, FF words or FPF row deltas where legitimately derivable, affected fields, rationale, evidence, estimated resource usage and remaining space if known, warnings, dependencies, conflicts, and separate post-change readback/functional verification criteria. Export a clearly labeled analysis report as JSON/CSV/Markdown, not an executable burner input. Unknown or contested changes stay in a research/blocked section rather than becoming executable instructions.

### Planner interface

Three areas: card overview and goal selection; grouped improvement cards with status, evidence count and recommendation; selected-plan inspector with before/after bit diagrams and proposed row changes. Each candidate links back to the exact field, mapping claim, recipe and experiments. Show alternative recipes (including software-only alternatives) when documented. A comparison or simulation never substitutes for functional verification. Include a prominent reminder that permanent OTP modifications cannot be undone and that the website does not establish a card's physical health.

Illustrative example: PCIe may be already present; a memory improvement may be blocked because defect evidence is missing; ECC may be experimental because physical mapping or functional results disagree. These are mock statuses for UI tests, not universal judgments about the features or a real card.

## 9. Declarative repository and contribution experience

```text
data/
  schema-version.yaml
  architectures/ga100/
    architecture.yaml
    regions.yaml
    registers/
    fields/
    groups/
    claims/
    improvements/
    recipes/
    experiments/
    sources/
    snapshots/
schemas/
scripts/                 # validate, normalize, generate search index and exports
src/                     # static website and offline analysis engine
tests/fixtures/          # synthetic and permitted sanitized fixtures
.github/workflows/       # PR validation, previews and Pages deployment
```

Example improvement file (`improvements/example.yaml`, synthetic fixture only; not a real hardware recipe):

```yaml
id: ga100.example.feature
architecture: ga100
title: Example feature
fieldIds: [ga100.example.field]
tags: [example, compatibility]
policy:
  classification: optional
  rationale: Demonstration of the schema only
  goals: [compatibility]
  reviewedAt: null
applicability:
  skuIds: []
  requiredObservationIds: []
requires: []
conflictsWith: []
recipeIds: []
evidenceIds: []
verificationCriteria: []
```

Provide similarly small examples for claims, bit groups, recipes, experiments and sources with JSON Schema validation. Make it possible to contribute one new mapping or experiment without modifying application code. Each detail page should offer an Edit on GitHub link to its canonical YAML file; offer a local form that produces valid YAML for new submissions without needing GitHub credentials or backend. Add PR templates for new claims, reproduction reports, contradictions and recommendation changes. Keep reviewers' decisions and original evidence traceable in Git history.

CI must validate IDs, reference integrity, schema compatibility, coordinate ranges, masks, supported predicate/operator types, dependency cycles and normalized output reproducibility. Overlapping or contradictory research claims are allowed when identified, but internally contradictory selected plans must fail validation. PRs display a generated change summary (affected fields, confidence/recommendation changes, added evidence and impact on fixture plans). Publish only merged data via GitHub Actions and GitHub Pages; expose the deployed commit ID and dataset version in the UI and exports. Do not expose secrets in untrusted PR workflows.

## 10. Initial research sources

Review these upstream sources, pin revisions where possible, respect licenses, attribute derived facts and avoid wholesale copying of prose or proprietary dumps.

Primary seed priorities (inspect these first and record exact commit/file/section references):

- GA100 FF tools: https://github.com/kprinssu/ga100-ff-tools — structured field map, per-card planning concepts, decode/replay tests and supported plan semantics.
- Kate Land's original blog: https://blog.kate.land/posts/using-voltage-glitching-to-unlock-the-a100/ — original chain/block research and experimental evidence. Companion repository: https://github.com/kate-land/ga100vfi.
- pico-ga100vfi-console: https://github.com/portz3r0/pico-ga100vfi-console — field annotations, dump format, record history, existing feature classifications and source evidence. Import its claims with their original verification labels and provenance, not as unconditional recommendations.

Cross-reference and extend with the following sources:

1. NVIDIA GA100 register definitions: https://github.com/NVIDIA/open-gpu-kernel-modules/blob/main/src/common/inc/swref/published/ampere/ga100/dev_fuse.h
2. CMP Wiki fuse reference: https://cmp.wiki/wiki/Fuse_reference:_every_field_and_how_to_compute_it
3. CMP Wiki floorsweep research: https://cmp.wiki/wiki/Fuses_and_floorsweep_maps
4. CMP Wiki research archive: https://cmp.wiki/wiki/CMPGlitch_fuse_research_archive
5. CMP Wiki reference library: https://cmp.wiki/wiki/Reference_library
6. pico-ga100vfi-console (dump schema and read-only inspector): https://github.com/portz3r0/pico-ga100vfi-console
7. cmp170hx-ffcalc (documented mapping and decode behavior): https://github.com/sayhellotojungle/cmp170hx-ffcalc
8. GA100 fuse research (raw evidence and mapping documentation): https://github.com/ahnguyen17/ga100-fuse-re

Initial coverage: ECC and row remapping, PCIe and device identity, GPC/TPC/PES, FBP/FBPA/FBIO, HBM, NVLink, MIG, media engines and register access metadata. Keep an explicit unknowns list. Do not equate absence in a source with absence in hardware.

## 11. Contribution workflow details

Versioned data lives under `data/architectures/ga100/` (architecture, regions, registers, fields, claims, evidence, sources, public snapshots). Generate the web index and exports from this single source of truth. Add a contribution template requesting the exact claim, evidence, scope, tool/firmware versions and permission to publish any attached dump. CI rejects missing references, out-of-range bits, inconsistent masks and duplicate IDs; legitimate competing mappings remain allowed and visibly flagged. Community submissions are reviewed before publication.

## 12. Implementation order and acceptance criteria

1. Scaffold the site, schemas, validation, search and navigation; seed a small real source-backed GA100 dataset. Create a README, CONTRIBUTING.md and architecture decisions document.
2. Build the interactive logical, physical and register explorers with deep links and confidence indicators.
3. Implement source-backed dump adapters, local comparisons, redaction and exports.
4. Add research and feature views, a public card catalog with permitted examples, and data downloads.
5. Add CI, automated tests, accessibility checks and static deployment instructions; ship the reference/explorer MVP.
6. Implement the improvement DSL, eligibility engine, conflict and dependency resolver, and offline candidate simulation. Start with small source-backed supported features. Add explicit blocked states for unresolved features and manual-review paths for irreversible candidates.
7. Add the planner UI, report exports, PR change summaries and regression fixtures; keep unsupported mechanisms research-only until evidence and implementation are sufficient.

MVP is done when a user can search for ECC or a register name/address, inspect its sourced mapping claims, navigate to a linked physical row or logical block if known, import two valid dumps without network transfer, inspect their differences and export a comparison. Disputed and unknown data must be visible rather than guessed. Include tests for bit 31, multi-block fields, missing vs zero values, repeated records, ambiguous region boundaries, malformed files, and conflicting claims. Test private imports with the network disabled after the app loads.

Milestone 2 acceptance: Given a valid dump, classify already-present, recommended, optional, experimental and blocked improvements. Show the evidence and reasons for each, generate reviewable supported FF/FPF candidate differences only when prerequisites are met, and export a reproducible analysis report. No unknown or contested recipe may become a default plan operation. Add tests for incomplete dump, independent evidence deduplication, mixed outcomes, polarity uncertainty, mismatched card masks, shared-block edits, conflicting alternatives, dependency cycles, full allocation regions, non-reversible physical transitions and deterministic plan generation. The site must still work without any upload.

## 13. Explicit non-goals

No hardware control, fuse programming, voltage manipulation, automatic execution of an improvement plan, direct driver patching, or firmware flashing. Offline analytical plan generation and reviewable row candidates are explicitly in scope for milestone 2. No requirement to reproduce all upstream tools. No login or backend for the first release. No AI-generated mappings presented as facts. The database is a reference and analysis product, not an unlock utility.

Start implementation with the MVP rather than creating only a mockup. If the repository is empty, scaffold it. If it already contains an app, inspect and reuse its conventions when sensible. Run tests and the production build, and report what is implemented, what remains incomplete, and which source data was actually verified.
