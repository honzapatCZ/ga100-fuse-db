import { bitMask, byKind, hex, type Database, type OfKind, type Predicate } from './schema';
import { decode, extractField, fingerprint, type Snapshot } from './dumps';

export type ImprovementState = 'already_present' | 'eligible' | 'optional' | 'experimental' | 'blocked' | 'not_applicable' | 'unknown';
export type Assessment = { id: string; title: string; state: ImprovementState; scopeStatus: 'matches' | 'unknown' | 'incompatible'; classification: string; reasons: string[]; recipeId: string | null; evidence: ReturnType<typeof independentEvidence>; selected: boolean };
export type Candidate = { mechanism: 'FF' | 'FPF'; status: 'manual_review'; row: number; macro: string; chain: number | null; block: number | null; before: string; delta: string; after: string; encoded: string | null; improvementIds: string[]; claimIds: string[]; evidenceIds: string[]; supersedes: number[] };
export type Plan = { format: 'fusedb.analysis-report'; schemaVersion: 1; executable: false; baselineFingerprint: string; dataRelease: string; dataCommit: string; architecture: string; goals: string[]; selectedTargets: string[]; assessments: Assessment[]; orderedImprovements: string[]; candidates: Candidate[]; blockers: string[]; warnings: string[]; evidenceIds: string[]; verificationCriteria: string[]; resources: { requiredRows: number; availableRows: number | null; remainingRows: number | null }; excludedAlternatives: { recipeId: string; reason: string }[] };

export function independentEvidence(db: Database, ids: string[], sku: string | null) {
  const experiments = byKind(db, 'experiment').filter(e => ids.includes(e.id) && e.testKind!=='readback' && e.testKind!=='mapping' && e.independent && e.comparableKey && (!e.scope.skuIds.length || (sku && e.scope.skuIds.includes(sku))));
  const groups = new Map<string, { support: Set<string>; refute: Set<string>; origins: Set<string> }>();
  for (const e of experiments) {
    const key = `${e.comparableKey}|${e.scope.board}|${e.scope.firmware}|${e.scope.driver}`; const g = groups.get(key) ?? { support: new Set<string>(), refute: new Set<string>(), origins: new Set<string>() };
    // A mirror or re-citation cannot become a second experiment.
    const lineageOutcome = `${e.originId}:${e.outcome}`;
    if (g.origins.has(lineageOutcome)) continue;
    g.origins.add(lineageOutcome);
    if (e.outcome === 'reported_working') g.support.add(e.testerId);
    if (e.outcome === 'reported_failed') g.refute.add(e.testerId);
    groups.set(key, g);
  }
  const support = Math.max(0, ...[...groups.values()].map(g => g.support.size));
  const refute = Math.max(0, ...[...groups.values()].map(g => g.refute.size));
  return { support, refute, badge: support && refute ? 'mixed' : refute ? 'reported_failed' : support >= 2 ? 'independently_reproduced' : support ? 'reported_working' : 'not_tested' };
}
function scopeEvaluation(scope: OfKind<'recipe'>['scope'], s: Snapshot) {
  const reasons: string[] = [];
  let incompatible = false;
  if (scope.skuIds.length) {
    if (!s.sku) reasons.push('Card SKU is missing; applicability cannot be determined');
    else if (!scope.skuIds.includes(s.sku)) { reasons.push(`Card SKU ${s.sku} is outside the supported scope (${scope.skuIds.join(', ')})`); incompatible = true; }
  }
  for (const key of ['board', 'firmware', 'driver'] as const) {
    if (!scope[key]) continue;
    if (s.metadata[key] == null || s.metadata[key] === '') reasons.push(`Card ${key} is missing; requires ${scope[key]}`);
    else if (s.metadata[key] !== scope[key]) { reasons.push(`Card ${key} ${String(s.metadata[key])} does not match required ${scope[key]}`); incompatible = true; }
  }
  return { reasons, status: incompatible ? 'incompatible' as const : reasons.length ? 'unknown' as const : 'matches' as const };
}
const scopeReasons = (scope: OfKind<'recipe'>['scope'], s: Snapshot) => scopeEvaluation(scope, s).reasons;
export function observed(key: string, s: Snapshot, db: Database): string | null {
  if (key.startsWith('claim:')) {
    const c = byKind(db, 'claim').find(c => c.id === key.slice(6));
    return c && !['unknown', 'contested'].includes(c.confidence) ? extractField(s, db, c) : null;
  }
  if (key.startsWith('block:')) {
    const a = byKind(db, 'architecture').find(a => a.id === s.architecture)!;
    return decode(s, a).blocks[key.slice(6)]?.effective ?? null;
  }
  if (key.startsWith('register:')) return s.registers[key.slice(9)] ?? null;
  return s.observations[key] ?? null;
}
export function evaluate(p: Predicate, s: Snapshot, db: Database): boolean | null {
  const v = observed(p.key, s, db);
  if (v === null) return null;
  if (p.op === 'required') return true;
  if (p.op === 'eq_observation') { const other=observed(p.other,s,db);return other===null?null:BigInt(v)===BigInt(other); }
  if (p.op === 'paired_masks') {
    const values=p.pairedKeys.map(k=>observed(k,s,db));if(values.some(v=>v===null))return null;
    if(BigInt(v)>=(1n<<BigInt(p.units)))return false;
    let expanded=0n;for(let unit=0;unit<p.units;unit++)if(BigInt(v)&(1n<<BigInt(unit)))expanded|=3n<<BigInt(unit*2);
    return values.every(value=>BigInt(value!)===expanded);
  }
  if (p.op === 'live_units') {
    const children=p.childKeys.map(k=>observed(k,s,db)),grouped=observed(p.groupedKey,s,db);
    if(children.some(v=>v===null)||grouped===null)return null;
    const childMask=(1n<<BigInt(p.childWidth))-1n,groupMask=(1n<<BigInt(p.groupWidth))-1n;
    if(BigInt(v)>=(1n<<BigInt(children.length))||BigInt(grouped)>=(1n<<BigInt(children.length*p.groupWidth))||children.some(c=>BigInt(c!)>childMask))return false;
    return children.every((c,n)=>(BigInt(v)&(1n<<BigInt(n)))!==0n||(BigInt(c!)!==childMask&&((BigInt(grouped)>>BigInt(n*p.groupWidth))&groupMask)!==groupMask));
  }
  return p.op === 'eq' ? BigInt(v) === BigInt(p.value) : (BigInt(v) & BigInt(p.mask)) === BigInt(p.value);
}

