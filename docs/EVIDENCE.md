# Verification signal and source review

The UI exposes **functional verification**, mapping confidence, recommendation policy, observation values and source attribution independently. A number is not a probability that a source or hardware change is correct.

## Functional verification signal

The catalog signal is 0 for no comparable functional tester, 25 for one, 65 for two, 85 for three or four, and 100 for five or more. The highest comparable group is displayed; unrelated test conditions are not added together. Comparable groups use an explicit reviewed key, SKU scope, board, firmware and driver context. Duplicate origins are deduplicated and a tester contributes at most once to each outcome. Five cards from one lab are one tester.

Mixed outcomes within a comparable group or a contested mapping cap the signal at 25. A source page can include disputed findings; a field view evaluates disputes only for that field. Differently scoped failures remain visible without being relabeled as a failed reproduction of another test. Readback-only and mapping reports contribute **zero functional points**, though they remain useful and separately counted. Citations and wiki mirrors do not add functional points. Scores never enable a recipe or promote an improvement to recommended.

The signal is intentionally a coarse, transparent catalog-coverage heuristic. Scope, exact source locators, original verification labels, conflicts, independent tester counts and practical prerequisites take precedence over the number. The data release contains only a small number of identifiable reporting lineages, so it does not claim widespread independent reproduction from the number of cards mentioned in a report.

## Bounded source crawl reviewed for 0.2.0

Reviewed on 2026-11-29. Exact retrieval hashes live in source YAML; the raw research cache is ignored and not published.

| CMP Wiki page | Pinned revision | Use |
| --- | --- | --- |
| Fuse reference: every field and how to compute it | 2596 | Mask relationships, source labels and constraints |
| Fuses and floorsweep maps | 2597 | Card-specific observations and factory data |
| Full SM unlock | 2595 | Compute context, runtime masks and ordering |
| NVLink | 2621 | Mask readback versus working links, prerequisites and scoped failures |
| ECC | 2590 | Conflicting physical interpretations and functional uncertainty |
| Unlock without bricking | 2674 | Constraint and baseline review |
| CMPGlitch fuse research archive | 1902 | Historical source index; no independent confirmation inferred |
| Reference library | 2650 | Upstream discovery; not another experiment |

Followed the wiki's primary lab reference to `darkmaniac7/cmp170hx-8gb-vfi-tools` at `f422f80a716fff2c1dc112abcf2e9d43a04b6614`, inspecting `docs/GUIDE.md` results, ordering and cold-boot constraints. The earlier pinned ffcalc/ga100-ff-tools and original Kate Land article remain separate sources with their original lineage. No card values are promoted to universal targets.

The bounded crawler respects the site's robots policy and stores revisions, headings, hashes and upstream links under `.research/wiki-crawl/`. Reviewers author small factual YAML entries explicitly; it cannot write canonical mappings or recommendations. No article prose, private lab captures, firmware, or programming commands are exported by this application.

Follow-up OTP/IFF research adds pinned ffcalc hard-row correlations, ahnguyen17's two-card numerical anchors and IFF limitations, credited Allspark notes, Pico's SS0/SS1 examples and selected historical register addresses recovered from the public archive. Mapping evidence and upstream verification labels do not create synthetic functional experiments or increase tester counts. See [OTP-IFF.md](OTP-IFF.md) for scope, archive digest and unresolved assignments.
