import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {syntheticMasks} from '../fixtures/card';

test('branding assets load and launcher icons resolve relative to the site',async({page,request})=>{
 await page.goto('/');
 const logo=page.getByRole('link',{name:'FuseDB home'}).locator('img');
 await expect(logo).toBeVisible();expect(await logo.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 for(const selector of ['link[rel="icon"][type="image/svg+xml"]','link[rel="shortcut icon"]','link[rel="apple-touch-icon"]']){
  const href=await page.locator(selector).getAttribute('href');expect((await request.get(new URL(href!,page.url()).href)).ok()).toBe(true);
 }
 const manifestURL=new URL((await page.locator('link[rel="manifest"]').getAttribute('href'))!,page.url());
 const manifest=await(await request.get(manifestURL.href)).json();expect(manifest.name).toBe('GA100 FuseDB');
 for(const icon of manifest.icons)expect((await request.get(new URL(icon.src,manifestURL).href)).ok()).toBe(true);
});

test('physical field colors show slices, alternatives and source context in both themes',async({page})=>{
 await page.goto('/#/ga100/physical?row=34');
 await expect(page.getByRole('combobox',{name:'Physical color mode'})).toHaveValue('field');
 const legend=page.getByLabel('Physical field color legend');
 const pes=legend.getByRole('button',{name:'PES_DEFECTIVE',exact:true});
 await pes.hover();
 for(const row of [34,35,36,37])await expect(page.getByRole('button',{name:new RegExp(`^main row ${row},`)})).toHaveClass(/field-highlight/);
 await pes.click();await expect(page).toHaveURL(/row=34/);
 const mapped=page.getByRole('button',{name:/^main row 34,/});await expect(mapped).toHaveClass(/physical-fields/);
 await expect(mapped.locator('.physical-color-bit')).toHaveCount(32);
 await expect(page.getByRole('button',{name:/^main row 28,/})).toHaveClass(/mapping-ambiguous/);
 await expect(page.getByRole('button',{name:/^main row 6,/})).toHaveClass(/contested/);
 await page.getByRole('button',{name:/^main row 36,/}).click();
 const bit=page.getByRole('button',{name:'main row 36 bit 11: PES_DEFECTIVE',exact:true});
 await bit.focus();await expect(page.getByRole('tooltip')).toContainText('sayhellotojungle');
 await page.keyboard.press('Escape');await expect(page.getByRole('tooltip')).toHaveCount(0);
 await page.mouse.move(0,0);
 await page.screenshot({path:'.cache/physical-colors-dark.png',fullPage:true});
 await page.getByRole('button',{name:'Toggle theme'}).click();
 await page.screenshot({path:'.cache/physical-colors-light.png',fullPage:true});
 await page.getByRole('combobox',{name:'Physical color mode'}).selectOption('region');await expect(mapped).toHaveClass(/region-regular/);await expect(mapped.locator('.physical-color-bit')).toHaveCount(0);
 await page.getByRole('combobox',{name:'Physical color mode'}).selectOption('observation');await expect(mapped).toHaveClass(/capture-unknown/);
 await page.getByRole('combobox',{name:'Address space'}).selectOption('rir');await expect(page.getByRole('button',{name:/^rir row \d+,/})).toHaveCount(8);
});

test('regular OTP slices and sourced IFF examples are inspectable and match local dumps',async({page})=>{
 await page.goto('/#/ga100/physical?row=36&bit=11');
 await expect(page.getByText('Continues at main row 36 · bits 0–11',{exact:true})).toBeVisible();
 await page.getByText('Attribution · sayhellotojungle',{exact:false}).first().click();
 await expect(page.getByRole('link',{name:/ffcalc\/hardrows.py:/})).toBeVisible();
 await page.getByText('IFF research · source examples & card matches',{exact:true}).click();
 await expect(page.getByRole('link',{name:'SS0 compute-speed IFF example',exact:true})).toBeVisible();
 await page.goto('/#/ga100/compare');
 const input=JSON.stringify({format:'fusedb.snapshot',schemaVersion:1,architecture:'ga100',sku:'cmp170hx-8gb',rows:[{macro:'main',row:484,value:'0x082381FD'},{macro:'main',row:485,value:'0x88888888'}]});
 await page.getByLabel('Import dump files').setInputFiles({name:'iff-synthetic.json',mimeType:'application/json',buffer:Buffer.from(input)});
 await page.goto('/#/ga100/physical?row=484');
 await page.getByText('IFF research · source examples & card matches',{exact:true}).click();
 await expect(page.getByText('Exact words observed at rows 484, 485. Execution is not established.',{exact:true})).toBeVisible();
});

test('reference, chain and physical explorers have working deep links',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await expect(page.getByRole('heading',{name:'A working map of'})).toBeVisible();
 await page.screenshot({path:'.cache/overview.png',fullPage:true});
 await page.getByRole('link',{name:'Logical chains',exact:true}).click();
 await page.getByRole('button',{name:'Chain 1 block 8 bit 3:',exact:false}).click();
 await expect(page).toHaveURL(/chain=1&block=8&bit=3/);await expect(page.getByRole('heading',{name:'Block inspector'})).toBeVisible();
 await page.goto('/#/ga100/physical?row=487');await expect(page.getByRole('heading',{name:'Row inspector'})).toBeVisible();
 await page.getByRole('combobox',{name:'Address space'}).selectOption('rir');await expect(page.getByRole('button',{name:/^rir row \d+,/})).toHaveCount(8);
 await page.goto('/#/entity/ga100.ecc_en');await expect(page.getByText('Console labels this UNVERIFIED',{exact:false})).toHaveCount(2);
 await expect(page.getByRole('link',{name:'Canonical YAML'})).toHaveAttribute('href',/ga100.ecc_en.yaml/);
 expect(errors).toEqual([]);
});
test('searches ECC and MMIO addresses and exports schema-valid YAML',async({page})=>{
 await page.goto('/#/ga100/registers');await page.getByRole('textbox',{name:'Search database'}).fill('0x00823814');
 await expect(page.getByRole('link',{name:'NV_FUSE_FEATURE_READOUT',exact:true})).toBeVisible();
 await page.goto('/#/data');await page.getByRole('button',{name:'Load annotated example shape'}).click();
 const d=page.waitForEvent('download');await page.getByRole('button',{name:'Validate schema & download YAML'}).click();expect((await d).suggestedFilename()).toMatch(/\.yaml$/);
 await expect(page.getByRole('status')).toContainText('Schema valid');
});
test('private imports, comparison, planner and exports work with networking disabled',async({page,context})=>{
 await page.goto('/#/ga100/compare');await page.getByRole('button',{name:'Load synthetic examples',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Snapshot differences'})).toBeVisible();
 await page.waitForLoadState('networkidle');
 const requests:string[]=[];page.on('request',r=>requests.push(r.url()));await context.setOffline(true);
 const generic=JSON.stringify({format:'fusedb.snapshot',schemaVersion:1,architecture:'ga100',sku:'cmp170hx-8gb',serial:'PRIVATE-SECRET',rows:[{macro:'main',row:0,value:'0x80000000'}]});
 await page.getByLabel('Import dump files').setInputFiles({name:'private.json',mimeType:'application/json',buffer:Buffer.from(generic)});
 await expect(page.locator('.snapshot-list strong').filter({hasText:'private.json'})).toBeVisible();
 await page.getByRole('button',{name:'Redaction preview',exact:true}).last().click();
 await expect(page.locator('pre')).not.toContainText('PRIVATE-SECRET');await expect(page.locator('pre')).not.toContainText('80000000');
 const diff=page.waitForEvent('download');await page.getByRole('button',{name:'JSON',exact:true}).click();expect((await diff).suggestedFilename()).toBe('comparison.json');
 await page.locator('.snapshot-card').first().getByRole('button',{name:'View improvements',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Your card at a glance'})).toBeVisible();
 const pcie=page.locator('.improvement').filter({has:page.getByRole('heading',{name:'Review Gen4 and boot-policy gates'})});
 await pcie.getByRole('checkbox').check();await expect(page.getByRole('heading',{name:'2 candidates · manual review'})).toBeVisible();
 await expect(page.getByText('0x00510BC2',{exact:true})).toBeVisible();
 const report=page.waitForEvent('download');await page.getByRole('button',{name:'JSON report'}).click();expect((await report).suggestedFilename()).toBe('fusedb-analysis.json');
 expect(requests).toEqual([]);
});
test('malformed imports show actionable diagnostics and keep original text available',async({page})=>{
 await page.goto('/#/ga100/compare');await page.getByLabel('Import dump files').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{bad')});
 await expect(page.getByRole('alert')).toContainText('Invalid JSON');await expect(page.getByRole('button',{name:'Save original text locally'})).toBeVisible();
});
test('core views pass accessibility checks in both themes and mobile remains usable',async({page})=>{
 test.setTimeout(120000);
 await page.goto('/#/ga100/compare');await page.getByRole('button',{name:'Load synthetic examples',exact:true}).click();
 for(const theme of ['dark','light']){
  await page.goto('/');if(theme==='light')await page.getByRole('button',{name:'Toggle theme'}).click();
  await page.getByRole('link',{name:'Compare dumps',exact:true}).click();await page.getByRole('button',{name:'Load synthetic examples',exact:true}).click();
  for(const route of ['/#/','/#/ga100/chains','/#/ga100/physical?row=6','/#/ga100/registers','/#/ga100/compare','/#/ga100/improve','/#/sources','/#/data']){
   await page.goto(route);if(route.endsWith('/improve'))await expect(page.getByRole('heading',{name:'Your card at a glance'})).toBeVisible();const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations,`${theme} ${route}`).toEqual([]);
  }
 }
 await page.setViewportSize({width:390,height:844});await page.goto('/#/ga100/improve');
 await expect(page.getByRole('heading',{name:'Your card at a glance'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('import leads directly to grouped improvements with current and target observations',async({page})=>{
 await page.goto('/#/ga100/compare');await page.getByRole('button',{name:'Load synthetic examples',exact:true}).click();
 await page.locator('.snapshot-card').first().getByRole('button',{name:'View improvements',exact:true}).click();
 await expect(page).toHaveURL(/ga100\/improve/);
 const summary=page.getByLabel('Improvement result filters');
 await expect(summary.getByRole('button',{name:'1 Available improvements',exact:true})).toBeVisible();
 await expect(summary.getByRole('button',{name:'0 Already present',exact:true})).toBeVisible();
 await summary.getByRole('button',{name:'1 Available improvements',exact:true}).click();
 await expect(page.locator('.improvement')).toHaveCount(1);
 await expect(page.getByRole('columnheader',{name:'Current capture',exact:true})).toBeVisible();
 await expect(page.getByRole('columnheader',{name:'Target',exact:true})).toBeVisible();
 await expect(page.locator('.settings-table')).toContainText('0x00000001');
 await expect(page.locator('.settings-table')).toContainText('0x00000000');
 await page.locator('.improvement').getByRole('checkbox').check();
 await expect(page.getByRole('heading',{name:'2 candidates · manual review'})).toBeVisible();
 await page.getByLabel('Active snapshot').selectOption('1');
 await expect(summary.getByRole('button',{name:'1 Already present',exact:true})).toBeVisible();
 await summary.getByRole('button',{name:'1 Already present',exact:true}).click();
 await expect(page.locator('.improvement')).toHaveCount(1);
 await expect(page.locator('.improvement')).toContainText('No candidate change is needed');
 await expect(page.locator('.improvement').getByRole('checkbox')).toHaveCount(0);
 await expect(page.locator('.plan-total')).toContainText('0');
});

test('direct card import distinguishes known incompatibility from missing card information',async({page})=>{
 const capture=(sku:string|null)=>Buffer.from(JSON.stringify({format:'fusedb.snapshot',schemaVersion:1,architecture:'ga100',sku,rows:[{macro:'main',row:0,value:'0x00000000'}]}));
 await page.goto('/#/ga100/improve');
 await page.getByLabel('Import card for improvements').setInputFiles({name:'my-10gb-card.json',mimeType:'application/json',buffer:capture('cmp170hx-10gb')});
 await expect(page.getByRole('heading',{name:'Your card at a glance'})).toBeVisible();
 const summary=page.getByLabel('Improvement result filters');
 await summary.getByRole('button',{name:'7 Incompatible',exact:true}).click();
 await expect(page.locator('.result-incompatible')).toHaveCount(7);
 await expect(page.locator('.result-incompatible').first()).toContainText('cmp170hx-10gb is outside the supported scope');
 await expect(page.locator('.result-incompatible input[type=checkbox]')).toHaveCount(0);
 await page.getByLabel('Import card for improvements').setInputFiles({name:'unknown-sku.json',mimeType:'application/json',buffer:capture(null)});
 await expect(summary.getByRole('button',{name:'0 Incompatible',exact:true})).toBeVisible();
 await summary.getByRole('button',{name:'7 Needs attention',exact:true}).click();
 await expect(page.locator('.result-attention')).toHaveCount(7);
 await expect(page.locator('.result-attention').first()).toContainText('Card SKU is missing');
});

test('map hover highlights a complete field across blocks and exposes attribution without guessing missing values',async({page})=>{
 await page.setViewportSize({width:1440,height:1000});await page.goto('/#/ga100/chains?chain=1&block=7');
 await page.getByRole('button',{name:'Chain 1 block 7 bit 0: FBPA_DISABLE',exact:true}).hover();
 await expect(page.getByRole('tooltip')).toContainText('FBPA_DISABLE');await expect(page.getByRole('tooltip')).toContainText('Kate Land');
 await expect(page.locator('.matrix button.field-highlight')).toHaveCount(24);
 await page.screenshot({path:'.cache/chain-hover.png',fullPage:true});
 await page.getByLabel('Chain color mode').selectOption('value');
 await expect(page.locator('.matrix button.bit-cell').first()).toHaveText('?');
 await page.getByRole('button',{name:'Chain 1 block 8 bit 3: GPC_DISABLE',exact:true}).focus();
 await expect(page.getByRole('tooltip')).toContainText('GPC_DISABLE');
 await page.keyboard.press('Escape');await expect(page.getByRole('tooltip')).toHaveCount(0);
 await page.goto('/#/ga100/physical?row=6');
 await page.getByRole('button',{name:'main row 6 bit 28: ECC_EN, disputed mapping',exact:true}).hover();
 await expect(page.getByRole('tooltip')).toContainText('Disputed mapping');
 await page.screenshot({path:'.cache/physical-hover.png',fullPage:true});
});

test('mask-derived recipes are selectable only when this card supplies all masks and consistent readbacks',async({page})=>{
 const{s}=syntheticMasks();
 const rows=Object.entries(s.rows).flatMap(([macro,values])=>Object.entries(values).map(([row,value])=>({macro,row:Number(row),value})));
 const file=JSON.stringify({format:'fusedb.snapshot',schemaVersion:1,architecture:s.architecture,sku:s.sku,state:'synthetic',rows,registers:s.registers});
 await page.goto('/#/ga100/improve');await page.getByLabel('Import card for improvements').setInputFiles({name:'synthetic-masks.json',mimeType:'application/json',buffer:Buffer.from(file)});
 for(const title of ['Memory partition floorsweep','GPC / TPC compute floorsweep','NVLink disable-mask review']){
  const card=page.locator('.improvement').filter({has:page.getByRole('heading',{name:title,exact:true})});
  await expect(card).toContainText('From this card:');await card.getByRole('checkbox').check();
 }
 await expect(page.locator('.plan-total')).toContainText('3');await expect(page.locator('.candidate')).not.toHaveCount(0);
 await page.screenshot({path:'.cache/mask-planner.png',fullPage:true});
 await page.getByRole('link',{name:'Sources',exact:true}).click();
 await expect(page.getByText('Functional verification',{exact:true}).first()).toBeVisible();
 await expect(page.getByText('A coverage signal, not a probability of correctness or a recommendation.')).toBeVisible();
});
