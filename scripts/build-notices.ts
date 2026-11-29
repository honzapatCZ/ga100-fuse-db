import {cp,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';

type LockedPackage={version?:string;dev?:boolean;devOptional?:boolean;link?:boolean};
const licenseFile=/^(?:licen[cs]e|copying)(?:[.-].*)?$/i;
const noticeFile=/^notice(?:[.-].*)?$/i;

/** Preserve installed production-package license texts; never infer permission from an SPDX label. */
export async function dependencyNotices(root=process.cwd()):Promise<string>{
  const lock=JSON.parse(await readFile(join(root,'package-lock.json'),'utf8')) as {packages:Record<string,LockedPackage>};
  const sections=['Third-party runtime dependency licenses','Generated from package-lock.json and installed package notices.','Project and imported research attribution: THIRD_PARTY_NOTICES.md.',''];
  for(const [path,entry] of Object.entries(lock.packages).sort(([a],[b])=>a<b?-1:a>b?1:0)){
    if(!path||entry.dev)continue;
    const folder=resolve(root,path),rel=relative(resolve(root),folder);
    if(!path.startsWith('node_modules/')||path.split('/').some(p=>p==='..'||p==='.')||rel.startsWith('..')||entry.link)throw new Error(`Unsupported dependency location: ${path}`);
    const pkg=JSON.parse(await readFile(join(folder,'package.json'),'utf8')) as {name:string;version:string;license?:string};
    if(!pkg.name||!entry.version||pkg.version!==entry.version)throw new Error(`Installed dependency differs from lockfile: ${path}. Run npm ci.`);
    const files=(await readdir(folder,{withFileTypes:true})).filter(f=>f.isFile()&&(licenseFile.test(f.name)||noticeFile.test(f.name))).map(f=>f.name).sort();
    if(!files.some(name=>licenseFile.test(name)))throw new Error(`Missing license text for ${pkg.name}@${pkg.version}; review redistribution before building.`);
    sections.push('='.repeat(72),`${pkg.name}@${pkg.version}`,`Declared license: ${pkg.license??'not specified'}`);
    for(const file of files)sections.push(`--- ${file} ---`,(await readFile(join(folder,file),'utf8')).replace(/\r\n/g,'\n').trimEnd(),'');
  }
  return sections.join('\n')+'\n';
}

export async function buildNotices(root=process.cwd()){
  // Validate all notice inputs before producing any public files.
  const notices=await dependencyNotices(root);
  const files=['LICENSE','README.md','CONTRIBUTING.md','CODE_OF_CONDUCT.md','SECURITY.md','SUPPORT.md','ACCESSIBILITY.md','THIRD_PARTY_NOTICES.md','CHANGELOG.md','GA100-FuseDB-Codex-Spec-v2.md',...(await readdir(join(root,'docs'))).filter(f=>f.endsWith('.md')).sort().map(f=>`docs/${f}`)];
  const docs=await Promise.all(files.map(async path=>[path,await readFile(join(root,path),'utf8')] as const));
  for(const [path,text] of docs){await mkdir(join(root,'public',path,'..'),{recursive:true});await writeFile(join(root,'public',path),text);}
  await cp(join(root,'docs/assets'),join(root,'public/docs/assets'),{recursive:true});
  await writeFile(join(root,'public/THIRD_PARTY_LICENSES.txt'),notices);
  console.log('Generated runtime license notices and public community documentation');
}
if(process.argv[1]?.replaceAll('\\','/').endsWith('scripts/build-notices.ts'))await buildNotices();
