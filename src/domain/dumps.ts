import { parseDocument } from 'yaml';
import { byKind, hex, numberOf, type Database, type OfKind } from './schema';

export type Snapshot = {
  id: string; architecture: string; sku: string | null; cardId: string | null;
  capturedAt: string | null; state: string; adapter: string;
  rows: Record<string, Record<string, string | null>>;
  registers: Record<string, string | null>; observations: Record<string, string | null>;
  metadata: Record<string, unknown>; diagnostics: string[]; raw: string;
  completeness: { observed: number; expected: number; full: boolean };
};
type Dict = Record<string, unknown>;
function object(x: unknown, label: string): Dict {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error(`${label}: expected an object`);
  return x as Dict;
}
export function uint(x: unknown, label: string, max = 0xFFFFFFFF): number {
  if (!(typeof x === 'number' || (typeof x === 'string' && /^(0x[0-9a-f]+|[0-9]+)$/i.test(x)))) throw new Error(`${label}: expected an integer or 0x-prefixed hexadecimal value`);
  const n = Number(x);
  if (!Number.isSafeInteger(n) || n < 0 || n > max) throw new Error(`${label}: outside 0..${max}`);
  return n;
}
export function importDump(raw: string, name: string, db: Database): Snapshot {
  if (raw.length > 8_000_000) throw new Error('File exceeds the 8 MB local import limit');
  let data: Dict;
  if (name.toLowerCase().endsWith('.csv')) {
    const lines = raw.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    if (lines.shift() !== 'architecture,sku,macro,row,value') throw new Error('CSV header must be architecture,sku,macro,row,value (no quoted cells)');
    const entries = lines.filter(Boolean).map((line, i) => { const a = line.split(','); if (a.length !== 5) throw new Error(`CSV line ${i + 2}: expected 5 cells`); return a; });
    if (!entries.length) throw new Error('CSV contains no observations');
    if (entries.some(e => e[0] !== entries[0][0] || e[1] !== entries[0][1])) throw new Error('CSV mixes architectures or SKUs');
    data = { format: 'fusedb.snapshot', schemaVersion: 1, architecture: entries[0][0], sku: entries[0][1] || null, rows: entries.map(e => ({ macro: e[2], row: e[3], value: e[4] || null })) };
  } else {
    try { data = object(JSON.parse(raw.replace(/^\uFEFF/, '')), 'JSON'); } catch (e) { throw new Error(`Invalid JSON: ${(e as Error).message}. Original text remains available locally.`); }
    const doc = parseDocument(raw, { uniqueKeys: true });
    if (doc.errors.length) throw new Error(`Duplicate or malformed JSON keys: ${doc.errors[0].message}`);
  }
  const generic = data.format === 'fusedb.snapshot';
  const ffcalc = !generic && 'ff_rows' in data;
  const pico = !generic && !ffcalc && 'rows' in data && ('shadow' in data || 'status' in data || 'bdf' in data);
  if (!generic && !ffcalc && !pico) throw new Error('Unsupported format. Choose pico fusedump dump.json, ffcalc snapshot JSON, or fusedb.snapshot v1 JSON/CSV. Plans are not dumps.');
  if (generic && typeof data.architecture !== 'string') throw new Error('Generic snapshots must explicitly declare architecture');
  if ('schemaVersion' in data && data.schemaVersion !== 1) throw new Error(`Unsupported schemaVersion ${data.schemaVersion}; this release supports v1. Preserve the file and add a versioned adapter.`);
  if ('version' in data && data.version !== 1 && data.version !== '1') throw new Error(`Unrecognized upstream version ${data.version}; supported upstream shapes are pinned in docs/IMPORTS.md`);
  if ('schema_version' in data && data.schema_version !== 1) throw new Error('Unsupported schema_version; add a versioned adapter');
  const architecture = String(data.architecture ?? 'ga100');
  const arch = byKind(db, 'architecture').find(x => x.id === architecture);
  if (!arch) throw new Error(`Unsupported architecture ${architecture}; no layout is assumed`);
  const s: Snapshot = {
    id: name, architecture, sku: null, cardId: typeof data.cardId === 'string' ? data.cardId : null,
    capturedAt: typeof (data.capturedAt ?? data.started) === 'string' ? String(data.capturedAt ?? data.started) : null,
    state: generic && ['stock', 'modified', 'synthetic', 'unknown'].includes(String(data.state)) ? String(data.state) : 'unknown',
    adapter: generic ? 'fusedb.snapshot v1' : ffcalc ? 'ffcalc (pinned shape)' : 'pico fusedump (pinned shape)',
    rows: Object.fromEntries(arch.macros.map(m => [m.id, {}])), registers: {}, observations: {}, metadata: {}, diagnostics: [], raw,
    completeness: { observed: 0, expected: arch.macros.find(m => m.id === 'main')?.rows ?? arch.macros[0].rows, full: false },
  };
  const sku = data.sku ?? (data.device === '0x20c2' ? '8gb' : data.device === '0x2082' ? '10gb' : data.device === '0x20b5' ? 'a100-80gb' : null);
  s.sku = sku === '8gb' ? 'cmp170hx-8gb' : sku === '10gb' ? 'cmp170hx-10gb' : sku === null ? null : String(sku);
  if (s.sku && !arch.skuIds.includes(s.sku)) throw new Error(`Unsupported SKU ${s.sku} for ${architecture}`);
  if (generic && data.schemaVersion !== 1) throw new Error('fusedb.snapshot requires schemaVersion: 1');
  const add = (macro: string, rowInput: unknown, value: unknown) => {
    const m = arch.macros.find(x => x.id === macro);
    if (!m) throw new Error(`Unknown macro ${macro}`);
    const row = uint(rowInput, `${macro} row`, m.rows - 1), key = String(row);
    if (key in s.rows[macro]) throw new Error(`Duplicate row ${macro}:${row}`);
    if (value === null || value === 'TIMEOUT' || (typeof value === 'string' && value.startsWith('ERR '))) {
      s.rows[macro][key] = null; s.diagnostics.push(`${macro}:${row} unavailable (${String(value)})`);
    } else s.rows[macro][key] = hex(uint(value, `${macro}:${row} value`));
  };
  if (generic) {
    if (!Array.isArray(data.rows)) throw new Error('Generic rows must be an array of {macro,row,value}');
    data.rows.forEach(v => { const r = object(v, 'row'); add(String(r.macro), r.row, r.value); });
  } else {
    if (Array.isArray(data.rows)) throw new Error('This pico adapter supports fusedump rows objects, not ff_dump.py rows arrays');
    Object.entries(object(ffcalc ? data.ff_rows : data.rows, 'rows')).forEach(([row, value]) => add('main', row, value));
  }
  const known = byKind(db, 'register').filter(r => r.architecture === architecture);
  const addReg = (key: string, value: unknown) => {
    const reg = known.find(r => [r.id, r.name, r.address, ...r.aliases].some(a => a.toLowerCase() === key.toLowerCase()));
    const k = reg?.id ?? key;
    const parsed = value === null || (typeof value === 'string' && value.startsWith('ERR ')) ? null : hex(uint(value, `register ${key}`));
    if (k in s.registers && s.registers[k] !== parsed) throw new Error(`Conflicting duplicate register ${key}`);
    s.registers[k] = parsed;
    s.observations[`register:${k}`] = parsed;
  };
  for (const dict of generic ? [data.registers] : ffcalc ? [data.option_words, data.info] : [data.shadow, data.status]) {
    if (dict !== undefined) Object.entries(object(dict, 'registers')).forEach(([k, v]) => addReg(k, v));
  }
  // User feature assertions are retained as metadata, never promoted to measured state.
  const excluded = new Set(['rows', 'ff_rows', 'shadow', 'status', 'option_words', 'info', 'registers']);
  s.metadata = Object.fromEntries(Object.entries(data).filter(([k]) => !excluded.has(k)));
  if (pico && data.en_sw_override_before !== undefined && data.en_sw_override_before !== 0 && data.en_sw_override_before !== '0x00000000') s.diagnostics.push('Override was active before capture; verify the upstream capture cleared it');
  s.completeness.observed = Object.values(s.rows.main ?? {}).filter(v => v !== null).length;
  s.completeness.full = s.completeness.observed === s.completeness.expected;
  if (!s.completeness.full) s.diagnostics.push(`Partial main capture: ${s.completeness.observed}/${s.completeness.expected} observed rows; missing rows stay unknown`);
  if (!s.sku) s.diagnostics.push('SKU unknown; planner applicability cannot be established');
  return s;
}

