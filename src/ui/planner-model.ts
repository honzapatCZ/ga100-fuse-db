import { byKind, hex, type Database, type OfKind, type Predicate } from '../domain/schema';
import { extractField, type Snapshot } from '../domain/dumps';
import { evaluate, observed, type Assessment } from '../domain/planner';

export const resultGroups = [
  { id: 'available', title: 'Available improvements', description: 'Applicable changes that can be selected for offline review.', empty: 'No supported improvements are available for review from this capture.' },
  { id: 'present', title: 'Already present', description: 'Target settings observed in this capture. Functional verification is separate.', empty: 'No improvement targets are confirmed present by the available observations.' },
  { id: 'attention', title: 'Needs attention', description: 'Missing observations, unmet prerequisites, or unresolved blockers.', empty: 'No additional card-specific blockers were found for the cataloged improvements.' },
  { id: 'incompatible', title: 'Incompatible', description: 'The card does not match the recorded improvement scope.', empty: 'No cataloged improvements are excluded by a known card-scope mismatch.' },
  { id: 'research', title: 'Research only', description: 'Experimental, discouraged, or unresolved changes, excluded from this plan.', empty: 'No research-only improvements in this data release.' },
] as const;
export type ResultGroup = typeof resultGroups[number]['id'];

export function resultGroup(a: Assessment): ResultGroup {
  if (a.state === 'already_present') return 'present';
  if (a.scopeStatus === 'incompatible' || a.state === 'not_applicable') return 'incompatible';
  if (a.scopeStatus === 'unknown') return 'attention';
  if (a.state === 'eligible' || a.state === 'optional') return 'available';
  if (['experimental', 'discouraged', 'unknown'].includes(a.classification) || a.state === 'experimental' || a.state === 'unknown') return 'research';
  return 'attention';
}

export function observationLabel(key: string, db: Database) {
  if (key.startsWith('claim:')) {
    const claim = byKind(db, 'claim').find(c => c.id === key.slice(6));
    const field = byKind(db, 'field').find(f => f.id === claim?.fieldId);
    return field?.name ?? key.slice(6);
  }
  if (key.startsWith('register:')) {
    const reg = byKind(db, 'register').find(r => r.id === key.slice(9));
    return reg?.name ?? key.slice(9);
  }
  if (key.startsWith('block:')) { const [, chain, block] = key.split(':'); return `Chain ${chain}, block ${block}`; }
  return key;
}

export type SettingRow = { name: string; current: string | null; target: string | null; currentMeaning?: string; targetMeaning?: string; note: string; result: 'matches' | 'differs' | 'unknown'; claimId: string | null };
export function targetSettings(i: OfKind<'improvement'>, s: Snapshot, db: Database): SettingRow[] {
  if (i.desired.length) return i.desired.map(p => {
    const raw = observed(p.key, s, db), current = raw === null ? null : p.op === 'masked_eq' ? hex(BigInt(raw) & BigInt(p.mask)) : raw;
    const result = evaluate(p, s, db);
    const claim = p.key.startsWith('claim:') ? byKind(db, 'claim').find(c=>c.id===p.key.slice(6)) : undefined;
    const oneBit = claim?.location && 'bits' in claim.location && claim.location.bits.lo === claim.location.bits.hi;
    const meaning = (v:string|null) => v !== null && claim?.polarity === 'set_disables' ? oneBit?(BigInt(v) === 0n ? 'Disable flag clear' : 'Disable flag set'):`${BigInt(v).toString(2).replaceAll('0','').length} disable bits set` : undefined;
    const target=p.op==='eq_observation'?(observed(p.other,s,db)??'Needs this card’s observation'):p.op==='required'?'Observation required':'value' in p?p.value:null;
    return { name: observationLabel(p.key, db), current, target,
      currentMeaning:meaning(current),targetMeaning:p.op==='eq'?meaning(p.value):p.op==='eq_observation'&&target?.startsWith('0x')?`${BigInt(target).toString(2).replaceAll('0','').length} mask bits retained`:undefined,
      note: p.op === 'masked_eq' ? `Masked by ${p.mask}` : p.op==='eq_observation'?`From this card: ${observationLabel(p.other,db)}`:'',
      result: result === null ? 'unknown' : result ? 'matches' : 'differs', claimId: p.key.startsWith('claim:') ? p.key.slice(6) : null };
  });
  return i.fieldIds.map(id => {
    const field = byKind(db, 'field').find(f => f.id === id);
    const claims = byKind(db, 'claim').filter(c => c.fieldId === id && !['contested', 'unknown'].includes(c.confidence));
    const readings = claims.map(c => ({ claim: c, value: extractField(s, db, c) })).filter(r => r.value !== null);
    const values = new Set(readings.map(r => r.value));
    return { name: field?.name ?? id, current: values.size === 1 ? readings[0].value : null, target: null, note: values.size > 1 ? 'Conflicting observations; no current value is resolved.' : 'No verified improvement target is defined. Readback alone does not prove functionality.', result: 'unknown', claimId: readings[0]?.claim.id ?? null };
  });
}

export function prerequisiteSummary(i: OfKind<'improvement'>, s: Snapshot, db: Database): string[] {
  return i.prerequisites.filter(p => evaluate(p, s, db) !== true).map(p => predicateExplanation(p, s, db));
}
export function predicateExplanation(p: Predicate, s: Snapshot, db: Database) {
  const name = observationLabel(p.key, db), value = observed(p.key, s, db);
  if (value === null) return `Missing observation: ${name}. Capture this value to check the prerequisite.`;
  if (p.op === 'required') return `${name} is observed.`;
  if (p.op === 'eq_observation')return `${name} must agree with this card’s ${observationLabel(p.other,db)}. Missing or conflicting captures block this recipe.`;
  if (p.op === 'paired_masks')return `${name} and the paired memory masks must identify the same ${p.units} partitions. Capture all masks; mismatches cannot be resolved by copying another card.`;
  if (p.op === 'live_units')return `Each live parent in ${name} must retain live child and scheduler units under this card’s defect masks.`;
  return `${name} is ${value}; this recipe requires ${p.value}${p.op === 'masked_eq' ? ` under mask ${p.mask}` : ''}.`;
}
