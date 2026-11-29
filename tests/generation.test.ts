import {it,expect} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,cpSync,existsSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {databaseAtRevision} from '../scripts/git-data';
const root=process.cwd();
function fixture(){mkdirSync('.cache',{recursive:true});return mkdtempSync(resolve('.cache','generation-test-'));}
it('validates from a clean checkout without writing outputs, then builds all exports',()=>{
 const dir=fixture();try{
  for(const path of ['data','schemas','CONTRIBUTING.md'])cpSync(join(root,path),join(dir,path),{recursive:true});
  const run=(args:string[])=>execFileSync(process.execPath,[join(root,'node_modules/tsx/dist/cli.mjs'),join(root,'scripts/build-data.ts'),...args],{cwd:dir,encoding:'utf8'});
  expect(run(['--check'])).toContain('deterministic generation');expect(existsSync(join(dir,'public'))).toBe(false);expect(existsSync(join(dir,'src'))).toBe(false);
  expect(run([])).toContain('Generated');expect(existsSync(join(dir,'src/generated/database.json'))).toBe(true);
  const paths=JSON.parse(readFileSync(join(dir,'public/data/paths.json'),'utf8'));
  expect(Object.values(paths).every(path=>existsSync(join(dir,'public',path as string)))).toBe(true);
  writeFileSync(join(dir,'public/data/removed-claim.yaml'),'stale');run([]);expect(existsSync(join(dir,'public/data/removed-claim.yaml'))).toBe(false);
 }finally{rmSync(dir,{recursive:true,force:true});}
},30000);
it('reconstructs a Unicode YAML-only Git baseline without generated exports',()=>{
 const dir=fixture();try{
  const git=(args:string[])=>execFileSync('git',args,{cwd:dir,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
  git(['init','--template=']);mkdirSync(join(dir,'data/architectures/ga100'),{recursive:true});
  writeFileSync(join(dir,'data/schema-version.yaml'),'schemaVersion: 1\nversion: 0.1.0\nsourceRepository: null\n');
  writeFileSync(join(dir,'data/architectures/ga100/test.yaml'),'schemaVersion: 1\nid: test.field\narchitecture: ga100\nkind: field\nevidenceIds: []\nname: "Příliš žluťoučký GPU"\naliases: []\ncategory: research\ndescription: Unicode\ntags: []\nunknowns: []\n');
  git(['add','data']);git(['-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false','commit','-m','YAML only']);
  const db=databaseAtRevision(git(['rev-parse','HEAD']),dir)!;expect(db.version).toBe('0.1.0');expect(db.entities[0]).toMatchObject({name:'Příliš žluťoučký GPU'});expect(db.commit).toMatch(/^sha256:/);
  expect(()=>databaseAtRevision('--all',dir)).toThrow('hexadecimal');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