export function fromPublic(snapshot: OfKind<'snapshot'>, card: OfKind<'card'>, db: Database): Snapshot {
  return importDump(JSON.stringify({ format: 'fusedb.snapshot', schemaVersion: 1, architecture: snapshot.architecture, sku: card.sku, cardId: card.id, capturedAt: snapshot.capturedAt, state: snapshot.state, rows: snapshot.rows, registers: snapshot.registers }), snapshot.id, db);
}
export type DecodedRecord = { row: number; raw: string; type: 'FF' | 'IFF' | 'blank' | 'ambiguous'; chain: number | null; block: number | null; data: string | null; superseded: boolean };
export function layout(s: Snapshot, arch: OfKind<'architecture'>) {
  const reg = s.registers[arch.iffRegister];
  if (reg != null) {
    const value = numberOf(reg), start = value & 0xFFFF, end = value >>> 16;
    if (start > arch.ffStart && start < (arch.macros.find(x => x.id === 'main')?.rows ?? 0) && end >= start && end < (arch.macros.find(x => x.id === 'main')?.rows ?? 0)) return { ffStart: arch.ffStart, ffEnd: start - 1, iffStart: start, iffEnd: end, resolved: true, note: 'Boundary from captured IFF_RECORD; source disagreement remains documented' };
    return { ffStart: arch.ffStart, ffEnd: arch.conservativeEnd, iffStart: null, iffEnd: null, resolved: false, note: 'Invalid captured IFF_RECORD; boundary unresolved' };
  }
  return { ffStart: arch.ffStart, ffEnd: arch.conservativeEnd, iffStart: null, iffEnd: null, resolved: false, note: 'IFF_RECORD not captured; row 487 and the IFF window remain unresolved' };
}
export function decode(s: Snapshot, arch: OfKind<'architecture'>) {
  const l = layout(s, arch), records: DecodedRecord[] = [], blocks: Record<string, { lastObserved: string; effective: string | null; history: DecodedRecord[] }> = {};
  if (arch.codec !== 'ff16-v1') return { layout: l, records, blocks, complete: false };
  let complete = l.resolved && Array.from({ length: l.ffEnd - l.ffStart + 1 }, (_, i) => s.rows.main?.[l.ffStart + i]).every(v => v != null);
  let unsupportedSequence=false;
  for (const [key, raw] of Object.entries(s.rows.main ?? {}).sort((a, b) => +a[0] - +b[0])) {
    const row = +key;
    if (row < arch.ffStart || raw === null) continue;
    const value = numberOf(raw);
    const type = l.resolved && row >= l.iffStart! && row <= l.iffEnd! ? 'IFF' : row > l.ffEnd ? 'ambiguous' : unsupportedSequence ? 'ambiguous' : value === 0 ? 'blank' : value & 32 ? 'IFF' : 'FF';
    if(type==='IFF'&&row<=l.ffEnd)unsupportedSequence=true;
    const r: DecodedRecord = { row, raw, type, chain: type === 'FF' ? value & 31 : null, block: type === 'FF' ? (value >>> 6) & 1023 : null, data: type === 'FF' ? hex(value >>> 16) : null, superseded: false };
    records.push(r);
    if (type !== 'FF') continue;
    const blockKey = `${r.chain}:${r.block}`, previous = blocks[blockKey];
    if (previous) previous.history.at(-1)!.superseded = true;
    blocks[blockKey] = { lastObserved: r.data!, effective: complete ? r.data : null, history: [...(previous?.history ?? []), r] };
  }
  if (records.some(r => r.row <= l.ffEnd && r.type === 'IFF')) {
    complete = false;
    for (const b of Object.values(blocks)) b.effective = null;
  }
  return { layout: l, records, blocks, complete };
}
export function extractField(s: Snapshot, db: Database, claim: OfKind<'claim'>): string | null {
  const loc = claim.location;
  if (!loc) return null;
  if (loc.space === 'runtime') return null;
  const mask = (1n << BigInt(loc.bits.hi - loc.bits.lo + 1)) - 1n;
  if (loc.space === 'register') { const v = s.registers[loc.registerId]; return v == null ? null : hex((BigInt(v) >> BigInt(loc.bits.lo)) & mask); }
  if (loc.space === 'physical') {
    const parts=[{row:loc.row,bits:loc.bits,fieldBits:loc.fieldBits??{lo:0,hi:loc.bits.hi-loc.bits.lo}},...(loc.continuation??[])];
    let value=0n;for(const part of parts){const v=s.rows[loc.macro]?.[part.row];if(v==null)return null;const sliceMask=(1n<<BigInt(part.bits.hi-part.bits.lo+1))-1n;value|=((BigInt(v)>>BigInt(part.bits.lo))&sliceMask)<<BigInt(part.fieldBits.lo);}
    return hex(value);
  }
  const arch = byKind(db, 'architecture').find(a => a.id === s.architecture)!;
  const blocks = decode(s, arch).blocks; let value = 0n;
  for (let bit = loc.bits.lo; bit <= loc.bits.hi; bit++) {
    const block = blocks[`${loc.chain}:${Math.floor(bit / 16)}`]?.effective;
    if (block == null) return null;
    value |= ((BigInt(block) >> BigInt(bit % 16)) & 1n) << BigInt(bit - loc.bits.lo);
  }
  return hex(value);
}
export function matchRecordPatterns(s:Snapshot,db:Database){
  const arch=byKind(db,'architecture').find(a=>a.id===s.architecture);
  if(!arch)return [];
  const end=arch.macros.find(m=>m.id==='main')?.rows??0;
  const patterns=byKind(db,'record_pattern').filter(p=>p.mechanism==='IFF'&&p.architecture===s.architecture&&(!p.scope.skuIds.length||!!s.sku&&p.scope.skuIds.includes(s.sku)));
  return patterns.flatMap(pattern=>Object.keys(s.rows.main??{}).map(Number).sort((a,b)=>a-b).filter(start=>start>=arch.ffStart&&start+pattern.words.length<=end&&pattern.words.every((word,n)=>s.rows.main[start+n]===word)).map(start=>({pattern,rows:pattern.words.map((_,n)=>start+n)})));
}

