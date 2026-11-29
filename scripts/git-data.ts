import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {entitySchema,type Database} from '../src/domain/schema';
import {parseYaml} from './build-data';

/** Read canonical data at a revision without checking out or executing that revision. */
export function databaseAtRevision(revision:string,cwd=process.cwd()):Database|undefined{
  if(!/^[a-f0-9]{7,40}$/i.test(revision))throw new Error('BASE_SHA must be a hexadecimal Git revision');
  const names=execFileSync('git',['ls-tree','-r','--name-only',revision,'--','data'],{cwd,encoding:'utf8'}).trim().split('\n').filter(p=>p.endsWith('.yaml'));
  if(!names.includes('data/schema-version.yaml'))return undefined;
  const output=execFileSync('git',['cat-file','--batch'],{cwd,input:names.map(p=>`${revision}:${p}\n`).join(''),maxBuffer:30_000_000});
  const docs=new Map<string,string>();let offset=0;
  for(const name of names){
    const end=output.indexOf(10,offset);const header=output.subarray(offset,end).toString('utf8');
    const match=header.match(/^[a-f0-9]+ blob (\d+)$/);if(!match)throw new Error(`Cannot read baseline YAML ${name}: ${header}`);
    const size=Number(match[1]);docs.set(name,output.subarray(end+1,end+1+size).toString('utf8'));offset=end+size+2;
  }
  const release=parseYaml(docs.get('data/schema-version.yaml')!,'baseline release');
  const entities=[...docs].filter(([name])=>name.startsWith('data/architectures/')).map(([name,text])=>entitySchema.parse(parseYaml(text,name))).sort((a,b)=>a.id.localeCompare(b.id));
  return {schemaVersion:1,version:release.version,commit:`sha256:${createHash('sha256').update(JSON.stringify(entities)).digest('hex')}`,entities,search:entities.map(e=>({id:e.id,text:JSON.stringify(e).toLowerCase()}))};
}
