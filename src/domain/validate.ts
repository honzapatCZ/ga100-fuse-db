import { byKind, entitySchema, type Database, type Entity, type Location, bitMask } from './schema';

export function validateDatabase(db: Database): string[] {
  const errors: string[] = [], index = new Map<string, Entity>();
  for (const e of db.entities) {
    const parsed = entitySchema.safeParse(e);
    if (!parsed.success) errors.push(`${e.id}: ${parsed.error.message}`);
    if (index.has(e.id)) errors.push(`Duplicate ID: ${e.id}`);
    index.set(e.id, e);
  }
  const ref = (owner: string, target: string, kind?: Entity['kind']) => {
    const e = index.get(target);
    if (!e || (kind && e.kind !== kind)) errors.push(`${owner}: invalid ${kind ?? 'entity'} reference ${target}`);
    if (e && index.get(owner) && !['source','evidence'].includes(e.kind) && index.get(owner)!.architecture !== e.architecture) errors.push(`${owner}: cross-architecture reference ${target}`);
  };
  const coords = (e: Entity, loc: Location) => {
    if (loc.space === 'runtime') return;
    const { lo, hi } = loc.bits;
    if (lo > hi) errors.push(`${e.id}: reversed bit range`);
    if (loc.space === 'register') {
      ref(e.id, loc.registerId, 'register');
      if (hi > 31) errors.push(`${e.id}: register bit exceeds width`);
    }
    const arch = index.get(e.architecture);
    if (arch?.kind !== 'architecture') return;
    if (loc.space === 'physical') {
      const macro = arch.macros.find(m => m.id === loc.macro);
      if (!macro || loc.row >= macro.rows || hi > 31) errors.push(`${e.id}: physical coordinate out of range`);
      const first=loc.fieldBits??{lo:0,hi:hi-lo};
      const slices=[{row:loc.row,bits:loc.bits,fieldBits:first},...(loc.continuation??[])];
      let covered=0n;const physical=new Set<string>();
      for(const slice of slices){
        if(!macro||slice.row>=macro.rows||slice.bits.lo>slice.bits.hi||slice.bits.hi>31||slice.fieldBits.lo>slice.fieldBits.hi||slice.fieldBits.hi>31||slice.bits.hi-slice.bits.lo!==slice.fieldBits.hi-slice.fieldBits.lo){errors.push(`${e.id}: invalid physical field slice`);continue;}
        const mask=bitMask(slice.fieldBits.lo,slice.fieldBits.hi);if(covered&mask)errors.push(`${e.id}: overlapping physical field slices`);covered|=mask;
        for(let b=slice.bits.lo;b<=slice.bits.hi;b++){const key=`${slice.row}:${b}`;if(physical.has(key))errors.push(`${e.id}: repeated physical bit in slices`);physical.add(key);}
      }
      const highest=Math.max(...slices.map(s=>s.fieldBits.hi));
      if(highest<=31&&covered!==((1n<<BigInt(highest+1))-1n))errors.push(`${e.id}: physical field slices must cover a contiguous field from bit zero`);
    }
    if (loc.space === 'chain') {
      const documented = arch.chains.find(c => c.chain === loc.chain)?.documentedBlocks;
      if (loc.chain > 31 || hi >= 16384) errors.push(`${e.id}: encoded chain coordinate out of range`);
      for (let b = Math.floor(lo / 16); b <= Math.floor(hi / 16); b++) {
        if (!documented?.includes(b)) errors.push(`${e.id}: chain block ${b} is not documented in architecture metadata`);
      }
    }
  };
  for (const e of db.entities) {
    ref(e.id, e.architecture, 'architecture');
    e.evidenceIds.forEach(x => ref(e.id, x, 'evidence'));
    if (['claim', 'register', 'region', 'recipe', 'experiment', 'observation'].includes(e.kind) && !e.evidenceIds.length) errors.push(`${e.id}: requires evidence`);
    switch (e.kind) {
      case 'evidence': ref(e.id, e.sourceId, 'source'); [...e.supports, ...e.refutes].forEach(x => ref(e.id, x)); break;
      case 'claim': ref(e.id, e.fieldId, 'field'); e.conflictsWith.forEach(x => ref(e.id, x, 'claim')); if (e.location) coords(e, e.location); else if (!['unknown', 'contested'].includes(e.confidence)) errors.push(`${e.id}: known claim requires location`); break;
      case 'register': e.fields.forEach(f => { if (f.bits.lo > f.bits.hi || f.bits.hi > 31) errors.push(`${e.id}: invalid register field`); if (f.fieldId) ref(e.id, f.fieldId, 'field'); }); break;
      case 'group': e.fieldIds.forEach(x => ref(e.id, x, 'field')); e.claimIds.forEach(x => ref(e.id, x, 'claim')); break;
      case 'card': e.snapshotIds.forEach(x => ref(e.id, x, 'snapshot')); break;
      case 'snapshot': {
        ref(e.id, e.cardId, 'card'); const seen = new Set<string>();
        for (const r of e.rows) { coords(e, { space: 'physical', ...r, bits: { lo: 0, hi: 31 }, relationship: 'none' }); const key = `${r.macro}:${r.row}`; if (seen.has(key)) errors.push(`${e.id}: duplicate row ${key}`); seen.add(key); }
        break;
      }
      case 'observation': ref(e.id, e.fieldId, 'field'); if (e.snapshotId) ref(e.id, e.snapshotId, 'snapshot'); if (e.experimentId) ref(e.id, e.experimentId, 'experiment'); break;
      case 'experiment': e.cardIds.forEach(x => ref(e.id, x, 'card')); e.snapshotIds.forEach(x => ref(e.id, x, 'snapshot')); e.fieldIds.forEach(x => ref(e.id, x, 'field')); break;
      case 'improvement':
        e.fieldIds.forEach(x => ref(e.id, x, 'field')); e.requires.forEach(x => ref(e.id, x, 'improvement')); e.conflictsWith.forEach(x => ref(e.id, x, 'improvement')); e.recipeIds.forEach(x => ref(e.id, x, 'recipe')); e.experimentIds.forEach(x => ref(e.id, x, 'experiment'));
        for (const r of e.recipeIds) { const recipe = index.get(r); if (recipe?.kind === 'recipe' && recipe.improvementId !== e.id) errors.push(`${e.id}: recipe ownership mismatch`); }
        break;
      case 'recipe': {
        ref(e.id, e.improvementId, 'improvement'); e.experimentIds.forEach(x => ref(e.id, x, 'experiment'));
        const edits = new Map<string, { mask: bigint; value: bigint }>();
        for (const o of e.operations) {
          if (o.op === 'unsupported') continue;
          ref(e.id, o.claimId, 'claim'); const c = index.get(o.claimId);
          if(o.op==='ff_edit')for(const key of [o.fromObservation,o.protectObservation]){if(key?.startsWith('register:'))ref(e.id,key.slice(9),'register');if(key?.startsWith('claim:'))ref(e.id,key.slice(6),'claim');}
          if (c?.kind !== 'claim' || !c.location) continue;
          const l = c.location;
          if (o.op === 'ff_edit' && (e.mechanism !== 'FF' || l.space !== 'chain')) errors.push(`${e.id}: FF operation requires chain mapping and FF mechanism`);
          if (o.op === 'fpf_set' && (e.mechanism !== 'FPF' || l.space !== 'physical')) errors.push(`${e.id}: FPF operation requires physical mapping and FPF mechanism`);
          if (o.op === 'fpf_set' && l.space === 'physical' && l.continuation?.length) errors.push(`${e.id}: multi-row OTP mappings are observation-only; FPF edits are unsupported`);
          if (o.op === 'ff_edit' && ((o.value === null) === (o.fromObservation === null))) errors.push(`${e.id}: specify exactly one target source`);
          if (l.space === 'runtime') continue;
          const width = l.bits.hi - l.bits.lo + 1;
          if (o.value && BigInt(o.value) >= (1n << BigInt(width))) errors.push(`${e.id}: operation value exceeds mapped field width`);
          if (o.op === 'fpf_set' && c.polarity !== 'set_enables') errors.push(`${e.id}: FPF set requires known enabling polarity`);
          if (o.value) {
            const key = l.space === 'chain' ? `c${l.chain}` : l.space === 'physical' ? `${l.macro}:${l.row}` : l.registerId;
            const mask = bitMask(l.bits.lo, l.bits.hi), value = BigInt(o.value) << BigInt(l.bits.lo), previous = edits.get(key);
            if (previous && ((previous.value ^ value) & previous.mask & mask)) errors.push(`${e.id}: internally contradictory operations`);
            edits.set(key, { mask: (previous?.mask ?? 0n) | mask, value: ((previous?.value ?? 0n) & ~mask) | value });
          }
        }
        break;
      }
      case 'region': {
        const a = index.get(e.architecture); const m = a?.kind === 'architecture' && a.macros.find(x => x.id === e.macro);
        if (!m || e.start > e.end || e.end >= m.rows) errors.push(`${e.id}: region out of range`); break;
      }
      case 'record_pattern':{
        if(e.registerId)ref(e.id,e.registerId,'register');
        if(!e.evidenceIds.length)errors.push(`${e.id}: record pattern requires evidence`);
        if(e.roles.length!==e.words.length||e.exampleRows.length!==e.words.length)errors.push(`${e.id}: record pattern word/role/row lengths differ`);
        const a=index.get(e.architecture);if(a?.kind==='architecture'&&e.exampleRows.some(r=>r>=(a.macros.find(m=>m.id==='main')?.rows??0)))errors.push(`${e.id}: record pattern example row out of range`);
        break;
      }
    }
    if (e.kind === 'recipe' || e.kind === 'improvement') {
      for (const p of e.kind === 'recipe' ? e.preconditions : [...e.desired, ...e.prerequisites]) {
        if (p.op === 'masked_eq' && (BigInt(p.value) & ~BigInt(p.mask))) errors.push(`${e.id}: predicate value outside mask`);
        const keys=[p.key,...(p.op==='eq_observation'?[p.other]:p.op==='paired_masks'?p.pairedKeys:p.op==='live_units'?[p.groupedKey,...p.childKeys]:[])];
        for(const key of keys){if(key.startsWith('claim:'))ref(e.id,key.slice(6),'claim');if(key.startsWith('register:'))ref(e.id,key.slice(9),'register');}
        if(p.op==='live_units'&&p.childKeys.length*p.groupWidth>32)errors.push(`${e.id}: grouped mask exceeds uint32 width`);
      }
    }
  }
  const visiting = new Set<string>(), visited = new Set<string>();
  function visit(id: string) {
    if (visiting.has(id)) { errors.push(`Dependency cycle at ${id}`); return; }
    if (visited.has(id)) return;
    visiting.add(id); const e = index.get(id); if (e?.kind === 'improvement') e.requires.forEach(visit);
    visiting.delete(id); visited.add(id);
  }
  byKind(db, 'improvement').forEach(e => visit(e.id));
  return errors;
}