export type Difference = { space: string; key: string; values: (string | null)[]; status: 'identical' | 'changed' | 'unknown'; changedMask: string | null };
export function compare(snapshots: Snapshot[], db: Database): Difference[] {
  if (new Set(snapshots.map(s => s.architecture)).size > 1) throw new Error('Cross-architecture comparison is unsupported');
  const out: Difference[] = [];
  const add = (space: string, key: string, values: (string | null)[]) => {
    const unknown = values.some(v => v == null), status = unknown ? 'unknown' : new Set(values).size === 1 ? 'identical' : 'changed';
    out.push({ space, key, values, status, changedMask: unknown ? null : hex(values.slice(1).reduce((n, v) => n | (BigInt(values[0]!) ^ BigInt(v!)), 0n)) });
  };
  const keys = new Set(snapshots.flatMap(s => Object.entries(s.rows).flatMap(([macro, rows]) => Object.keys(rows).map(row => `${macro}:${row}`))));
  [...keys].sort((a, b) => a.split(':')[0].localeCompare(b.split(':')[0]) || +a.split(':')[1] - +b.split(':')[1]).forEach(k => { const [m, r] = k.split(':'); add('physical', k, snapshots.map(s => s.rows[m]?.[r] ?? null)); });
  const regs = new Set(snapshots.flatMap(s => Object.keys(s.registers)));
  [...regs].sort().forEach(k => add('register', k, snapshots.map(s => s.registers[k] ?? null)));
  const decoded = snapshots.map(s => decode(s, byKind(db, 'architecture').find(a => a.id === s.architecture)!));
  const blockKeys = new Set(decoded.flatMap(d => Object.keys(d.blocks)));
  [...blockKeys].sort().forEach(k => add('chain', k, decoded.map(d => d.blocks[k]?.effective ?? null)));
  byKind(db, 'claim').filter(c => c.architecture === snapshots[0]?.architecture && c.location).forEach(c => add('field', c.id, snapshots.map(s => extractField(s, db, c))));
  return out;
}
export function redacted(s: Snapshot) {
  // Allowlist only. Identity registers, regular fuse rows and private metadata do not survive export.
  return { format: 'fusedb.redacted-analysis', schemaVersion: 1, architecture: s.architecture, sku: s.sku, state: s.state,
    adapter: s.adapter, captureSummary: s.completeness,
    note: 'Raw rows, all registers, identifiers, metadata, filenames, timestamps and original text removed. Review even this summary before sharing.' };
}
export function csv(rows: Record<string, unknown>[]): string {
  const keys = [...new Set(rows.flatMap(Object.keys))];
  const cell = (v: unknown) => { let text = typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? ''); if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; return `"${text.replaceAll('"', '""')}"`; };
  return [keys.map(cell).join(','), ...rows.map(r => keys.map(k => cell(r[k])).join(','))].join('\n');
}
export async function fingerprint(s: Snapshot) {
  const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => [k,canonical(v)])) : value;
  const stable = { architecture: s.architecture, sku: s.sku, cardId: s.cardId, state: s.state, capturedAt: s.capturedAt, adapter: s.adapter,
    rows: Object.fromEntries(Object.entries(s.rows).sort().map(([m, rows]) => [m, Object.fromEntries(Object.entries(rows).sort((a,b) => +a[0] - +b[0]))])), registers: Object.fromEntries(Object.entries(s.registers).sort()), observations: Object.fromEntries(Object.entries(s.observations).sort()), provenance: canonical(s.metadata) };
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(stable)));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}
