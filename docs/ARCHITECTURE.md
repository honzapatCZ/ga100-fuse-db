# Architecture decisions

## Static, local and declarative

React/TypeScript/Vite generates a static bundle; hash routing permits static hosting under a repository prefix. The browser imports a generated database, never executes YAML expressions. YAML entities, not UI conditionals, define fields, coordinates, groups, evidence, improvements and recipe operations. Adding an unsupported architecture codec or upstream file format requires an engine adapter, while adding mappings for a supported architecture does not require UI code.

`src/domain/schema.ts` is the versioned schema definition. Zod strict objects reject unknown keys/operators, and `scripts/build-data.ts` generates JSON Schema, search index, normalized exports and canonical YAML mirrors. The build parses safe core YAML with duplicate-key detection and aliases disabled. CI compares byte-for-byte normalized output. Build provenance is separate from the content-addressed, deterministic database revision.

## Unknowns and address spaces

Interchange values are fixed-width uint32 strings. BigInt performs masks and shifts without signed-bit-31 or precision loss, including fields spanning blocks. Runtime imports normalize uint32 integer/hex forms but retain original text locally. Missing/unreadable observations are `null` or absent and never zero-filled. A chain's observed override history is not a factory value.

Main and RIR macros have separate coordinate spaces. FF decoding applies only to the main FF interval; IFF instructions are classified and displayed separately, not replayed as ordinary FF. Without a valid captured IFF_RECORD, the common 222–486 interval can be inspected but effective replay and allocation remain unresolved. Row 487's conflicting source descriptions remain separate region evidence. Complete replay requires every row in the captured FF interval to be observed. This conservative rule avoids labeling a partial chain reconstruction effective.

## Provenance and independence

Mapping confidence, functional evidence, recommendation and card observations are separate types/UI labels. Claims can compete indefinitely. The engine deduplicates evidence origins and testers within comparable experimental groups; publications/mirrors do not become independent tests. Mixed outcomes block automatic operations. Reviewer judgments such as contested mapping override numerical support.

## Planner

The only executable logic is application code implementing a closed DSL: required/equality/masked equality predicates; mapped FF field edits; mapped FPF set targets; explicitly unsupported research/IFF/RIR/software operations. There is no eval, script field or arbitrary expression.

The pipeline evaluates observations and scope, excludes policy/evidence failures, resolves dependencies, combines compatible target slices, detects conflicts, allocates only after a complete contiguous captured baseline, and replays FF candidates through the same decoder. FF record values preserve all unrelated baseline bits. FPF candidates separately show original word, 0→1 delta and result; physical clearing is rejected. Unsupported mechanisms never turn into ordinary FF records. All candidates are non-executable manual-review artifacts, never measured state.

Recipes using `fromObservation` bind to observations in the input snapshot. FF operations can declare `protectObservation` to require that their target preserve every set bit in that same snapshot's defect mask; missing masks and targets clearing protected bits block the plan. Cross-card copying is not supported. `eq_observation`, `paired_masks`, and `live_units` predicates check readback consistency, partition pairing, and live GPC/TPC/PES relationships. Declarative `order` priorities combine with the maximum priority when fields share a block, so the shared record satisfies all ordering constraints. Coordinated mask recipes are available for the scoped 8GB source reports; physical-health checks remain outside the application.

## Interactive reference and evidence signals

The green base theme is independent of semantic overlays. Stable category-based map colors identify field families; numeric values, selection outlines, and dispute hatching remain distinct layers. Alternative modes show captured values or confidence. Hover and keyboard focus highlight a field across blocks and show a compact attributed preview; clicking pins canonical source details. Unknown values never become zero to fill a diagram.

Verification scoring uses only comparable independent functional testers, with separate origin lineages and readback reports. It never changes mapping confidence or plan policy. Scores on source pages describe the scope of imported reports, not the reliability of every statement on that source. Field-specific disputes are evaluated on that field, not inherited merely because one broad source also mentions a contested subject.

## Privacy and hosting

Private data exists only in React memory. No localStorage, IndexedDB, network export, analytics, hardware/device API or service account exists. The initial app assets and build metadata are static requests. A redaction allowlist removes all private metadata and raw observation values; raw comparison and plan reports are separately labeled private. JSON/CSV/Markdown exports require a user action. CSV cells are escaped against spreadsheet formula interpretation.

Actions PR checks have read-only repository permission and no secrets. Pages deployment uses a separate trusted main-only workflow and environment. CI publishes a PR artifact with static preview build and change report; it does not deploy arbitrary untrusted pull-request code.

Actions references use full official commit SHAs; update proposals are reviewed through Dependabot. Timeouts bound workflow jobs, and new validation runs cancel superseded runs on the same PR/ref. Repository-level branch protection and private reporting require separate owner configuration, described in `MAINTAINERS.md`.

`scripts/build-notices.ts` checks installed production dependency versions against the lockfile and collects their full license/notice files. Dev and production builds emit those notices, project licensing and community documentation into ignored public outputs. Missing runtime license text fails the build rather than silently omitting required attribution. Source-specific research reuse terms remain attached to canonical source records.
