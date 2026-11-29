import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { loadDatabase } from './build-data';
import { byKind, type Database } from '../src/domain/schema';
import { fromPublic } from '../src/domain/dumps';
import { makePlan } from '../src/domain/planner';
import { databaseAtRevision } from './git-data';

const {db}=await loadDatabase();
let before:Database|undefined;
let baselineNote='No baseline revision supplied; treating this as the initial dataset.';
if(process.env.BASE_SHA&&!/^0+$/.test(process.env.BASE_SHA)){
  before=databaseAtRevision(process.env.BASE_SHA);
  baselineNote=before?'Baseline reconstructed from canonical YAML in Git.':'The baseline predates canonical YAML; treating this as the initial dataset.';
}
const old=new Map(before?.entities.map(e=>[e.id,e])??[]),current=new Map(db.entities.map(e=>[e.id,e]));
const added=db.entities.filter(e=>!old.has(e.id)),removed=(before?.entities??[]).filter(e=>!current.has(e.id));
const changed=db.entities.filter(e=>old.has(e.id)&&JSON.stringify(old.get(e.id))!==JSON.stringify(e));
const lines=['# FuseDB data and fixture-plan changes','',baselineNote,'',`Added: ${added.length}; changed: ${changed.length}; removed: ${removed.length}.`,'','## Affected entities','',...[...added,...changed].map(e=>`- ${e.kind}: ${e.id}`),'','## Confidence and recommendation changes',''];
for(const e of changed){const o=old.get(e.id)!;if(e.kind==='claim'&&o.kind==='claim'&&e.confidence!==o.confidence)lines.push(`- ${e.id}: mapping confidence ${o.confidence} -> ${e.confidence}`);if(e.kind==='improvement'&&o.kind==='improvement'&&JSON.stringify(e.policy)!==JSON.stringify(o.policy))lines.push(`- ${e.id}: policy ${o.policy.classification} -> ${e.policy.classification}; review ${e.policy.reviewedAt??'not recorded'}`);}
lines.push('','## Added evidence','',...added.filter(e=>e.kind==='evidence').map(e=>`- ${e.id}`),'','## Fixture plan impact','');
for(const snapshot of byKind(db,'snapshot')){
 const card=byKind(db,'card').find(c=>c.id===snapshot.cardId)!;
 const options={goals:['connectivity','compute','memory','reliability'],selected:byKind(db,'improvement').filter(i=>i.policy.classification==='optional').map(i=>i.id)};
 const plan=await makePlan(db,fromPublic(snapshot,card,db),options);
 let prior='new fixture';
 if(before){const os=byKind(before,'snapshot').find(s=>s.id===snapshot.id),oc=os&&byKind(before,'card').find(c=>c.id===os.cardId);if(os&&oc){const p=await makePlan(before,fromPublic(os,oc,before),options);prior=`${p.candidates.length} candidates, ${p.blockers.length} blockers`;}}
 lines.push(`- ${snapshot.id}: ${prior} -> ${plan.candidates.length} candidates, ${plan.blockers.length} blockers; states: ${plan.assessments.map(a=>`${a.id}=${a.state}`).join(', ')}`);
}
lines.push('','Report is generated from public, permissioned/synthetic fixtures only. It does not approve evidence or recommendations.','');
await mkdir('.cache',{recursive:true});await writeFile('.cache/change-summary.md',lines.join('\n'));
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,lines.join('\n'));
console.log(lines.slice(0,4).join('\n'));
