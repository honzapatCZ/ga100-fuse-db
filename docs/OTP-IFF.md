# Regular OTP and IFF research

The canonical YAML distinguishes logical FF destinations, physical OTP positions, register observations and IFF examples. A register address is not a physical fuse map. All imported coordinates retain evidence, source labels and limitations. No new OTP or IFF programming recipe is enabled by this research.

## Regular OTP

The pinned [ffcalc hard-row catalog](https://github.com/sayhellotojungle/cmp170hx-ffcalc/blob/8242bfef696aa92e759238778f9836e06f26ee7f/ffcalc/hardrows.py) reports positions correlated across its samples:

| Field | Primary physical bits | Redundant copy |
| --- | --- | --- |
| FBP_DEFECTIVE | row 26, bits 16–27 | row 27 |
| PES_DEFECTIVE | row 34, bits 20–31 → field 0–11; row 36, bits 0–11 → field 12–23 | rows 35 and 37 |
| TPC_GPC2_DEFECTIVE | row 22, bits 11–18 | row 23 |
| TPC_GPC4_DEFECTIVE | row 24, bits 3–10 | row 25 |
| TPC_GPC5_DEFECTIVE | row 24, bits 21–28 | row 25 |

These are reported mappings, not documented NVIDIA definitions or universal functional results. [A separate two-card analysis](https://github.com/ahnguyen17/ga100-fuse-re/blob/74dfb1666e35d87c9460c99c8d209330700a5aee/artifacts/ga100-ff-decode-report.md) supplies a numerical FBP row-to-shadow anchor, while explicitly limiting causal conclusions. That rig used an ASUS Z10PE-D8 WS with Hynix 8GB and Samsung 10GB cards, cmpunlocker and nvidia-open 610.43.03; it is not a broad compatibility survey.

TPC_GPC1 has three candidate offsets; TPC_GPC7 and GPC have two covarying locations. FBPA/FBIO/ROP_L2 have three physical 24-bit slots whose ownership cannot be separated by the sample values. YAML retains each possible assignment with `inferred` confidence and competing claims. This does not mean the three physical slots are themselves imaginary alternatives. No automatic choice is made. TPC_GPC0/3/6, NVLink and SYS_PIPE locations remain explicitly unknown because the available sample values do not discriminate them.

Physical fields can use `fieldBits` and `continuation` slices. The explorer finds every slice and links its row. Extraction requires every slice of the chosen primary or redundant claim; a missing row returns unknown. Copies are never silently merged. Multi-row FPF candidate generation is blocked. Source copy conventions do not establish which copy is authoritative: ffcalc reports several differing factory pairs without classifying them as corruption.

The credited [Allspark column table](https://github.com/darkmaniac7/cmp170hx-8gb-vfi-tools/blob/f422f80a716fff2c1dc112abcf2e9d43a04b6614/docs/ALLSPARK.md) adds reported VGX, OpenGL, DP-control undo and TTU/poison positions. Their polarity and functional effect remain unknown here. The Pico console's direct TTU control is explicitly labeled UNVERIFIED; its source label is retained. Existing ECC conflicts are unchanged.

## IFF

The [Pico compute-unlock examples](https://github.com/portz3r0/pico-ga100vfi-console/blob/11eb41f7fc2477c01556ad1fc7d5a94b8e72e490/host/ga100vfi/advanced_unlocks.py#L184-L211) report two-word SS0/SS1 boot macros. The upstream VERIFIED / TESTED_EXTERNAL labels are preserved as reported evidence. Their rows and values are source-specific examples, not free-space placement guidance or universal values.

`record_pattern` YAML records the exact words, roles, example rows, target attribution, scope and limitations. Open **Physical array → IFF research** to inspect them. With an imported in-scope dump, the application checks consecutive captured words within the record address space. Matching does not prove execution or performance. Missing or different words do not establish feature incompatibility. Unknown words remain raw: the application does not infer register targets from address-shaped data. Once an unsupported IFF macro appears inside the FF pool, later operands/words are treated as ambiguous and effective FF replay is withheld.

Allspark's SW-IFF transport describes runtime software-injected FF overlays. It is distinct from persistent boot IFF macros and depends on runtime gates and reset state. The [two-card IFF review](https://github.com/ahnguyen17/ga100-fuse-re/blob/74dfb1666e35d87c9460c99c8d209330700a5aee/artifacts/vram-sweep.md#L64-L70) finds no validated general decoder or VRAM-limiting instruction, and does not establish START writability, retention or a usable host timing window. These limits are searchable research records, not an unlock plan.

## Historical catalog recovery

Selected register addresses were recovered from `CMPGlitch/ga100vfi/gpu0-registers/crates/gpu0-capture/data/ga100-options.json` in the [public CMPGlitch archive](https://cmp.wiki/wiki/CMPGlitch_fuse_research_archive). Its ZIP SHA-256 is `2ab2e92effeca688acf59cfc04ae587cf3d01f16795d50fcbdbeade13e4a5e76`. This recovers factual entries from Kate's historical catalog, not new physical mappings. The original lineage is retained, so archive mirrors do not count as independent verification. No archive executables or real card captures are bundled.
