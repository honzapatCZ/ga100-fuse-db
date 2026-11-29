import {describe,it,expect} from 'vitest';
import raw from '../src/generated/database.json';
import {byKind,type Database} from '../src/domain/schema';
import {importDump,extractField,matchRecordPatterns,decode} from '../src/domain/dumps';
import {validateDatabase} from '../src/domain/validate';
import {physicalClaims} from '../src/ui/map-model';
const db=raw as unknown as Database;
const claim=(id:string)=>byKind(db,'claim').find(c=>c.id===id)!;
const snapshot=(rows:Record<number,string|null>,sku='cmp170hx-8gb')=>importDump(JSON.stringify({format:'fusedb.snapshot',schemaVersion:1,architecture:'ga100',sku,rows:Object.entries(rows).map(([row,value])=>({macro:'main',row:Number(row),value}))}),'synthetic.json',db);

describe('source-backed regular OTP observations',()=>{
 it('assembles a cross-row PES field without mixing redundant copies',()=>{
  const s=snapshot({34:'0xABC00000',36:'0x00000123',35:'0x45600000',37:'0x00000789'});
  expect(extractField(s,db,claim('ga100.claim.pes_defective.otp564.pri'))).toBe('0x00123ABC');
  expect(extractField(s,db,claim('ga100.claim.pes_defective.otp564.red'))).toBe('0x00789456');
  delete s.rows.main[36];expect(extractField(s,db,claim('ga100.claim.pes_defective.otp564.pri'))).toBeNull();
  s.rows.main[34]='0x00000000';s.rows.main[36]='0x00000000';expect(extractField(s,db,claim('ga100.claim.pes_defective.otp564.pri'))).toBe('0x00000000');
 });
 it('finds physical overlays on continuation rows and retains unresolved alternatives',()=>{
  expect(physicalClaims(db,'ga100','main',36,11).some(c=>c.id==='ga100.claim.pes_defective.otp564.pri')).toBe(true);
  expect(physicalClaims(db,'ga100','main',36,12).some(c=>c.id==='ga100.claim.pes_defective.otp564.pri')).toBe(false);
  const c=claim('ga100.claim.fbpa_defective.otp444.pri');expect(c.confidence).toBe('inferred');expect(c.conflictsWith).toHaveLength(2);
  expect(claim('ga100.claim.nvlink_defective.otp-unknown').location).toBeNull();
 });
 it('checks gaps, overlap, field width and multi-row FPF misuse',()=>{
  const copy=structuredClone(db),c=byKind(copy,'claim').find(c=>c.id==='ga100.claim.pes_defective.otp564.pri')!;
  if(c.location?.space!=='physical')throw new Error('fixture');
  c.location.continuation![0].fieldBits={lo:13,hi:24};expect(validateDatabase(copy).join()).toContain('contiguous');
  c.location.continuation![0].fieldBits={lo:0,hi:11};expect(validateDatabase(copy).join()).toContain('overlapping');
  c.location.continuation![0].fieldBits={lo:12,hi:23};c.polarity='set_enables';
  const recipe=byKind(copy,'recipe').find(r=>r.id==='ga100.recipe.control')!;recipe.operations=[{op:'fpf_set',claimId:c.id,value:'0x00000001'}];
  expect(validateDatabase(copy).join()).toContain('multi-row OTP mappings are observation-only');
 });
});
describe('IFF examples remain annotations, not a guessed instruction decoder',()=>{
 it('requires all exact consecutive words in the source SKU and record address space',()=>{
  const s=snapshot({484:'0x082381FD',485:'0x88888888'});
  expect(matchRecordPatterns(s,db).map(m=>[m.pattern.id,m.rows])).toEqual([['ga100.iff.ss0-example',[484,485]]]);
  s.rows.main[485]='0x88888889';expect(matchRecordPatterns(s,db)).toEqual([]);
  delete s.rows.main[485];expect(matchRecordPatterns(s,db)).toEqual([]);
  expect(matchRecordPatterns(snapshot({2:'0x082381FD',3:'0x88888888'}),db)).toEqual([]);
  expect(matchRecordPatterns(snapshot({484:'0x082381FD',485:'0x88888888'},'cmp170hx-10gb'),db)).toEqual([]);
 });
 it('does not decode a macro operand as an ordinary FF record or trust later replay',()=>{
  const s=snapshot({483:'0x00010001',484:'0x082381FD',485:'0x88888888',486:'0x00020001'});
  s.registers['ga100.reg.iff_record']='0x01FB01E8';
  const d=decode(s,byKind(db,'architecture')[0]);
  expect(d.records.map(r=>r.type)).toEqual(['FF','IFF','ambiguous','ambiguous']);
  expect(d.records[2].chain).toBeNull();expect(d.records[3].data).toBeNull();
  expect(Object.keys(d.blocks)).toEqual(['1:0']);expect(d.blocks['1:0'].effective).toBeNull();expect(d.complete).toBe(false);
 });
});
