# Research sources

This is the detailed source-review index. For a first look at the app, start with [the README](../README.md). Exact locators, reuse notes and evidence lineage live in the canonical source/evidence YAML.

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
| CMP Wiki bounded crawl | Eight revision-pinned pages covering floorsweep, SM, NVLink, ECC, constraints, archive and reference library; see [review details](EVIDENCE.md) |
| darkmaniac7/cmp170hx-8gb-vfi-tools | `f422f80a716fff2c1dc112abcf2e9d43a04b6614`; primary lab results, mask relationships, ordering, external driver constraints and credited Allspark notes |
| ahnguyen17/ga100-fuse-re | 74dfb1666e35d87c9460c99c8d209330700a5aee; two-card hard-FBP anchors and IFF decoder/timing limits |
| CMPGlitch public archive | CMPGlitch-20261115-cmpwiki.zip; SHA-256 in source YAML; selected historical ga100vfi register addresses |
| NVIDIA GA100 dev_fuse.h | `41595798880394d9c6fa5e76b37ffc1bc428cfb2`; ECC_DRAM MMIO readout and NVDEC register definition |

No wholesale article copies, private lab datasets, or real-card captures are redistributed. Closely related sources retain shared origins. The four-die PCIe report is one aggregate report, not four independently identifiable testers.

Source and field views expose a transparent functional-verification signal alongside cited sources, report lineages, distinct comparable testers, scoped failures and readback-only results. It is a catalog-coverage heuristic, not a truth probability or a recommendation. [Scoring and crawl policy](EVIDENCE.md) explain the calculation and limitations.

