import {it,expect} from 'vitest';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {dependencyNotices} from '../scripts/build-notices';

it('preserves full production licenses and notices, excludes dev packages, and rejects incomplete installations',async()=>{
 mkdirSync('.cache',{recursive:true});const root=mkdtempSync(resolve('.cache','notice-test-'));
 try{
  writeFileSync(join(root,'package-lock.json'),JSON.stringify({packages:{'':{},'node_modules/example':{version:'1.0.0'},'node_modules/test-only':{version:'1.0.0',dev:true}}}));
  const pkg=join(root,'node_modules/example');mkdirSync(pkg,{recursive:true});
  writeFileSync(join(pkg,'package.json'),JSON.stringify({name:'example',version:'1.0.0',license:'MIT'}));
  await expect(dependencyNotices(root)).rejects.toThrow('Missing license text');
  writeFileSync(join(pkg,'LICENSE'),'Original copyright and permission text.\r\n');writeFileSync(join(pkg,'NOTICE.txt'),'Extra attribution.\n');
  const text=await dependencyNotices(root);expect(text).toContain('example@1.0.0');expect(text).toContain('Original copyright and permission text.');expect(text).toContain('Extra attribution.');expect(text).not.toContain('test-only');
  writeFileSync(join(pkg,'package.json'),JSON.stringify({name:'example',version:'2.0.0',license:'MIT'}));
  await expect(dependencyNotices(root)).rejects.toThrow('differs from lockfile');
 }finally{rmSync(root,{recursive:true,force:true});}
});
