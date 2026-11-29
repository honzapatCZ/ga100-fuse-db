import {describe,it,expect} from 'vitest';
import raw from '../src/generated/database.json';
import {byKind,type Database} from '../src/domain/schema';
import {evidenceProfile} from '../src/domain/evidence';
import {fieldTone,chainClaims,physicalAppearance,physicalClaims} from '../src/ui/map-model';
const db=raw as unknown as Database;
describe('verification signals and map semantics',()=>{
 it('does not count wiki mirrors or multiple cards from the same tester as independent verification',()=>{
  const copy=structuredClone(db),e=byKind(copy,'experiment').find(e=>e.id==='ga100.experiment.hbm-reported')!;
  copy.entities.push({...structuredClone(e),id:'test.report-mirror',testerId:'tester.mirror'});
  const profile=evidenceProfile(copy,['ev.lab-results']);expect(profile.comparableTesters).toBe(1);expect(profile.score).toBe(25);
 });
 it('counts distinct origins and testers within one scope while excluding readback from functional points',()=>{
  const copy=structuredClone(db),e=byKind(copy,'experiment').find(e=>e.id==='ga100.experiment.hbm-reported')!;
  copy.entities.push({...structuredClone(e),id:'test.independent',testerId:'tester.second',originId:'origin.second'});
  expect(evidenceProfile(copy,['ev.lab-results']).score).toBe(65);
  copy.entities.push({...structuredClone(e),id:'test.readback',testKind:'readback',testerId:'tester.third',originId:'origin.third'});
  expect(evidenceProfile(copy,['ev.lab-results']).score).toBe(65);expect(evidenceProfile(copy,['ev.lab-results']).readbackReports).toBe(1);
 });
 it('keeps differently scoped failures separate and caps comparable mixed outcomes',()=>{
  const copy=structuredClone(db),e=byKind(copy,'experiment').find(e=>e.id==='ga100.experiment.hbm-reported')!;
  copy.entities.push({...structuredClone(e),id:'test.failure',testerId:'tester.second',originId:'origin.second',outcome:'reported_failed'});
  const p=evidenceProfile(copy,['ev.lab-results']);expect(p.mixed).toBe(true);expect(p.score).toBeLessThanOrEqual(25);
 });
 it('assigns stable family colors and finds a field across adjacent blocks',()=>{
  const before=fieldTone('ga100.fbpa_disable',db),copy=structuredClone(db);copy.entities.reverse();expect(fieldTone('ga100.fbpa_disable',copy)).toBe(before);
  expect(chainClaims(db,'ga100',1,6,15).some(c=>c.fieldId==='ga100.fbpa_disable')).toBe(true);
  expect(chainClaims(db,'ga100',1,7,0).some(c=>c.fieldId==='ga100.fbpa_disable')).toBe(true);
 });
 it('does not mark an unrelated field contested just because a shared source also covers a disputed mapping',()=>{
  expect(evidenceProfile(db,['ev.blog-fields'],['ga100.fbpa_disable']).disputed).toBe(false);
  expect(evidenceProfile(db,['ev.blog-fields'],['ga100.pcie_gen3_disable']).disputed).toBe(true);
 });
 it('retains every physical family and distinguishes alternatives from disputed findings',()=>{
  expect(physicalAppearance(db,[])).toEqual({tones:[],status:''});
  const alias=physicalAppearance(db,physicalClaims(db,'ga100','main',28));expect(alias.status).toBe('mapping-ambiguous');
  const ecc=physicalAppearance(db,physicalClaims(db,'ga100','main',6));expect(ecc.status).toBe('contested');expect(ecc.tones.length).toBeGreaterThan(1);
  expect(physicalAppearance(db,physicalClaims(db,'ga100','main',6).reverse())).toEqual(ecc);
  const pes=physicalAppearance(db,physicalClaims(db,'ga100','main',36,11));expect(pes.tones).toEqual([fieldTone('ga100.pes_defective',db)]);
 });
});
