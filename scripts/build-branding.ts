import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';

// Optional authoring command. Checked-in assets keep normal builds browser-independent.
const mark=await readFile('public/brand/mark.svg','utf8');
await mkdir('docs/assets',{recursive:true});
await writeFile('public/favicon.svg',mark);
const cells=Array.from({length:8},(_,r)=>Array.from({length:9},(_,c)=>{
  const active=(r<2&&c<5)||(r===3&&c<3)||(r>3&&c===0);
  return `<rect x="${790+c*42}" y="${34+r*42}" width="30" height="30" rx="3" fill="${active?'#233d28':'#141f19'}" stroke="${active?'#557a50':'#29392f'}"/>${active?`<rect x="${798+c*42}" y="${42+r*42}" width="14" height="14" rx="1" fill="#a8e695"/>`:''}`;
}).join('')).join('');
const markContent=mark.replace(/<svg[^>]*>/,'').replace('</svg>','').replace(/<title>.*?<\/title>/,'');
const banner=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360" viewBox="0 0 1200 360" role="img" aria-labelledby="title desc">
<title id="title">GA100 FuseDB</title><desc id="desc">Explore your card. Follow the evidence. An open community reference for GA100 and CMP 170HX.</desc>
<rect width="1200" height="360" rx="12" fill="#0d1311"/>
${cells}<path d="M760 28V332" stroke="#29392f"/>
<g transform="translate(48 43) scale(.85)">${markContent}</g>
<g font-family="Segoe UI,Arial,sans-serif"><text x="112" y="80" font-size="34" font-weight="650" letter-spacing="-1" fill="#e5ede6">FuseDB</text><text x="50" y="159" font-size="46" font-weight="600" letter-spacing="-1.5" fill="#e5ede6">Explore your card.</text><text x="50" y="213" font-size="46" font-weight="600" letter-spacing="-1.5" fill="#a8e695">Follow the evidence.</text><text x="50" y="285" font-size="17" fill="#9aafa1">GA100 / CMP 170HX</text><text x="50" y="313" font-size="14" fill="#9aafa1">Community research. Local analysis. Open data.</text></g></svg>\n`;
await writeFile('docs/assets/fusedb-banner.svg',banner);
const social=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#0d1311"/><g transform="translate(0 135)">${banner.replace(/<svg[^>]*>/,'').replace('</svg>','')}</g></svg>`;
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({deviceScaleFactor:1});
  async function render(svg:string,width:number,height=width){
    await page.setViewportSize({width,height});
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await page.locator('body>svg').evaluate((el,size)=>{el.setAttribute('width',String(size.width));el.setAttribute('height',String(size.height));},{width,height});
    return page.screenshot({omitBackground:true});
  }
  const small:Buffer[]=[];
  for(const size of [16,32,48])small.push(await render(mark,size));
  const header=Buffer.alloc(6+16*small.length);header.writeUInt16LE(1,2);header.writeUInt16LE(small.length,4);
  let offset=header.length;
  small.forEach((png,i)=>{const base=6+i*16,size=[16,32,48][i];header[base]=size;header[base+1]=size;header.writeUInt16LE(1,base+4);header.writeUInt16LE(32,base+6);header.writeUInt32LE(png.length,base+8);header.writeUInt32LE(offset,base+12);offset+=png.length;});
  await writeFile('public/favicon.ico',Buffer.concat([header,...small]));
  await writeFile('public/favicon-32.png',small[1]);
  await writeFile('public/apple-touch-icon.png',await render(mark,180));
  for(const size of [192,512])await writeFile(`public/brand/icon-${size}.png`,await render(mark,size));
  await writeFile('public/brand/social-card.png',await render(social,1200,630));
}finally{await browser.close();}
console.log('Generated FuseDB banner, social card and SVG/ICO/PNG icons');
