/** Research-only fetcher. Output is ignored; no finding is promoted to canonical data. */
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const origin='https://cmp.wiki';
const titles=['Fuse_reference:_every_field_and_how_to_compute_it','Fuses_and_floorsweep_maps','Full_SM_unlock','NVLink','ECC','Unlock_without_bricking','CMPGlitch_fuse_research_archive','Reference_library'];
const directory='.research/wiki-crawl';
const robots=await fetch(`${origin}/robots.txt`);
if(!robots.ok)throw new Error(`Cannot verify crawl policy (${robots.status}); stopped`);
const policy=await robots.text();
const disallowed=policy.split(/\r?\n/).map(line=>line.match(/^Disallow:\s*(\S+)/i)?.[1]).filter((v):v is string=>!!v);
if(disallowed.some(p=>p==='/'||p==='/wiki/'||p==='/wiki'))throw new Error('Wiki crawl path disallowed by robots.txt');
await mkdir(directory,{recursive:true});
const index=[];
for(const title of titles){
  const path=`/wiki/${title}`;
  if(disallowed.some(p=>path.startsWith(p)))continue;
  const response=await fetch(`${origin}${path}`,{headers:{'User-Agent':'GA100-FuseDB-research/0.2 (bounded public-source review; no submissions)'}});
  if(!response.ok)throw new Error(`${title}: HTTP ${response.status}`);
  const html=await response.text(),revision=html.match(/oldid=(\d+)/)?.[1]??null;
  const external=[...html.matchAll(/href="(https:\/\/github\.com\/[^"#]+)[^"]*"/g)].map(m=>m[1].replaceAll('&amp;','&'));
  const headings=[...html.matchAll(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/g)].map(m=>m[1].replace(/<[^>]+>/g,'').replaceAll('&amp;','&'));
  const entry={title,url:response.url,revision,sha256:createHash('sha256').update(html).digest('hex'),headings,primaryRepositories:[...new Set(external)]};
  index.push(entry);await writeFile(`${directory}/${title}.html`,html);
  console.log(`${title}: revision ${revision??'unresolved'}, ${headings.length} sections`);
}
await writeFile(`${directory}/index.json`,JSON.stringify(index,null,2)+'\n');
console.log(`${index.length} pages inspected. Review sources before authoring YAML; raw content is not published.`);
