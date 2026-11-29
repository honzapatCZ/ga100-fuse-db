# Contributing to FuseDB

Canonical contributions belong in `data/architectures/<architecture>/`. Use one small YAML file per entity; never edit `src/generated/` or JSON/CSV exports by hand. A mapping addition needs no frontend edit.

Please follow the [code of conduct](CODE_OF_CONDUCT.md). For bugs and questions, see [SUPPORT.md](SUPPORT.md); report vulnerabilities through [SECURITY.md](SECURITY.md). Documentation, source review, accessibility fixes and synthetic fixtures are welcome without access to hardware. Use Node 24 (`.node-version`) and `npm ci` for the supported development environment.

1. Fork the repository and create a branch.
2. Copy the shape of an appropriate YAML entity, or use **Data & contribute** in the local app to generate a schema-checked draft. Copied values are examples, not evidence for your claim; replace them.
3. Give every entity a stable, unique lowercase ID and `schemaVersion: 1`. Quote every uint32 as eight uppercase hexadecimal digits, for example `"0x80000000"`. Use `null` for unknown positions, dates, values, and metadata. Do not use zero as an unknown placeholder.
4. Add a source with author, exact revision/commit (or retrieval digest), retrieval date, URL and licensing/reuse terms. Add an evidence record with an exact file/line/section locator, original upstream label, origin lineage and notes. Link all mapping claims to evidence.
5. Keep MMIO, absolute chain bits, physical main-array row bits, RIR and runtime values separate. Register names do not prove physical locations. Define only documented chain blocks; the codec's representable address space is not a dimension measurement.
6. Add competing claims as separate records. Preserve the old evidence. Use `conflictsWith` for competing locations and `contested` when appropriate. Mutual target conflicts belong on improvements; overlapping edit conflicts are detected during planning.
7. For a reproduction, record a pseudonymous tester, experiment ID, origin, card scope, before/after conditions, firmware/driver, functional test and outcome. A mirror shares its original lineage. Only comparable independent tests with distinct testers can satisfy the reproduction threshold. An option-bit readback is not a functional test.
8. Recommendation changes require an explicit rationale, goals, scope, review date, tradeoffs, dependency/conflict analysis, supporting/refuting experiments and verification criteria. Never call an improvement universally applicable. The initial dataset deliberately has no community-reviewed recommended recipes.
9. Real card captures require explicit redistribution permission and a redaction review. Include tool/version, capture state and completeness. Serials, UUIDs, die/board identifiers, paths, register values and raw fuse patterns can identify a die. The application's redacted summary intentionally excludes all raw observations. Do not submit private captures as fixtures. Synthetic fixtures must remain labeled synthetic and never count as evidence.
10. Run the following, then include the modified YAML, updated JSON Schema when its definition changes, and any meaningful regression fixtures in your PR:

```sh
npm ci
npm run data:build
npm run data:check
npm test
npm run build
```

PR validation checks schema/reference compatibility, bounds, masks, recipe mechanism types, dependency cycles, contradictory recipe targets, export reproducibility and analysis regression tests. It produces a change summary including confidence/policy changes, added evidence and fixture-plan impact. Human review is still required for provenance, independence and recommendations.

The UI's YAML editor checks the entity schema and visible references. Full cross-dataset validation is authoritative in `npm run data:build`; editor success does not approve a finding. No contribution is submitted automatically and no account credentials are needed locally.

Experiments declare `testKind: functional`, `readback`, or `mapping`. A readback test cannot earn functional-verification points. Source scores are transparent catalog signals and never substitute for reviewing the exact claim and scope. See `docs/EVIDENCE.md`. New DEFECTIVE-derived recipes must validate matching captured readbacks, required card masks, coordinated relationships and record ordering; do not assume factory defaults or copy a different card's masks.

The repo uses MIT for project-authored code and schema. Record source-specific licensing terms rather than assuming that a publicly accessible page grants a redistribution license. Do not include copied proprietary headers, firmware or private dumps.

By contributing original code, documentation, schema or database entries, you agree to submit them under the project's MIT license unless maintainers explicitly accept different terms. Project-authored fictional capture fixtures use CC0-1.0 and must declare that permission. Retain third-party terms and attribution; do not relicense someone else's work. No CLA or DCO sign-off is required. You remain responsible for checking AI-assisted code, primary-source claims and reuse rights; generated claims do not count as experiments. [Maintenance and review](docs/MAINTAINERS.md) describes decision-making, recommendation review, repository settings and releases.

`public/data/`, `src/generated/` and the public contribution-guide mirror are ignored build outputs. Dev, test, typecheck and production build regenerate them. Commit canonical YAML and the JSON Schema, not generated exports. `data:check` validates canonical inputs and deterministic output in memory, so it works before generated folders exist. PR baselines are reconstructed from canonical YAML in Git.

Dev and production builds additionally run `npm run notices:build`, which mirrors root/community documentation, project notices and installed runtime dependency licenses into ignored `public/` files. Edit the originals. Dependency changes must retain their license texts in the deployed artifact.

Physical fields spanning rows use `fieldBits` and `continuation` slices; primary and redundant copies remain separate claims. These multi-row mappings are observation-only. `record_pattern` entries retain exact source words, roles, example rows and limitations; they do not define a general IFF instruction decoder or a burn recipe.
