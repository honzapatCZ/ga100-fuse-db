import {readFileSync} from 'node:fs';
const raw=JSON.parse(readFileSync('src/generated/database.json','utf8'));
import {byKind,hex,type Database} from '../../src/domain/schema';
import {fromPublic} from '../../src/domain/dumps';
const db=raw as unknown as Database;
export function syntheticMasks(){
 const s=fromPublic(byKind(db,'snapshot').find(s=>s.id.endsWith('before'))!,byKind(db,'card')[0],db);
 const values:Record<string,[number,number]>={fbp:[3,1],fbio:[15,3],fbpa:[15,3],rop_l2:[15,3],gpc:[2,0],pes:[3,1],nvlink:[7,2]};
 for(let n=0;n<8;n++)values[`tpc_gpc${n}`]=[n===0?3:0,n===0?1:0];
 const blocks=new Map<number,bigint>();
 for(const [name,[current,defect]]of Object.entries(values)){
  const c=byKind(db,'claim').find(c=>c.id===`ga100.claim.${name}_disable.chain`)!;
  const l=c.location;if(l?.space!=='chain')throw new Error('Fixture requires source-backed chain claim');
  for(let b=Math.floor(l.bits.lo/16);b<=Math.floor(l.bits.hi/16);b++)if(!blocks.has(b))blocks.set(b,0xA5A5n);
  for(let bit=l.bits.lo;bit<=l.bits.hi;bit++){const b=Math.floor(bit/16),mask=1n<<BigInt(bit%16);blocks.set(b,(blocks.get(b)!&~mask)|(((BigInt(current)>>BigInt(bit-l.bits.lo))&1n)<<BigInt(bit%16)));}
  s.registers[`ga100.reg.${name}_disable`]=hex(current);s.registers[`ga100.reg.${name}_defective`]=hex(defect);
 }
 for(let r=222;r<=487;r++)s.rows.main[r]=hex(0);
 let row=222;for(const[b,data]of [...blocks].sort((a,b)=>a[0]-b[0]))s.rows.main[row++]=hex((data<<16n)|(BigInt(b)<<6n)|1n);
 return {s,values};
}
