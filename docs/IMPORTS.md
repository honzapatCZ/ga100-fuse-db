# Supported local capture formats

All formats are validated, limited to 8 MB, retain original input locally, and reject out-of-range values, duplicate coordinates, inconsistent register aliases, unsupported architectures/SKUs and unrecognized declared versions. Files remain in memory only. Bare numeric strings are decimal; hex requires `0x`. No import infers missing rows or defect masks as zero. No SKU defaults to 8GB.

## pico-ga100vfi-console

Inspected `11eb41f7fc2477c01556ad1fc7d5a94b8e72e490`, `host/ga100vfi/fusedump.py`, `dump_card` lines 338–468. The supported file is the produced **dump.json**:

```json
{"device":"0x20c2","bdf":"private","started":"2026-11-01T12:00:00","rows":{"0":2147483648,"1":"TIMEOUT"},"shadow":{"GPC_DISABLE":5},"status":{"IFF_RECORD":33227240}}
```

`rows` is an object, with decimal (or normalized hex) row keys and uint32 values. `TIMEOUT`, `ERR ...`, and null are unavailable. `shadow` and `status` are register maps. Device IDs 20c2/2082/20b5 identify the adapter's supported SKU contexts. Register aliases are data-driven; unknown names are preserved without assigning them a physical mapping. The separate `hex_window_0x820000.txt` is **not included in dump.json** and is not guessed into the JSON adapter. Historical TPC labels are not used to invent a defect mask. No derived upstream capacity summary is trusted as a measured observation.

`ga100-ff-tools/ff_dump.py` emits a different rows-array format; this release intentionally reports it unsupported instead of treating it as pico JSON.

## cmp170hx-ffcalc

Inspected `8242bfef696aa92e759238778f9836e06f26ee7f`, `ffcalc/dump.py` (`normalize_rows`, `normalize_words`, `load_dump`) and its synthetic sample builder:

```json
{"sku":"8gb","ff_rows":{"222":"0x800009C2","223":0},"option_words":{"gpc_disable":5},"info":{"iff_record":"0x01FB01E8"},"uuid":"private"}
```

The supported shape uses `ff_rows`, `option_words`, `info`, `sku` (`8gb`/`10gb`), and optional metadata. Integer and 0x-string row/word values are supported. Missing SKU stays unknown. Tool-derived `burn` or plan files are not snapshots. These upstream formats do not declare a stable schema version; the adapter records its pinned shape. Any explicit unknown version is rejected, and shape drift must be reviewed against a new upstream revision.

## Generic v1 JSON

```json
{
  "format": "fusedb.snapshot",
  "schemaVersion": 1,
  "architecture": "ga100",
  "sku": "cmp170hx-8gb",
  "cardId": "local-pseudonym",
  "state": "unknown",
  "capturedAt": null,
  "rows": [{"macro":"main","row":0,"value":"0x80000000"}, {"macro":"rir","row":0,"value":null}],
  "registers": {"ga100.reg.iff_record":"0x01FB01E8"}
}
```

Rows must be explicit array records. Omitted or null values are unknown. `state` may be `stock`, `modified`, `synthetic` or `unknown`; this is supplied capture provenance, not a verified factory baseline. Registers can use a canonical ID, name, address or documented alias. Claimed feature states and metadata are not promoted to measured observations. Completeness is recomputed from observed rows, not trusted from a supplied label.

## Generic v1 CSV

```csv
architecture,sku,macro,row,value
ga100,cmp170hx-8gb,main,0,0x80000000
ga100,cmp170hx-8gb,main,1,
ga100,cmp170hx-8gb,rir,0,0x00000000
```

Exact header, five unquoted cells per record; all records must share architecture/SKU. Empty value is unknown. This deliberately narrow format has no metadata or register assertions. A CSV-only snapshot cannot establish an IFF boundary and therefore cannot produce FF placement candidates.
