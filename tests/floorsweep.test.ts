import {syntheticMasks} from './fixtures/card';
import {describe,it,expect} from 'vitest';
import raw from '../src/generated/database.json';
import {byKind,hex,type Database} from '../src/domain/schema';
import {extractField} from '../src/domain/dumps';
import {makePlan} from '../src/domain/planner';
const db=raw as unknown as Database;

describe('source-backed mask-derived candidates',()=>{
 it('derives FB/TPC/PES/NVLink targets from this same snapshot, merges shared blocks and replays the results',async()=>{
  const{s,values}=syntheticMasks();
  const p=await makePlan(db,s,{goals:['memory','compute','connectivity'],selected:['ga100.improve.hbm','ga100.improve.compute','ga100.improve.nvlink']});
  expect(p.blockers).toEqual([]);expect(p.candidates.length).toBeGreaterThan(0);
  const after=structuredClone(s);for(const c of p.candidates)after.rows.main[c.row]=c.encoded;
  for(const[name,[,target]]of Object.entries(values)){const claim=byKind(db,'claim').find(c=>c.id===`ga100.claim.${name}_disable.chain`)!;expect(extractField(after,db,claim),name).toBe(hex(target));}
  const positions=p.candidates.map(c=>c.block);
  const gpc=positions.indexOf(8),fbp=positions.indexOf(19);
  for(const block of [11,12,13,14,15,16,17])if(positions.includes(block))expect(positions.indexOf(block)).toBeLessThan(gpc);
  for(const block of [5,6,7,8,20,21])if(positions.includes(block))expect(positions.indexOf(block)).toBeLessThan(fbp);
  for(const c of p.candidates){
   let allowed=0n;for(const id of c.claimIds){const l=byKind(db,'claim').find(cl=>cl.id===id)!.location;if(l?.space==='chain')for(let bit=l.bits.lo;bit<=l.bits.hi;bit++)if(Math.floor(bit/16)===c.block)allowed|=1n<<BigInt(bit%16);}
   expect((BigInt(c.before)^BigInt(c.after))&~allowed).toBe(0n);
  }
 });
 it('blocks inconsistent paired defect masks and partial input instead of guessing a target',async()=>{
  const{s}=syntheticMasks();s.registers['ga100.reg.fbio_defective']=hex(4);
  let p=await makePlan(db,s,{goals:['memory'],selected:['ga100.improve.hbm']});expect(p.candidates).toEqual([]);expect(p.assessments.find(a=>a.id==='ga100.improve.hbm')?.state).toBe('blocked');
  s.registers['ga100.reg.fbio_defective']=hex(3);delete s.rows.main[487];p=await makePlan(db,s,{goals:['memory'],selected:['ga100.improve.hbm']});expect(p.candidates).toEqual([]);
 });
 it('blocks a live GPC target with every TPC defective, and missing defect observations',async()=>{
  const{s}=syntheticMasks();s.registers['ga100.reg.tpc_gpc1_defective']=hex(255);
  expect((await makePlan(db,s,{goals:['compute'],selected:['ga100.improve.compute']})).candidates).toEqual([]);
  delete s.registers['ga100.reg.nvlink_defective'];expect((await makePlan(db,s,{goals:['connectivity'],selected:['ga100.improve.nvlink']})).candidates).toEqual([]);
 });
 it('does not call a mask already present when baseline register readback conflicts',async()=>{
  const{s}=syntheticMasks();s.registers['ga100.reg.fbp_disable']=hex(0);
  expect((await makePlan(db,s,{goals:['memory'],selected:[]})).assessments.find(a=>a.id==='ga100.improve.hbm')?.state).toBe('blocked');
 });
});