export async function makePlan(db: Database, s: Snapshot, options: { goals: string[]; selected: string[]; recipes?: Record<string, string> }): Promise<Plan> {
  const arch = byKind(db, 'architecture').find(a => a.id === s.architecture);
  if (!arch) throw new Error(`No architecture ${s.architecture}`);
  const decoded = decode(s, arch), improvements = byKind(db, 'improvement').filter(i => i.architecture === s.architecture);
  const assessments: Assessment[] = [], excludedAlternatives: Plan['excludedAlternatives'] = [];
  const recipeByImprovement = new Map<string, OfKind<'recipe'>>();
  for (const i of improvements) {
    const evidence = independentEvidence(db, i.experimentIds, s.sku);
    const scope = scopeEvaluation(i.scope, s), reasons = scope.reasons, applicable = scope.status === 'matches';
    const desired = i.desired.map(p => evaluate(p, s, db));
    let state: ImprovementState = !applicable ? (scope.status === 'incompatible' ? 'not_applicable' : 'unknown') : desired.length && desired.every(x => x === true) && i.prerequisites.every(p=>evaluate(p,s,db)===true) ? 'already_present' : 'blocked';
    const wanted = options.selected.includes(i.id), goalMatch = i.policy.goals.some(g => options.goals.includes(g));
    const recipes = byKind(db, 'recipe').filter(r => i.recipeIds.includes(r.id));
    const chosen = recipes.find(r => r.id === options.recipes?.[i.id]) ?? recipes[0];
    for (const r of recipes) if (r !== chosen) excludedAlternatives.push({ recipeId: r.id, reason: 'Alternative recipe not selected; alternatives are mutually exclusive within an improvement' });
    if (chosen) recipeByImprovement.set(i.id, chosen);
    if (applicable && state !== 'already_present') {
      if (i.policy.classification === 'experimental') { state = 'experimental'; reasons.push('Experimental policy excludes candidate generation'); }
      else if (i.policy.classification === 'unknown') { state = 'unknown'; reasons.push('Recommendation is unresolved'); }
      else {
        for (const p of i.prerequisites) if (evaluate(p, s, db) !== true) reasons.push(`Prerequisite ${p.key}: ${evaluate(p, s, db) === null ? 'missing observation' : 'not satisfied'}`);
        if (!chosen) reasons.push('No supported recipe');
        if (chosen) {
          reasons.push(...scopeReasons(chosen.scope, s));
          if (!['FF', 'FPF'].includes(chosen.mechanism)) reasons.push(`${chosen.mechanism} is documentation-only or unsupported`);
          for (const p of chosen.preconditions) if (evaluate(p, s, db) !== true) reasons.push(`Recipe requires ${p.key} (${evaluate(p, s, db) === null ? 'unknown' : 'mismatch'})`);
          for (const o of chosen.operations) {
            if (o.op === 'unsupported') { reasons.push(o.reason); continue; }
            const c = byKind(db, 'claim').find(c => c.id === o.claimId);
            if (!c?.location || ['unknown', 'contested'].includes(c.confidence) || c.polarity === 'unknown') reasons.push(`${o.claimId}: mapping or polarity unresolved`);
            if (c && scopeReasons(c.scope, s).length) reasons.push(`${c.id}: mapping scope does not match`);
            if (c?.conflictsWith.length) reasons.push(`${c.id}: conflicting mapping claims require resolution`);
            if (o.op === 'ff_edit' && o.fromObservation && observed(o.fromObservation, s, db) === null) reasons.push(`Card-specific constraint missing: ${o.fromObservation}`);
            if (o.op === 'ff_edit' && o.protectObservation && observed(o.protectObservation, s, db) === null) reasons.push(`Card-specific protected defect mask missing: ${o.protectObservation}`);
            if(o.op==='ff_edit'&&o.fromObservation&&c?.location&&'bits'in c.location){const target=observed(o.fromObservation,s,db);if(target!==null&&BigInt(target)>=(1n<<BigInt(c.location.bits.hi-c.location.bits.lo+1)))reasons.push(`Card-specific target exceeds the documented field width: ${o.fromObservation}`);}
          }
          if (chosen.mechanism === 'FF') {
            if (!decoded.complete) reasons.push('Complete unambiguous FF region and captured IFF_RECORD are required');
            if (decoded.records.some(r => r.row <= decoded.layout.ffEnd && r.type === 'IFF')) reasons.push('IFF record in the FF region is unsupported');
          }
        }
        if (evidence.badge === 'mixed' || evidence.refute) reasons.push('Conflicting functional outcomes require research');
        if (evidence.support < i.policy.minIndependentTests) reasons.push(`Needs ${i.policy.minIndependentTests} independent comparable testers; found ${evidence.support}`);
        state = reasons.length ? 'blocked' : i.policy.classification === 'recommended' ? 'eligible' : 'optional';
        if (i.policy.classification === 'discouraged') reasons.push('Discouraged: explicit research opt-in required; never selected by default');
      }
    }
    assessments.push({ id: i.id, title: i.title, state, scopeStatus: scope.status, classification: i.policy.classification, reasons, recipeId: chosen?.id ?? null, evidence, selected: state !== 'already_present' && (state === 'eligible' && goalMatch || state === 'optional' && wanted && goalMatch) });
  }
  const blockers: string[] = [], order: string[] = [], visiting = new Set<string>(), done = new Set<string>();
  function visit(id: string): boolean {
    if (visiting.has(id)) { blockers.push(`Dependency cycle: ${id}`); return false; }
    if (done.has(id)) return true;
    const i = improvements.find(i => i.id === id), a = assessments.find(a => a.id === id);
    if (!i || !a) { blockers.push(`Missing dependency ${id}`); return false; }
    if (a.state === 'already_present') { done.add(id); return true; }
    if (!a.selected) { blockers.push(`Dependency ${id} is not selected or eligible`); return false; }
    visiting.add(id); let ok = true;
    i.requires.forEach(dep => { if (!visit(dep)) ok = false; });
    visiting.delete(id); done.add(id); if (ok) order.push(id); return ok;
  }
  assessments.filter(a => a.selected).forEach(a => visit(a.id));
  for (const id of order) {
    const i = improvements.find(i => i.id === id)!;
    for (const c of i.conflictsWith) if (order.includes(c)) blockers.push(`Mutually exclusive improvements: ${id}, ${c}`);
  }
  type Edit = { mechanism: 'FF' | 'FPF'; chain: number | null; block: number | null; macro: string; row: number; before: bigint; mask: bigint; value: bigint; order: number; improvementIds: Set<string>; claimIds: Set<string>; evidenceIds: Set<string> };
  const edits = new Map<string, Edit>();
  const addEdit = (key: string, edit: Edit) => {
    const prev = edits.get(key);
    if (prev && ((prev.value ^ edit.value) & prev.mask & edit.mask)) { blockers.push(`Overlapping edit conflict at ${key}`); return; }
    if (prev) { prev.value = (prev.value & ~edit.mask) | edit.value; prev.mask |= edit.mask; prev.order=Math.max(prev.order,edit.order);edit.improvementIds.forEach(x => prev.improvementIds.add(x)); edit.claimIds.forEach(x => prev.claimIds.add(x)); edit.evidenceIds.forEach(x => prev.evidenceIds.add(x)); }
    else edits.set(key, edit);
  };
  for (const id of order) {
    const r = recipeByImprovement.get(id)!;
    for (const o of r.operations) {
      if (o.op === 'unsupported') continue;
      const c = byKind(db, 'claim').find(c => c.id === o.claimId)!, l = c.location!;
      const valueString = o.op === 'ff_edit' && o.fromObservation ? observed(o.fromObservation, s, db) : o.value;
      if (valueString === null) { blockers.push(`Missing target for ${c.id}`); continue; }
      const value = BigInt(valueString);
      if (o.op === 'ff_edit' && o.protectObservation) {
        const protectedValue = observed(o.protectObservation, s, db);
        if (protectedValue === null || (value & BigInt(protectedValue)) !== BigInt(protectedValue)) {
          blockers.push(`Target does not preserve this card's protected defect mask: ${o.protectObservation}`); continue;
        }
      }
      if (l.space === 'runtime' || l.space === 'register') { blockers.push(`Unsupported location for ${c.id}`); continue; }
      if (l.space === 'physical' && l.continuation?.length) { blockers.push(`Multi-row OTP mapping is observation-only: ${c.id}`); continue; }
      if (value >= (1n << BigInt(l.bits.hi - l.bits.lo + 1))) { blockers.push(`Target exceeds field width: ${c.id}`); continue; }
      const common = { order:o.op==='ff_edit'?(o.order??0):0,improvementIds: new Set([id]), claimIds: new Set([c.id]), evidenceIds: new Set([...c.evidenceIds, ...r.evidenceIds]) };
      if (o.op === 'ff_edit' && l.space === 'chain' && r.mechanism === 'FF') {
        for (let block = Math.floor(l.bits.lo / 16); block <= Math.floor(l.bits.hi / 16); block++) {
          const k = `${l.chain}:${block}`, old = decoded.blocks[k]?.effective;
          if (old == null) { blockers.push(`Unknown baseline block ${k}; unrelated bits cannot be preserved`); continue; }
          const a = Math.max(l.bits.lo, block * 16), b = Math.min(l.bits.hi, block * 16 + 15);
          const mask = bitMask(a % 16, b % 16), part = ((value >> BigInt(a - l.bits.lo)) << BigInt(a % 16)) & mask;
          addEdit(`FF:${k}`, { ...common, mechanism: 'FF', chain: l.chain, block, macro: 'main', row: -1, before: BigInt(old), mask, value: part });
        }
      } else if (o.op === 'fpf_set' && l.space === 'physical' && r.mechanism === 'FPF') {
        const old = s.rows[l.macro]?.[l.row];
        if (old == null) { blockers.push(`Unknown physical baseline ${l.macro}:${l.row}`); continue; }
        if (l.macro !== 'main' || l.row >= arch.ffStart || c.polarity !== 'set_enables') { blockers.push(`Unsupported physical region or polarity: ${c.id}`); continue; }
        const mask = bitMask(l.bits.lo, l.bits.hi), target = value << BigInt(l.bits.lo);
        if ((BigInt(old) & mask & ~target) !== 0n) { blockers.push(`Non-reversible physical transition at ${l.macro}:${l.row}`); continue; }
        addEdit(`FPF:${l.macro}:${l.row}`, { ...common, mechanism: 'FPF', macro: l.macro, row: l.row, chain: null, block: null, before: BigInt(old), mask, value: target });
      } else blockers.push(`Mechanism/location mismatch in ${r.id}`);
    }
  }
  const active = [...edits.values()].filter(e => ((e.before ^ e.value) & e.mask) !== 0n).sort((a,b)=>a.order-b.order);
  const ff = active.filter(e => e.mechanism === 'FF');
  let available: number | null = null, nextRow = -1;
  if (decoded.complete) {
    const used = decoded.records.filter(r => r.row <= decoded.layout.ffEnd && r.type !== 'blank');
    const last = used.at(-1)?.row;
    if (last === undefined) { if (ff.length) blockers.push('No existing FF records establish append placement'); }
    else {
      const hole = decoded.records.some(r => r.row < last && r.row >= arch.ffStart && r.type === 'blank');
      if (hole && ff.length) blockers.push('Blank holes in occupied FF history make allocation unresolved');
      nextRow = last + 1; available = decoded.layout.ffEnd - last;
      if (ff.length > available) blockers.push('FF allocation region is full or insufficient');
    }
  }
  const candidates: Candidate[] = [];
  if (!blockers.length) for (const e of active) {
    const after = (e.before & ~e.mask) | e.value, isFF = e.mechanism === 'FF';
    candidates.push({ mechanism: e.mechanism, status: 'manual_review', row: isFF ? nextRow++ : e.row, macro: e.macro, chain: e.chain, block: e.block,
      before: hex(e.before), delta: hex(isFF ? e.before ^ after : after & ~e.before), after: hex(after),
      encoded: isFF ? hex((after << 16n) | (BigInt(e.block!) << 6n) | BigInt(e.chain!)) : null,
      improvementIds: [...e.improvementIds].sort(), claimIds: [...e.claimIds].sort(), evidenceIds: [...e.evidenceIds].sort(),
      supersedes: isFF ? decoded.blocks[`${e.chain}:${e.block}`].history.map(h => h.row) : [],
    });
  }
  // Simulate all FF candidates against the same replay model before exposing them.
  if (candidates.some(c => c.mechanism === 'FF')) {
    const simulated: Snapshot = { ...s, rows: { ...s.rows, main: { ...s.rows.main } } };
    candidates.filter(c => c.mechanism === 'FF').forEach(c => { simulated.rows.main[c.row] = c.encoded; });
    const replayed = decode(simulated, arch);
    for (const c of candidates.filter(c => c.mechanism === 'FF')) if (replayed.blocks[`${c.chain}:${c.block}`]?.effective !== c.after) throw new Error('Candidate replay invariant failed');
  }
  return { format: 'fusedb.analysis-report', schemaVersion: 1, executable: false, baselineFingerprint: await fingerprint(s), dataRelease: db.version, dataCommit: db.commit, architecture: s.architecture,
    goals: [...options.goals].sort(), selectedTargets: [...options.selected].sort(), assessments, orderedImprovements: order, candidates, blockers: [...new Set(blockers)],
    warnings: ['Analysis only; every candidate requires manual review. Permanent OTP changes cannot be undone.', 'Proposed state is simulated, never measured. Physical health and functional benefit are not established.', ...s.diagnostics],
    evidenceIds: [...new Set(candidates.flatMap(c => c.evidenceIds))].sort(),
    verificationCriteria: [...new Set(order.flatMap(id => improvements.find(i => i.id === id)!.verificationCriteria))],
    resources: { requiredRows: ff.length, availableRows: available, remainingRows: available === null ? null : available - (blockers.length ? 0 : ff.length) }, excludedAlternatives };
}
export function planMarkdown(p: Plan) {
  return `# FuseDB offline analysis\n\nNon-executable analysis report. Proposed values are simulated, not measured.\n\nBaseline SHA-256: ${p.baselineFingerprint}\n\nDataset: ${p.dataRelease} (${p.dataCommit})\n\n${p.assessments.map(a => `- ${a.title}: ${a.state}. ${a.reasons.join('; ')}`).join('\n')}\n\n## Candidates requiring manual review\n\n${p.candidates.map(c => `- ${c.mechanism} ${c.macro}:${c.row}: ${c.before} -> ${c.after}; delta ${c.delta}; encoded ${c.encoded ?? 'not an FF record'}; claims ${c.claimIds.join(', ')}`).join('\n') || 'None.'}\n\n## Blockers\n\n${p.blockers.join('\n') || 'None detected by supported checks.'}\n\n## Verification criteria\n\n${p.verificationCriteria.join('\n')}\n\n${p.warnings.join('\n')}`;
}
