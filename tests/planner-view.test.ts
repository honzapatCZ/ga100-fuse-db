import { describe, expect, it } from 'vitest';
import raw from '../src/generated/database.json';
import { byKind, type Database } from '../src/domain/schema';
import { fromPublic } from '../src/domain/dumps';
import { makePlan } from '../src/domain/planner';
import { prerequisiteSummary, resultGroup, targetSettings } from '../src/ui/planner-model';
const db=raw as unknown as Database;
const card=byKind(db,'card')[0];
const baseline=(database=db)=>fromPublic(byKind(database,'snapshot').find(s=>s.id.endsWith('before'))!,card,database);
const target=byKind(db,'improvement').find(i=>i.id==='ga100.improve.pcie')!;
const options={goals:['connectivity'],selected:[]};

describe('card improvement presentation',()=>{
 it('puts selectable candidates before research and keeps policy independent from result',async()=>{
  const plan=await makePlan(db,baseline(),options);
  const pcie=plan.assessments.find(a=>a.id===target.id)!;
  expect(resultGroup(pcie)).toBe('available');expect(pcie.classification).toBe('optional');
  expect(resultGroup(plan.assessments.find(a=>a.id==='ga100.improve.ecc')!)).toBe('research');
  expect(resultGroup(plan.assessments.find(a=>a.id==='ga100.improve.control')!)).toBe('research');
 });
 it('shows observed targets already present without inventing functional success',async()=>{
  const s=fromPublic(byKind(db,'snapshot').find(s=>s.id.endsWith('after'))!,card,db);
  const plan=await makePlan(db,s,options),pcie=plan.assessments.find(a=>a.id===target.id)!;
  expect(resultGroup(pcie)).toBe('present');expect(targetSettings(target,s,db).every(row=>row.result==='matches')).toBe(true);
 });
 it('shows missing version data as needs attention and known mismatches as incompatible',async()=>{
  const database=structuredClone(db),i=byKind(database,'improvement').find(i=>i.id===target.id)!;
  i.scope.driver='tested-driver';const s=baseline(database);
  let a=(await makePlan(database,s,options)).assessments.find(a=>a.id===i.id)!;
  expect(a.scopeStatus).toBe('unknown');expect(resultGroup(a)).toBe('attention');
  s.metadata.driver='other-driver';a=(await makePlan(database,s,options)).assessments.find(a=>a.id===i.id)!;
  expect(a.scopeStatus).toBe('incompatible');expect(resultGroup(a)).toBe('incompatible');
 });
 it('does not label incomplete observations as incompatible or already present',async()=>{
  const s=baseline();delete s.rows.main[487];
  const a=(await makePlan(db,s,options)).assessments.find(a=>a.id===target.id)!;
  expect(resultGroup(a)).toBe('attention');expect(targetSettings(target,s,db).every(row=>row.current===null&&row.result==='unknown')).toBe(true);
 });
 it('labels source-free research targets unknown and keeps raw readout distinct',()=>{
  const s=baseline(),ecc=byKind(db,'improvement').find(i=>i.id==='ga100.improve.ecc')!;
  s.registers['ga100.reg.ecc_readout']='0x00010000';
  const row=targetSettings(ecc,s,db)[0];expect(row.current).toBe('0x00000001');expect(row.target).toBeNull();expect(row.result).toBe('unknown');
 });
 it('describes missing card-specific prerequisites using register names',()=>{
  const i=byKind(db,'improvement').find(i=>i.id==='ga100.improve.hbm')!;
  expect(prerequisiteSummary(i,baseline(),db)[0]).toContain('NV_FUSE_OPT_FBIO_DEFECTIVE');
 });
});
