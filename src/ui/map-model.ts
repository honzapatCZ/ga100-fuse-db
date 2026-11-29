import { byKind, type Database, type OfKind } from '../domain/schema';
export function fieldTone(fieldId:string,db:Database){
  const category=byKind(db,'field').find(f=>f.id===fieldId)?.category??'unknown';
  let hash=0;for(const c of category)hash=(hash*31+c.charCodeAt(0))>>>0;
  return `field-tone-${hash%8}`;
}
export function chainClaims(db:Database,architecture:string,chain:number,block:number,bit?:number){
  return byKind(db,'claim').filter(c=>{const l=c.location;return c.architecture===architecture&&l?.space==='chain'&&l.chain===chain&&l.bits.lo<=block*16+(bit??15)&&l.bits.hi>=block*16+(bit??0);});
}
export function physicalClaims(db:Database,architecture:string,macro:string,row:number,bit?:number){
  return byKind(db,'claim').filter(c=>{const l=c.location;return c.architecture===architecture&&l?.space==='physical'&&l.macro===macro&&[{row:l.row,bits:l.bits},...(l.continuation??[])].some(part=>part.row===row&&(bit===undefined||part.bits.lo<=bit&&part.bits.hi>=bit));});
}
/** Keep all represented families; a disputed bit must not inherit an arbitrary winning claim. */
export function physicalAppearance(db:Database,claims:OfKind<'claim'>[]){
  return {
    tones:[...new Set(claims.map(c=>fieldTone(c.fieldId,db)))].sort(),
    status:claims.some(c=>c.confidence==='contested')?'contested':claims.some(c=>c.conflictsWith.length>0)?'mapping-ambiguous':'',
  };
}
export function claimSources(db:Database,claims:OfKind<'claim'>[]){
  const ids=new Set(claims.flatMap(c=>c.evidenceIds));
  const evidence=byKind(db,'evidence').filter(e=>ids.has(e.id));
  return [...new Set(evidence.map(e=>e.sourceId))].map(id=>({source:byKind(db,'source').find(s=>s.id===id)!,evidence:evidence.filter(e=>e.sourceId===id)}));
}
