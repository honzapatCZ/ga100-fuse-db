import { byKind, type Database } from './schema';

/** Audit signal, not a truth probability or recommendation. Never drives plan selection. */
export function evidenceProfile(db:Database, evidenceIds:string[], fieldIds:string[]=[]) {
  const evidence=byKind(db,'evidence').filter(e=>evidenceIds.includes(e.id));
  const direct=byKind(db,'experiment').filter(e=>e.evidenceIds.some(id=>evidenceIds.includes(id)));
  const related=byKind(db,'experiment').filter(e=>e.fieldIds.some(id=>fieldIds.includes(id)));
  const experiments=[...new Map([...direct,...related].map(e=>[e.id,e])).values()];
  const groups=new Map<string,{support:Set<string>;refute:Set<string>;lineages:Set<string>}>();
  for(const e of experiments){
    if(!e.independent||!e.comparableKey||e.testKind!=='functional')continue;
    const key=JSON.stringify([e.comparableKey,[...e.scope.skuIds].sort(),e.scope.board,e.scope.firmware,e.scope.driver]);
    const g=groups.get(key)??{support:new Set<string>(),refute:new Set<string>(),lineages:new Set<string>()};
    const lineage=`${e.originId}:${e.outcome}`;
    if(!g.lineages.has(lineage)){
      g.lineages.add(lineage);
      if(e.outcome==='reported_working')g.support.add(e.testerId);
      if(e.outcome==='reported_failed')g.refute.add(e.testerId);
    }
    groups.set(key,g);
  }
  const comparableTesters=Math.max(0,...[...groups.values()].map(g=>g.support.size));
  const failures=[...groups.values()].some(g=>g.refute.size>0);
  const mixed=[...groups.values()].some(g=>g.support.size>0&&g.refute.size>0);
  const disputed=byKind(db,'claim').some(c=>c.confidence==='contested'&&(fieldIds.length?fieldIds.includes(c.fieldId):c.evidenceIds.some(id=>evidenceIds.includes(id))));
  const linkedIds=new Set([...evidenceIds,...experiments.flatMap(e=>e.evidenceIds)]);
  const linkedEvidence=byKind(db,'evidence').filter(e=>linkedIds.has(e.id));
  let score=comparableTesters>=5?100:comparableTesters>=3?85:comparableTesters>=2?65:comparableTesters===1?25:0;
  if(mixed||disputed)score=Math.min(score,25);
  return { score, label:mixed?'Mixed comparable outcomes':disputed?'Disputed findings':comparableTesters>=2?'Independently reproduced':comparableTesters===1?'One comparable tester':'No comparable functional test',
    sourceCount:new Set(linkedEvidence.map(e=>e.sourceId)).size,lineageCount:new Set(linkedEvidence.map(e=>e.originId)).size,
    comparableTesters,readbackReports:experiments.filter(e=>e.testKind==='readback').length,failures,mixed,disputed,
    experimentIds:experiments.map(e=>e.id),method:'Functional verification: 0 / 25 / 65 / 85 / 100 for 0 / 1 / 2 / 3–4 / 5+ distinct testers in the same comparable scope. Mirrors share origins; repeated tests by one tester count once. Disputed/mixed findings cap the signal at 25. Readback reports and citation volume add no functional points. This is a catalog coverage signal, not a reliability probability or a recommendation.' };
}
