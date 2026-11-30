import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowRight, ArrowUpCircle, Ban, BookOpen, Boxes, CheckCircle2, ChevronRight, CircleHelp, Cpu, Database as DatabaseIcon, Download, ExternalLink, FileCode2, FlaskConical, Github, GitCompareArrows, GitPullRequest, Grid2X2, Info, Layers, Moon, Search, ShieldCheck, Sun, Upload, X } from 'lucide-react';
import { stringify } from 'yaml';
import rawDatabase from './generated/database.json';
import { byKind, entitySchema, hex, type Database, type Entity, type OfKind } from './domain/schema';
import { compare, csv, decode, extractField, fromPublic, importDump, layout, matchRecordPatterns, redacted, type Snapshot } from './domain/dumps';
import { independentEvidence, makePlan, planMarkdown, type Assessment, type Plan } from './domain/planner';
import { prerequisiteSummary, resultGroup, resultGroups, targetSettings, type ResultGroup } from './ui/planner-model';
import { evidenceProfile } from './domain/evidence';
import { chainClaims, physicalClaims, physicalAppearance, fieldTone, claimSources } from './ui/map-model';
import './style.css';

const db = rawDatabase as unknown as Database & { paths: Record<string, string> };
const base = import.meta.env.BASE_URL;
const repositoryURL=import.meta.env.VITE_REPOSITORY_URL||'https://github.com/honzapatCZ/ga100-fuse-db';
const nav = [
  ['overview','Overview',DatabaseIcon],['chains','Logical chains',Layers],['physical','Physical fuses',Grid2X2],['registers','Registers',FileCode2],['features','Features & groups',Boxes],
  ['compare','Compare dumps',GitCompareArrows],['improve','Improvement planner',Activity],['cards','Card catalog',Cpu],['research','Research & evidence',FlaskConical],['sources','Sources',BookOpen],['data','Data & contribute',GitPullRequest],
] as const;
const entityRoute = (id: string) => `#/entity/${encodeURIComponent(id)}`;
const routeFor = (section: string, arch = 'ga100') => section === 'overview' ? '#/' : ['sources','data'].includes(section) ? `#/${section}` : `#/${arch}/${section}`;
const label = (id: string) => { const e = db.entities.find(e => e.id === id); return e ? 'name' in e ? e.name : 'title' in e ? e.title : e.id : id; };
function link(id: string, text?: string) { return <a key={id} href={entityRoute(id)}>{text ?? label(id)}</a>; }
function download(name: string, content: string, type = 'application/json') { const u = URL.createObjectURL(new Blob([content], { type })); const a = document.createElement('a'); a.href=u; a.download=name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
function Badge({ value }: { value: string }) { return <span className={`badge b-${value}`}>{value.replaceAll('_',' ')}</span>; }
function Empty({ children }: { children: React.ReactNode }) { return <div className="empty">{children}</div>; }
function BitDiagram({ value, width = 32, knownBits = [], onBit }: { value: string | null; width?: number; knownBits?: number[]; onBit?: (bit: number) => void }) {
  return <div className="bitdiagram" style={{'--width':width} as React.CSSProperties}>{Array.from({length:width},(_,i)=>width-i-1).map(b=><button type="button" key={b} title={`Bit ${b}: ${value === null ? 'unknown' : Number((BigInt(value)>>BigInt(b))&1n)}`} className={`${knownBits.includes(b)?'mapped':''} ${value!==null && ((BigInt(value)>>BigInt(b))&1n)?'set':''}`} onClick={()=>onBit?.(b)}><small>{b}</small><span>{value===null?'?':Number((BigInt(value)>>BigInt(b))&1n)}</span></button>)}</div>;
}
function EvidenceList({ ids }: { ids: string[] }) {
  const evidence=byKind(db,'evidence').filter(e=>ids.includes(e.id));
  const sources=[...new Set(evidence.map(e=>e.sourceId))];
  return <div className="evidence-list">{sources.map(id=>{const source=byKind(db,'source').find(s=>s.id===id)!;return <div className="attribution-card" key={id}><div className="attribution-title"><BookOpen size={15}/><strong>{source.title}</strong></div><p className="attribution-byline">{source.author} · retrieved {source.retrievedAt}</p>{evidence.filter(e=>e.sourceId===id).map(e=><div className="source-locator" key={e.id}><a href={e.url} target="_blank" rel="noreferrer">{e.locator} <ExternalLink size={12}/></a>{e.originalLabel&&<p>Original label: <Badge value={e.originalLabel}/></p>}<p>{e.note}</p><small>Report lineage: {e.originId} · {link(e.id,'Evidence details')}</small></div>)}<details><summary>Revision & reuse</summary><code className="fingerprint">{source.revision}</code><p>{source.license}</p></details></div>;})}{!sources.length&&<p className="muted">No supporting source linked.</p>}</div>;
}
function Verification({ids,fields=[]}:{ids:string[];fields?:string[]}){
  const p=evidenceProfile(db,ids,fields);
  return <div className="verification"><div className="verification-heading"><strong>Functional verification</strong><span className="verification-score">{p.score}/100</span></div><p>{p.label}</p><div className="verification-counts"><span>{p.sourceCount} cited sources</span><span>{p.lineageCount} report lineages</span><span>{p.comparableTesters} comparable testers</span></div>{p.readbackReports>0&&<p>{p.readbackReports} readback-only reports, counted separately</p>}{p.failures&&<p className="tone-attention">Failures are retained with their original test scope.</p>}<details><summary>How this signal is calculated</summary><p>{p.method}</p><p>Mapping confidence and recommendation policy remain separate.</p><div className="inline">{p.experimentIds.map(id=>link(id,'Related experiment'))}</div></details></div>;
}
type MapHover={title:string;value:string|null;claims:OfKind<'claim'>[];x:number;y:number;note?:string};
function hoverAt(element:HTMLElement,title:string,value:string|null,claims:OfKind<'claim'>[],note?:string):MapHover {
  const r=element.getBoundingClientRect();return {title,value,claims,note,x:Math.max(12,Math.min(r.left+15,innerWidth-330)),y:Math.max(12,Math.min(r.bottom+8,innerHeight-280))};
}
function MapHoverCard({hover}:{hover:MapHover|null}){
  if(!hover)return null;
  const sources=claimSources(db,hover.claims),fields=[...new Set(hover.claims.map(c=>c.fieldId))];
  return <div role="tooltip" id="map-hover-detail" className="map-hover-card" style={{left:hover.x,top:hover.y}}><strong>{hover.title}</strong><p className="hover-value">Observed <code>{hover.value??'Unknown'}</code></p>{hover.note&&<p>{hover.note}</p>}{fields.map(id=><div key={id} className={`hover-field ${fieldTone(id,db)}`}><span className="field-swatch"/>{label(id)}</div>)}{!fields.length&&<p>No sourced field assignment. This does not imply a zero or unused bit.</p>}<div className="hover-attribution">{sources.slice(0,2).map(({source})=><p key={source.id}><BookOpen size={12}/>{source.author}</p>)}{sources.length>2&&<small>+{sources.length-2} source records</small>}{hover.claims.some(c=>c.confidence==='contested')&&<strong className="tone-incompatible">Disputed mapping: competing findings remain.</strong>}</div>{hover.claims.some(c=>c.conflictsWith.length>0&&c.confidence!=='contested')&&<p className="tone-attention">Unresolved slot assignment: alternative locations are retained.</p>}<small>Click to pin the selection and inspect source locators.</small></div>;
}
function ClaimView({ claim, s }: { claim: OfKind<'claim'>; s?: Snapshot }) {
  const l=claim.location;
  return <div className="claim"><div className="inline"><Badge value={claim.confidence}/><span className="mono">{claim.polarity}</span></div>
    <p>{l?.space==='chain'?<a href={`#/${claim.architecture}/chains?chain=${l.chain}&block=${Math.floor(l.bits.lo/16)}`}>Chain {l.chain} · bits {l.bits.lo}–{l.bits.hi} <ArrowRight size={12}/></a>:l?.space==='physical'?<a href={`#/${claim.architecture}/physical?macro=${l.macro}&row=${l.row}`}>{l.macro} row {l.row} · bits {l.bits.lo}–{l.bits.hi}</a>:l?.space==='register'?<>{link(l.registerId)} · MMIO bits {l.bits.lo}–{l.bits.hi}</>:l?.space==='runtime'?`Runtime: ${l.key}`:'Location unknown'}</p>
    {l?.space==='physical'&&l.continuation?.map(part=><p key={part.row}><a href={`#/${claim.architecture}/physical?macro=${l.macro}&row=${part.row}`}>Continues at {l.macro} row {part.row} · bits {part.bits.lo}–{part.bits.hi}</a> → field bits {part.fieldBits.lo}–{part.fieldBits.hi}</p>)}
    {l?.space==='physical'&&l.fieldBits&&<small className="block muted">First row supplies field bits {l.fieldBits.lo}–{l.fieldBits.hi}; all slices are required for an observation.</small>}
    {s && <p>Observed: <code>{extractField(s,db,claim)??'unknown'}</code></p>}
    <p>{claim.note}</p><p className="muted">Scope: {claim.scope.skuIds.join(', ')||'architecture mapping only'} · {claim.scope.conditions}</p>
    {!!claim.conflictsWith.length && <div className="notice warning">Conflicting location claims: {claim.conflictsWith.map(id=>link(id))}</div>}
    <details className="claim-attribution"><summary>Attribution · {claimSources(db,[claim]).map(s=>s.source.author.split(';')[0]).join(' / ')}</summary><EvidenceList ids={claim.evidenceIds}/></details><div className="inline">{link(claim.id,'Full mapping claim')}</div>
  </div>;
}
function RecordPattern({pattern:p,s}:{pattern:OfKind<'record_pattern'>;s?:Snapshot}){
  const matches=s?matchRecordPatterns(s,db).filter(m=>m.pattern.id===p.id):[];
  return <div className="claim"><div className="inline"><h3>{link(p.id,p.title)}</h3><Badge value={p.confidence}/></div><p>{p.description}</p><p>{s?matches.length?`Exact words observed at ${matches.map(m=>`rows ${m.rows.join(', ')}`).join('; ')}. Execution is not established.`:'No exact match in the captured, in-scope words. Missing words do not prove absence.':'Import a card dump to check for an exact word match.'}</p><div className="table-scroll"><table><thead><tr><th>Example row</th><th>Raw word</th><th>Reported role</th></tr></thead><tbody>{p.words.map((w,i)=><tr key={i}><td>{p.exampleRows[i]}</td><td><code>{w}</code></td><td>{p.roles[i]}</td></tr>)}</tbody></table></div><p>Reported target: {p.registerId?link(p.registerId):'unknown'} · value <code>{p.resultValue??'unknown'}</code></p><p className="muted">Scope: {p.scope.skuIds.join(', ')||'architecture research'} · {p.scope.conditions}</p>{p.limitations.map(text=><p className="muted" key={text}>{text}</p>)}<details><summary>Attribution and original verification label</summary><EvidenceList ids={p.evidenceIds}/></details></div>;
}
function App() {
  const [hash,setHash]=useState(location.hash||'#/'), [query,setQuery]=useState(''), [snapshots,setSnapshots]=useState<Snapshot[]>([]), [active,setActive]=useState(0),[theme,setTheme]=useState<'dark'|'light'>('dark'),[decimal,setDecimal]=useState(false),[build,setBuild]=useState('uncommitted');
  useEffect(()=>{ const fn=()=>{setHash(location.hash||'#/');setQuery('');};addEventListener('hashchange',fn);return()=>removeEventListener('hashchange',fn); },[]);
  useEffect(()=>{ document.documentElement.dataset.theme=theme; },[theme]);
  useEffect(()=>{ fetch(`${base}data/build.json`).then(r=>r.json()).then(r=>setBuild(r.commit)).catch(()=>{}); },[]);
  const [path,qs='']=hash.slice(1).split('?'), parts=path.split('/').filter(Boolean), params=new URLSearchParams(qs);
  const entity=parts[0]==='entity'?db.entities.find(e=>e.id===decodeURIComponent(parts[1]??'')):undefined;
  const architecture=entity?.architecture??(byKind(db,'architecture').some(a=>a.id===parts[0])?parts[0]:'ga100');
  const arch=byKind(db,'architecture').find(a=>a.id===architecture)!;
  const section=parts[0]==='entity'?'entity':parts[1]??(parts[0]||'overview');
  const s=snapshots[active]?.architecture===architecture?snapshots[active]:undefined;
  const title=section==='entity'?label(entity?.id??'Unknown entity'):nav.find(n=>n[0]===section)?.[1]??'Page not found';
  const matching=db.search.filter(e=>e.text.includes(query.toLowerCase())).map(e=>db.entities.find(x=>x.id===e.id)!).filter(e=>e.architecture===architecture);
  const loadExamples=()=>{const examples=byKind(db,'card').filter(c=>c.architecture===architecture).flatMap(c=>c.snapshotIds.map(id=>fromPublic(byKind(db,'snapshot').find(s=>s.id===id)!,c,db)));setSnapshots(examples);setActive(0);};
  const num=(n:number)=>decimal?String(n):`0x${n.toString(16).toUpperCase()}`;
  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="#/" aria-label="FuseDB home"><span className="brand-icon brand-mark"><img src={`${base}brand/mark.svg`} alt="" width="40" height="40"/></span><span>FuseDB<small>OPEN HARDWARE RESEARCH</small></span></a>
      <label className="arch-label">Architecture<select value={architecture} onChange={e=>location.hash=routeFor(section==='entity'?'overview':section,e.target.value)}>{byKind(db,'architecture').map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <nav aria-label="Primary navigation">{nav.map(([id,text,Icon],i)=><React.Fragment key={id}>{[1,5,9].includes(i)&&<div className="nav-separator"/>}<a href={routeFor(id,architecture)} className={section===id?'active':''}><Icon size={17}/><span>{text}</span>{section===id&&<ChevronRight size={14}/>}</a></React.Fragment>)}<a href={repositoryURL} target="_blank" rel="noopener noreferrer"><Github size={17}/><span>GitHub repository</span><ExternalLink size={12}/></a></nav>
      <div className="sidebar-footer"><span className="online-dot"/> Static · browser-local analysis<p>Dataset {db.version} · schema {db.schemaVersion}</p><code title={build}>commit {build.slice(0,12)}</code></div>
    </aside>
    <div className="workspace"><header className="topbar"><div className="breadcrumb"><span>{arch.name}</span><ChevronRight size={13}/><span>{title}</span></div><div className="top-actions"><button onClick={()=>setDecimal(!decimal)} aria-label="Toggle hexadecimal and decimal coordinates">{decimal?'DEC':'HEX'}</button><button onClick={()=>setTheme(theme==='dark'?'light':'dark')} aria-label="Toggle theme">{theme==='dark'?<Sun size={17}/>:<Moon size={17}/>}</button><a href={routeFor('data')} className="contribute">Contribute <GitPullRequest size={14}/></a></div></header>
      <main id="main-content"><div className="page-head"><div><p className="eyebrow">{arch.name} / COMMUNITY REFERENCE</p><h1>{title}</h1><p className="subtitle">{section==='overview'?'Follow the bits. Inspect the evidence. Keep the unknowns.':section==='improve'?'A card-specific analysis, grounded in observed values and source-backed constraints.':section==='compare'?'Import private captures, inspect differences, and export only when you choose.':'Explore sourced mappings, observations, and unresolved research.'}</p></div><span className="release">DATA RELEASE <strong>{db.version}</strong></span></div>
      <div className="search-row"><label className="search"><Search size={17}/><input aria-label="Search database" placeholder="Search ECC, a register, address, alias, or evidence…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button onClick={()=>setQuery('')} aria-label="Clear search"><X size={14}/></button>}</label><div className="snapshot-context"><span className={s?'online-dot':'unknown-dot'}/>{s?<select aria-label="Active snapshot" value={active} onChange={e=>setActive(+e.target.value)}>{snapshots.map((x,i)=><option key={i} value={i}>{x.id}</option>)}</select>:<a href={routeFor('improve',architecture)}>Import your card <Upload size={14}/></a>}</div>{s&&section!=='improve'&&<a className="button improvement-cta" href={routeFor('improve',architecture)}>View improvements <ArrowRight size={14}/></a>}</div>
      {query && !['registers','features','research'].includes(section)?<section className="panel"><div className="panel-head"><h2>Search results</h2><span>{matching.length} records</span></div><div className="result-list">{matching.slice(0,100).map(e=><a href={entityRoute(e.id)} key={e.id}><Badge value={e.kind}/><span>{label(e.id)}<small>{e.id}</small></span><ArrowRight size={15}/></a>)}</div>{!matching.length&&<Empty>No matching records. Try an alias or a hexadecimal address.</Empty>}</section>:
      section==='overview'?<Overview arch={arch} loadExamples={loadExamples}/>:
      section==='chains'?<Chains arch={arch} s={s} params={params} num={num}/>:
      section==='physical'?<Physical arch={arch} s={s} params={params} num={num}/>:
      section==='registers'?<Registers architecture={architecture} query={query} s={s}/>:
      section==='features'?<Features architecture={architecture} query={query} s={s}/>:
      section==='compare'?<Compare snapshots={snapshots} active={active} setSnapshots={setSnapshots} setActive={setActive} loadExamples={loadExamples}/>:
      section==='improve'?<Planner key={`${active}:${s?.id??'empty'}`} s={s} architecture={architecture} loadExamples={loadExamples} onImport={snapshot=>{setSnapshots(old=>[...old,snapshot]);setActive(snapshots.length);location.hash=routeFor('improve',snapshot.architecture);}}/>:
      section==='cards'?<Cards loadExamples={loadExamples}/>:
      section==='research'?<Research query={query}/>:
      section==='sources'?<Sources/>:
      section==='data'?<DataPage build={build}/>:
      section==='entity'&&entity?<EntityDetail entity={entity} s={s}/>:<Empty>This route or stable identifier is not in this data release.</Empty>}
      </main><footer className="workspace-footer"><span>Open data. Traceable claims. No hardware access.</span><div className="inline"><a href={`${base}SUPPORT.md`} target="_blank" rel="noreferrer">Help</a><a href={`${base}THIRD_PARTY_NOTICES.md`} target="_blank" rel="noreferrer">Licenses</a><a href={routeFor('sources')}>Source attribution <ArrowRight size={12}/></a></div></footer>
    </div>
  </div>;
}
function Overview({arch,loadExamples}:{arch:OfKind<'architecture'>;loadExamples:()=>void}) {
  const counts=(k:Entity['kind'])=>byKind(db,k).filter(e=>e.architecture===arch.id).length;
  return <><div className="overview-banner"><div><span className="inline accent"><ShieldCheck size={17}/> Evidence before inference</span><h2>A working map of<br/>what we know.</h2><p>Logical chains, physical fuses, and register definitions with independent confidence, test evidence, and recommendation labels.</p><div className="inline"><a className="button primary" href={routeFor('chains',arch.id)}>Explore logical chains <ArrowRight size={16}/></a><a className="button" href={routeFor('compare',arch.id)}>Compare local dumps</a></div></div><div className="coverage-graphic" aria-label="Sourced coverage summary"><span className="mono">{arch.name} / DOCUMENTED SLICES</span>{arch.chains.map(c=><div key={c.chain}><p>CHAIN {c.chain}<span>{c.documentedBlocks.length} blocks with mappings</span></p><div className="coverage-blocks">{c.documentedBlocks.map(b=><a key={b} href={`#/${arch.id}/chains?chain=${c.chain}&block=${b}`} title={`Chain ${c.chain} block ${b}`}>{b}</a>)}</div></div>)}<small>Total chain dimensions remain unknown.</small></div></div>
    <div className="stats">{[['Mapping claims',counts('claim')],['Registers',counts('register')],['Source records',counts('source')],['Documented main array',`${arch.macros.find(m=>m.id==='main')?.rows} × 32`]].map(([t,n])=><div key={t}><span>{t}</span><strong>{n}</strong></div>)}</div>
    <div className="two-col"><section className="panel"><div className="panel-head"><h2>Start with a question</h2><span>REFERENCE</span></div>{[['ga100.ecc_en','Is ECC physically mapped?','Inspect contested row claims and official readout definitions.'],['ga100.group.memory','Which bits form the memory masks?','Follow related fields across shared blocks.'],['ga100.pcie_gen3_disable','Which bit controls PCIe Gen3?','Compare the original coupled-bit report with later findings.']].map(([id,title,description])=><a className="question-row" key={id} href={entityRoute(id)}><div><h3>{title}</h3><p>{description}</p></div><ArrowRight size={18}/></a>)}</section>
    <section className="panel"><div className="panel-head"><h2>Research boundaries</h2><FlaskConical size={17}/></div><div className="panel-body"><p>Row 487 has conflicting published descriptions. The stock IFF window is an observation, not a universal layout.</p><p>Register definitions do not establish physical fuse locations. Reported success does not establish a healthy or compatible card.</p><button onClick={loadExamples}>Load synthetic example snapshots <ArrowRight size={15}/></button><small className="muted block">Fictional software fixtures. No private card captures are included.</small></div></section></div>
    <section className="panel"><div className="panel-head"><h2>Independent dimensions</h2><span>READ THE LABELS SEPARATELY</span></div><div className="dimensions"><div><Badge value="inferred"/><h3>Mapping confidence</h3><p>How well a location or relationship is established.</p></div><div><Badge value="reported_working"/><h3>Functional evidence</h3><p>What a scoped test measured, with origins and testers.</p></div><div><Badge value="optional"/><h3>Recommendation policy</h3><p>Whether a change is appropriate for a goal and a card.</p></div></div></section></>;
}
function Chains({arch,s,params,num}:{arch:OfKind<'architecture'>;s?:Snapshot;params:URLSearchParams;num:(n:number)=>string}) {
  const [zoom,setZoom]=useState(30),[filter,setFilter]=useState(''),[from,setFrom]=useState(0),[to,setTo]=useState(1023);
  const [colorBy,setColorBy]=useState<'field'|'value'|'confidence'>('field'),[hover,setHover]=useState<MapHover|null>(null),[highlight,setHighlight]=useState<string|null>(null);
  const chain=Number(params.get('chain')??arch.chains[0]?.chain),block=Number(params.get('block')??arch.chains.find(c=>c.chain===chain)?.documentedBlocks[0]),bit=params.has('bit')?Number(params.get('bit')):null;
  const claims=byKind(db,'claim').filter(c=>c.architecture===arch.id&&c.location?.space==='chain'&&c.location.chain===chain);
  const mapped=(b:number,k?:number)=>chainClaims(db,arch.id,chain,b,k);
  const selected=mapped(block,bit??undefined),decoded=s?decode(s,arch):null,observed=decoded?.blocks[`${chain}:${block}`];
  const fields=[...new Set(claims.map(c=>c.fieldId))];
  const groups=byKind(db,'group').filter(g=>g.architecture===arch.id);
  const blocks=(arch.chains.find(c=>c.chain===chain)?.documentedBlocks??[]).filter(b=>b>=from&&b<=to&&(!filter||mapped(b).some(c=>(label(c.fieldId)+' '+c.id+' '+groups.filter(g=>g.claimIds.includes(c.id)).map(g=>g.tags.join(' ')).join(' ')).toLowerCase().includes(filter.toLowerCase()))));
  const goto=(b:number,k?:number)=>{setHover(null);setHighlight(null);location.hash=`#/${arch.id}/chains?chain=${chain}&block=${b}${k===undefined?'':`&bit=${k}`}`;};
  const clear=()=>{setHover(null);setHighlight(null);};
  return <div className="explorer-layout"><section className="panel chain-map"><div className="panel-head"><div className="inline"><h2>Chain matrix</h2><Badge value={decoded?.complete?'observed':'partial'}/></div><span>16 BITS / BLOCK</span></div>
    <div className="toolbar"><label>Chain<select value={chain} onChange={e=>{clear();location.hash=`#/${arch.id}/chains?chain=${e.target.value}`;}}>{arch.chains.map(c=><option value={c.chain} key={c.chain}>Chain {c.chain}</option>)}</select></label><label>From<input type="number" min="0" max="1023" value={from} onChange={e=>setFrom(+e.target.value)}/></label><label>To<input type="number" min="0" max="1023" value={to} onChange={e=>setTo(+e.target.value)}/></label><label>Zoom<input aria-label="Chain zoom" type="range" min="24" max="48" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label><label>Color by<select aria-label="Chain color mode" value={colorBy} onChange={e=>setColorBy(e.target.value as typeof colorBy)}><option value="field">Field family</option><option value="value">Observed bit value</option><option value="confidence">Mapping confidence</option></select></label></div>
    <div className="panel-body compact"><input aria-label="Filter chain by field or group" placeholder="Find a field, alias or group" value={filter} onChange={e=>setFilter(e.target.value)}/><p className="map-help">Hover or focus a bit to highlight its field across blocks. Click to pin details.</p><div className="legend">{colorBy==='field'?<><span className="key mapped"/>Field colors below</>:colorBy==='value'?<><span className="key value-one"/>Observed 1<span className="key value-zero"/>Observed 0<span className="key"/>Not observed</>:<><span className="key confidence-documented"/>Documented<span className="key confidence-reported"/>Reported / inferred<span className="key contested"/>Disputed</>}<span className="key contested"/>Hatching = disputed<span>? = unknown value</span></div></div>
    <div className="field-map-legend" aria-label="Field color legend" onMouseLeave={()=>setHighlight(null)}>{fields.map(id=><button key={id} className={`field-tag ${fieldTone(id,db)} ${highlight===id?'field-highlight':''}`} onMouseEnter={()=>setHighlight(id)} onFocus={()=>setHighlight(id)} onBlur={()=>setHighlight(null)} onClick={()=>setFilter(label(id))}><span className="field-swatch"/>{label(id).replace(/_DISABLE$/,'')}</button>)}<button onClick={()=>setFilter('')}>Show all fields</button></div>
    <div className="matrix-scroll" onMouseLeave={clear} onKeyDown={e=>{if(e.key==='Escape')clear();}}><table className="matrix" style={{'--cell':`${zoom}px`} as React.CSSProperties}><thead><tr><th>BLOCK</th>{Array.from({length:16},(_,i)=><th key={i}>{15-i}</th>)}<th>FIELDS</th></tr></thead><tbody>{blocks.map(b=><tr key={b} className={b===block?'selected-row':''}><th><button onClick={()=>goto(b)}>{num(b)}</button></th>{Array.from({length:16},(_,i)=>15-i).map(k=>{
      const cs=mapped(b,k),v=decoded?.blocks[`${chain}:${b}`]?.lastObserved??null,value=v===null?null:String(Number((BigInt(v)>>BigInt(k))&1n)),field=cs[0]?.fieldId,title=`Chain ${chain} block ${b} bit ${k}`;
      const preview=(el:HTMLElement)=>{setHighlight(field??null);setHover(hoverAt(el,title,value,cs,v===null?'No captured value. Mapped positions do not imply a factory zero.':decoded?.complete?'Observed FF replay; functional behavior is separate.':'Observed record only; effective state is unresolved.'));};
      const shade=colorBy==='field'?(field?fieldTone(field,db):''):colorBy==='value'?(value===null?'value-unknown':value==='1'?'value-one':'value-zero'):`confidence-${cs[0]?.confidence??'unknown'}`;
      return <td key={k}><button aria-label={`${title}: ${cs.map(c=>label(c.fieldId)).join(', ')||'unknown mapping'}`} aria-describedby={hover?.title===title?'map-hover-detail':undefined} className={`bit-cell ${cs.length?'mapped':''} ${shade} ${cs.some(c=>c.confidence==='contested')?'contested':''} ${highlight&&cs.some(c=>c.fieldId===highlight)?'field-highlight':highlight?'map-muted':''} ${b===block&&k===bit?'selected':''}`} onMouseEnter={e=>preview(e.currentTarget)} onFocus={e=>preview(e.currentTarget)} onBlur={clear} onClick={()=>goto(b,k)}>{value??'?'}</button></td>;
    })}<td className="field-label">{[...new Set(mapped(b).map(c=>c.fieldId))].map(id=><a key={id} href={entityRoute(id)} className={`map-field-label ${fieldTone(id,db)} ${highlight===id?'field-highlight':''}`} onMouseEnter={()=>setHighlight(id)} onFocus={()=>setHighlight(id)}><span className="field-swatch"/>{label(id).replace(/_DISABLE$/,'')}</a>)}</td></tr>)}</tbody></table></div>
    {!blocks.length&&<Empty>No documented blocks match this range or filter.</Empty>}<div className="panel-body map-footnote">Only sourced block positions are shown. Total chain dimensions and missing values remain unknown. A factory capture can contain nonzero options and defect masks.</div>
    </section><aside className="inspector"><div className="panel-head"><h2>Block inspector</h2><Layers size={17}/></div><div className="panel-body"><p className="eyebrow">CHAIN {chain} / BLOCK {num(block)}{bit!==null?` / BIT ${bit}`:''}</p><h2 className="mono">{observed?.lastObserved??'UNKNOWN'}</h2><p>Effective value: <code>{observed?.effective??'unknown'}</code></p><BitDiagram width={16} value={observed?.lastObserved??null} knownBits={Array.from({length:16},(_,k)=>k).filter(k=>mapped(block,k).length>0)} onBit={k=>goto(block,k)}/><p className="mono small">{observed?BigInt(observed.lastObserved).toString(2).padStart(16,'0'):'????????????????'}</p><details><summary>Observed record history ({observed?.history.length??0})</summary>{observed?.history.map(r=><p key={r.row}><a href={`#/${arch.id}/physical?row=${r.row}`}>Row {num(r.row)}</a> <code>{r.data}</code> <Badge value={r.superseded?'superseded':'last_observed'}/></p>)??<p>No record observed. No factory value is inferred.</p>}</details><h3>Mapped fields</h3>{selected.map(c=><div key={c.id}><h4 className={`map-field-label ${fieldTone(c.fieldId,db)}`}><span className="field-swatch"/>{link(c.fieldId)}</h4><ClaimView claim={c} s={s}/></div>)}{!selected.length&&<p className="muted">No sourced mapping for this selection.</p>}{selected.length>0&&<Verification ids={[...new Set(selected.flatMap(c=>c.evidenceIds))]} fields={[...new Set(selected.map(c=>c.fieldId))]}/>}</div></aside><MapHoverCard hover={hover}/></div>;
}
function FuseColorBands({claims}:{claims:OfKind<'claim'>[]}) {
  const {tones}=physicalAppearance(db,claims);
  return <>{tones.map(tone=><i key={tone} className={tone}/>)}</>;
}
function Physical({arch,s,params,num}:{arch:OfKind<'architecture'>;s?:Snapshot;params:URLSearchParams;num:(n:number)=>string}) {
  const [hover,setHover]=useState<MapHover|null>(null);
  const [colorBy,setColorBy]=useState<'field'|'region'|'observation'>('field');
  const [highlight,setHighlight]=useState<string|null>(null);
  const macro=arch.macros.find(m=>m.id===(params.get('macro')??'main'))??arch.macros[0];
  const row=Math.max(0,Math.min(macro.rows-1,Number(params.get('row')??0)||0)),bit=params.has('bit')?Number(params.get('bit')):null;
  const rowMap=useMemo(()=>Array.from({length:macro.rows},(_,r)=>{
    const claims=physicalClaims(db,arch.id,macro.id,r);
    return {claims,bits:claims.length?Array.from({length:32},(_,k)=>physicalClaims(db,arch.id,macro.id,r,k)):[]};
  }),[arch.id,macro.id,macro.rows]);
  const fields=[...new Set(rowMap.flatMap(r=>r.claims.map(c=>c.fieldId)))].sort((a,b)=>label(a).localeCompare(label(b)));
  const regions=byKind(db,'region').filter(r=>r.architecture===arch.id&&r.macro===macro.id),claims=rowMap[row].claims;
  const decoded=s?decode(s,arch):null,record=decoded?.records.find(r=>r.row===row),value=s?.rows[macro.id]?.[row]??null,l=s?layout(s,arch):null;
  const classify=(r:number)=>macro.id!=='main'?'RIR':l?.resolved&&r>=l.iffStart!&&r<=l.iffEnd!?'IFF':regions.find(g=>r>=g.start&&r<=g.end)?.classification??'unknown';
  const clear=()=>{setHover(null);setHighlight(null);};
  const select=(r:number,k?:number)=>{clear();location.hash=`#/${arch.id}/physical?macro=${macro.id}&row=${r}${k===undefined?'':`&bit=${k}`}`;};
  const fieldHighlight=(cs:OfKind<'claim'>[])=>highlight?(cs.some(c=>c.fieldId===highlight)?'field-highlight':'map-muted'):'';
  return <div className="explorer-layout"><section className="panel">
    <div className="panel-head"><h2>Physical array</h2><span>{macro.rows} ROWS × {macro.width} BITS</span></div>
    <div className="toolbar">
      <label>Address space<select value={macro.id} onChange={e=>{clear();location.hash=`#/${arch.id}/physical?macro=${e.target.value}&row=0`;}}>{arch.macros.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label>Go to row<input aria-label="Physical row" type="number" min="0" max={macro.rows-1} value={row} onChange={e=>select(+e.target.value)}/></label>
      <label>Color by<select aria-label="Physical color mode" value={colorBy} onChange={e=>{clear();setColorBy(e.target.value as typeof colorBy);}}><option value="field">Mapped fields</option><option value="region">Record region</option><option value="observation">Capture state</option></select></label>
    </div>
    <div className="panel-body compact">
      <div className="legend">
        {colorBy==='field'?<><span className="key mapped"/>Field-family colors below · strips show bits 31 → 0</>:colorBy==='observation'?<><span className="key captured-zero"/>Observed zero<span className="key captured-nonzero"/>Observed nonzero<span className="key"/>Not captured</>:null}
        {colorBy!=='observation'&&['regular','FF','IFF','disputed','unknown','RIR'].map(c=><span key={c} className="inline"><span className={`key region-${c}`}/>{c}</span>)}
      </div>
      <div className="legend"><span className="key mapping-ambiguous"/>Amber hatching = unresolved alternatives<span className="key contested"/>Red hatching = disputed<span>? = not captured</span></div>
      <p className="map-help">{colorBy==='field'?'Mapped rows use the same field-family colors as the chains; other rows retain their region color. Hover or focus a field below to highlight its rows; click to inspect the first mapped row. ':' '}Hover a row for context and attribution. Click to inspect its individual bits. Color indicates a mapping, not a programmed value or a working feature.</p>
      <p className="muted">{l?.note??'Published region annotations only; no card-specific boundary observed.'}</p>
    </div>
    {colorBy==='field'&&fields.length>0&&<div className="field-map-legend" aria-label="Physical field color legend" onMouseLeave={()=>setHighlight(null)}>
      {fields.map(id=><button key={id} className={`field-tag ${fieldTone(id,db)} ${highlight===id?'field-highlight':''}`} onMouseEnter={()=>setHighlight(id)} onFocus={()=>setHighlight(id)} onBlur={()=>setHighlight(null)} onClick={()=>select(rowMap.findIndex(r=>r.claims.some(c=>c.fieldId===id)))}><span className="field-swatch"/>{label(id)}</button>)}
    </div>}
    <div className="physical-grid" onMouseLeave={clear} onKeyDown={e=>{if(e.key==='Escape')clear();}}>
      {rowMap.map(({claims:cs,bits},r)=>{
        const v=s?.rows[macro.id]?.[r]??null,type=classify(r),appearance=physicalAppearance(db,cs);
        const shade=colorBy==='observation'?(v===null?'capture-unknown':v==='0x00000000'?'captured-zero':'captured-nonzero'):colorBy==='field'&&cs.length?`physical-fields ${appearance.tones.length===1?appearance.tones[0]:'physical-mixed'}`:`region-${type}`;
        const preview=(el:HTMLElement)=>{setHover(hoverAt(el,`${macro.name} · row ${r}`,v,cs,`${type} region. ${v===null?'Not captured; no zero is assumed.':v==='0x00000000'?'Observed zero word. This is not a universal factory default.':'Observed nonzero word.'}`));};
        return <button key={r} className={`physical-row ${shade} ${appearance.status} ${r===row?'selected':''} ${fieldHighlight(cs)}`} onClick={()=>select(r)} onMouseEnter={e=>preview(e.currentTarget)} onFocus={e=>preview(e.currentTarget)} onBlur={clear} aria-describedby={hover?.title===`${macro.name} · row ${r}`?'map-hover-detail':undefined} aria-label={`${macro.id} row ${r}, ${type}, ${v??'unknown'}${cs.length?`, ${[...new Set(cs.map(c=>label(c.fieldId)))].join(', ')}`:''}${appearance.status==='mapping-ambiguous'?', unresolved alternatives':appearance.status==='contested'?', disputed mapping':''}`}>
          <span>{num(r)}</span><small>{v===null?'?':v==='0x00000000'?'0':'●'}</small>
          {colorBy==='field'&&cs.length>0&&<span className="physical-color-strip" aria-hidden="true">{Array.from({length:32},(_,n)=>31-n).map(k=><span key={k} className={`physical-color-bit ${physicalAppearance(db,bits[k]).status}`}><FuseColorBands claims={bits[k]}/></span>)}</span>}
        </button>;
      })}
    </div>
    <div className="panel-body region-attribution">{regions.map(r=><details key={r.id}><summary><Badge value={r.classification}/> Rows {r.start}–{r.end} · source context</summary><p>{r.note}</p><EvidenceList ids={r.evidenceIds}/></details>)}</div>
    {macro.id==='main'&&<details className="panel-body"><summary>IFF research · source examples & card matches</summary><p>These examples recognize exact words only. Source rows are examples, not recommended placement. Boot IFF macros and runtime software-injected FF overlays are distinct mechanisms.</p>{byKind(db,'record_pattern').filter(p=>p.architecture===arch.id).map(p=><RecordPattern key={p.id} pattern={p} s={s}/>)}<p>{link('ga100.iff_boot_research','Unresolved IFF decoder, timing and software-overlay research')}</p></details>}
    {macro.id==='main'&&<details className="panel-body"><summary>IFF and unsupported observed records</summary>{decoded?.records.filter(r=>r.type==='IFF'||r.type==='ambiguous').map(r=><p className="mono" key={r.row}>row {r.row}: {r.raw} <Badge value={r.type}/></p>)}<p className="muted">IFF instructions are separate from ordinary FF replay.</p></details>}
    </section><aside className="inspector"><div className="panel-head"><h2>Row inspector</h2><Grid2X2 size={17}/></div><div className="panel-body">
      <p className="eyebrow">{macro.id.toUpperCase()} / ROW {num(row)}{bit!==null?` / BIT ${bit}`:''}</p><h2 className="mono">{value??'UNKNOWN'}</h2><Badge value={classify(row)}/>
      <p className="map-help">Bit colors identify field families. Amber hatching marks alternative assignments; red marks disputed findings. An uncolored bit has no sourced assignment.</p>
      <div className="physical-bit-grid" onMouseLeave={clear} onKeyDown={e=>{if(e.key==='Escape')clear();}}>{Array.from({length:32},(_,i)=>31-i).map(k=>{
        const cs=rowMap[row].bits[k]??[],appearance=physicalAppearance(db,cs),v=value===null?null:String(Number((BigInt(value)>>BigInt(k))&1n));
        const preview=(el:HTMLElement)=>{const ids=[...new Set(cs.map(c=>c.fieldId))];setHighlight(ids.length===1?ids[0]:null);setHover(hoverAt(el,`${macro.id} row ${row}, bit ${k}`,v,cs));};
        return <button key={k} aria-label={`${macro.id} row ${row} bit ${k}: ${[...new Set(cs.map(c=>label(c.fieldId)))].join(', ')||'unknown mapping'}${appearance.status==='mapping-ambiguous'?', unresolved alternatives':appearance.status==='contested'?', disputed mapping':''}`} aria-describedby={hover?.title===`${macro.id} row ${row}, bit ${k}`?'map-hover-detail':undefined} className={`bit-cell ${appearance.tones.length===1?appearance.tones[0]:''} ${appearance.status} ${fieldHighlight(cs)} ${bit===k?'selected':''}`} onMouseEnter={e=>preview(e.currentTarget)} onFocus={e=>preview(e.currentTarget)} onBlur={clear} onClick={()=>select(row,k)}>
          {appearance.tones.length>1&&<span className="bit-family-bands" aria-hidden="true"><FuseColorBands claims={cs}/></span>}<small>{k}</small>{v??'?'}
        </button>;
      })}</div>
      <p className="small mono">{value?BigInt(value).toString(2).padStart(32,'0'):'????????????????????????????????'}</p>
      {record?.type==='FF'&&<div className="notice"><p>FF record: chain and block coordinates are encoded in this row.</p><a href={`#/${arch.id}/chains?chain=${record.chain}&block=${record.block}`}>Inspect chain {record.chain} / block {record.block} <ArrowRight size={12}/></a><p>Data <code>{record.data}</code> · {record.superseded?'superseded':'last observed record'}</p></div>}
      {(bit===null?claims:rowMap[row].bits[bit]??[]).map(c=><div key={c.id}><h3 className={`map-field-label ${fieldTone(c.fieldId,db)}`}><span className="field-swatch"/>{link(c.fieldId)}</h3><ClaimView claim={c} s={s}/></div>)}
      {!claims.length&&<p className="muted">No sourced direct field assignment for this row. Unknown positions do not imply unused fuses.</p>}<p className="map-footnote">A physical unblown cell is 0. A shipped factory configuration contains programmed bits. Unobserved values remain unknown.</p>
    </div></aside><MapHoverCard hover={hover}/></div>;
}

function Registers({architecture,query,s}:{architecture:string;query:string;s?:Snapshot}) {
  const regs=byKind(db,'register').filter(r=>r.architecture===architecture&&JSON.stringify(r).toLowerCase().includes(query.toLowerCase()));
  return <section className="panel"><div className="panel-head"><h2>Register reference</h2><span>{regs.length} MATCHING REGISTERS</span></div><p className="panel-body map-help">Field swatches match the explorers. Observed zero, observed nonzero, and unavailable values remain distinct.</p><div className="table-scroll"><table><thead><tr><th>MMIO address</th><th>Register / aliases</th><th>Access</th><th>Observed</th><th>Attribution</th></tr></thead><tbody>{regs.map(r=>{const field=r.fields.find(f=>f.fieldId)?.fieldId,value=s?.registers[r.id]??null,sources=claimSources(db,byKind(db,'claim').filter(c=>c.location?.space==='register'&&c.location.registerId===r.id));return <tr key={r.id}><td className="mono">{r.address}</td><td><div className={`map-field-label ${field?fieldTone(field,db):''}`}><span className="field-swatch"/>{link(r.id)}</div><small>{r.aliases.join(' · ')}</small></td><td>{r.access??'unknown'}</td><td className={`mono observation-cell ${value===null?'observation-unknown':value==='0x00000000'?'observation-zero':'observation-nonzero'}`}>{value??'Not captured'}</td><td><details><summary>{sources.length||new Set(r.evidenceIds.map(id=>byKind(db,'evidence').find(e=>e.id===id)?.sourceId)).size} source records</summary><EvidenceList ids={r.evidenceIds}/></details></td></tr>;})}</tbody></table></div>{!regs.length&&<Empty>No registers match this query.</Empty>}</section>;
}
function Features({architecture,query,s}:{architecture:string;query:string;s?:Snapshot}) {
  const groups=byKind(db,'group').filter(g=>g.architecture===architecture);
  const fields=byKind(db,'field').filter(f=>f.architecture===architecture&&JSON.stringify(f).toLowerCase().includes(query.toLowerCase()));
  return <><div className="group-legend">{groups.map(g=>link(g.id))}</div><section className="panel"><div className="panel-head"><h2>Fields & features</h2><span>{fields.length} FIELDS</span></div><div className="feature-list">{fields.map(f=>{const claims=byKind(db,'claim').filter(c=>c.fieldId===f.id);const c=claims.find(c=>c.location?.space==='chain')??claims[0];return <div className="feature-row" key={f.id}><div><p className="eyebrow">{f.category}</p><h3>{link(f.id)}</h3><p>{f.description}</p></div><div><span className="muted">Mapping</span><div className="inline">{[...new Set(claims.map(c=>c.confidence))].map(c=><Badge key={c} value={c}/>)}</div></div><div><span className="muted">Card state</span><p className="mono">{s&&c?extractField(s,db,c)??'unknown':'not loaded'}</p><small>{claims.length} location claims</small></div></div>;})}</div></section></>;
}
function Compare({snapshots,active,setSnapshots,setActive,loadExamples}:{snapshots:Snapshot[];active:number;setSnapshots:React.Dispatch<React.SetStateAction<Snapshot[]>>;setActive:(n:number)=>void;loadExamples:()=>void}) {
  const [errors,setErrors]=useState<{name:string;message:string;raw:string}[]>([]),[filter,setFilter]=useState('changed'),[space,setSpace]=useState('all'),[redactIndex,setRedactIndex]=useState<number|null>(null);
  const diffs=useMemo(()=>snapshots.length>1?compare(snapshots,db):[],[snapshots]);
  const visible=diffs.filter(d=>(filter==='all'||d.status===filter)&&(space==='all'||d.space===space));
  const addFiles=async(files:FileList|null)=>{
    const added:Snapshot[]=[];
    for(const file of Array.from(files??[])){
      let raw='';try{
        raw=await file.text();const s=importDump(raw,file.name,db);
        const first=snapshots[0]??added[0];
        if(first&&s.architecture!==first.architecture)throw new Error('Use snapshots of the same architecture in one comparison');
        added.push(s);
      }catch(e){setErrors(old=>[...old,{name:file.name,message:(e as Error).message,raw}]);}
    }
    if(added.length){setSnapshots(old=>[...old,...added]);setActive(snapshots.length);}
  };
  return <><div className="import-panel"><Upload size={28}/><div><h2>Read a capture. Keep it local.</h2><p>pico fusedump JSON · ffcalc JSON · generic v1 JSON/CSV. No upload, analytics, or default persistence.</p><label className="button primary file-picker">Import files<input aria-label="Import dump files" type="file" accept=".json,.csv" multiple onChange={e=>{void addFiles(e.target.files);e.target.value='';}}/></label> <button onClick={loadExamples}>Load synthetic examples</button></div></div>
    {errors.map((e,i)=><div className="notice warning" role="alert" key={i}><strong>{e.name}</strong><p>{e.message}</p><button onClick={()=>download('original-import.txt',e.raw,'text/plain')}>Save original text locally</button> <button onClick={()=>setErrors(old=>old.filter((_,j)=>i!==j))}>Dismiss</button></div>)}
    {snapshots.length>0&&<div className="import-next-step"><ArrowUpCircle size={23}/><div><h2>Your card’s improvement results</h2><p>See what is already present, which changes are available, and what needs more information.</p></div><button className="improvement-cta" onClick={()=>location.hash=routeFor('improve',snapshots[active]?.architecture??snapshots[0].architecture)}>View improvements <ArrowRight size={15}/></button></div>}
    <div className="snapshot-list">{snapshots.map((s,i)=><div key={i} className={`panel snapshot-card ${i===active?'active-snapshot':''}`}><div className="panel-body"><div className="inline"><Badge value={s.state}/><strong>{s.id}</strong><button className="push-right" aria-label={`Remove ${s.id}`} onClick={()=>{setSnapshots(old=>old.filter((_,j)=>j!==i));setActive(0);}}><X size={14}/></button></div><p>{s.adapter} · {s.sku??'SKU unknown'} · {s.completeness.observed}/{s.completeness.expected} main rows</p>{i===active&&<span className="active-baseline-label">Active card for analysis</span>}<details><summary>Import diagnostics ({s.diagnostics.length})</summary>{s.diagnostics.map((d,j)=><p key={j}>{d}</p>)}</details><div className="inline"><button className="improvement-cta" onClick={()=>{setActive(i);location.hash=routeFor('improve',s.architecture);}}>View improvements <ArrowRight size={14}/></button><button onClick={()=>setActive(i)} disabled={i===active}>{i===active?'Active baseline':'Use as active baseline'}</button><button onClick={()=>setRedactIndex(i)}>Redaction preview</button></div></div></div>)}</div>
    {redactIndex!==null&&snapshots[redactIndex]&&<section className="panel"><div className="panel-head"><h2>Redaction preview</h2><button aria-label="Close redaction preview" onClick={()=>setRedactIndex(null)}><X size={16}/></button></div><div className="panel-body"><p>Conservative allowlist: identifying metadata, serials, UUIDs, die/board IDs, paths, raw fuse rows, and all registers are removed. Raw values can identify a die even without a serial number.</p><pre>{JSON.stringify(redacted(snapshots[redactIndex]),null,2)}</pre><button onClick={()=>download('redacted-summary.json',JSON.stringify(redacted(snapshots[redactIndex]),null,2))}>Export reviewed redacted summary</button></div></section>}
    <section className="panel"><div className="panel-head"><h2>Snapshot differences</h2><span>{visible.length} ROWS</span></div><div className="toolbar"><label>State<select value={filter} onChange={e=>setFilter(e.target.value)}>{['changed','identical','unknown','all'].map(x=><option key={x}>{x}</option>)}</select></label><label>Address space<select value={space} onChange={e=>setSpace(e.target.value)}>{['all','physical','chain','register','field'].map(x=><option key={x}>{x}</option>)}</select></label><button disabled={snapshots.length<2} onClick={()=>download('comparison.json',JSON.stringify({format:'fusedb.private-comparison',warning:'Contains card-specific values; not redacted',release:db.version,commit:db.commit,snapshots:snapshots.map(s=>({id:s.id,cardId:s.cardId,adapter:s.adapter,state:s.state,completeness:s.completeness})),differences:visible},null,2))}><Download size={14}/> JSON</button><button disabled={snapshots.length<2} onClick={()=>download('comparison.csv',csv(visible),'text/csv')}>CSV</button></div>
    {snapshots.length<2?<Empty>Import at least two captures to compare. Missing observations are always unknown.</Empty>:<><p className="panel-body muted">Comparison exports contain card-specific values and are not redacted. Only the displayed filter is exported. “Unknown” includes any missing observation.</p><div className="table-scroll"><table><thead><tr><th>Space / coordinate</th>{snapshots.map((s,i)=><th key={i}>Snapshot {i+1}<small>{s.id}</small></th>)}<th>State / XOR mask</th></tr></thead><tbody>{visible.map(d=><tr key={d.space+d.key}><td><small>{d.space}</small><span className="mono">{d.key}</span></td>{d.values.map((v,i)=><td className={`mono diff-value ${v===null?'diff-unknown':d.status==='changed'&&i>0&&v!==d.values[0]?'diff-changed':'diff-observed'}`} key={i}>{v??'unknown'}</td>)}<td><Badge value={d.status}/><small className="mono">{d.changedMask??'unknown'}</small></td></tr>)}</tbody></table></div>{!visible.length&&<Empty>No differences match this filter.</Empty>}</>}</section></>;
}
const resultIcons = { available: ArrowUpCircle, present: CheckCircle2, attention: CircleHelp, incompatible: Ban, research: FlaskConical };
function Planner({s,architecture,loadExamples,onImport}:{s?:Snapshot;architecture:string;loadExamples:()=>void;onImport:(s:Snapshot)=>void}) {
  const [goals,setGoals]=useState(['connectivity','compute','memory','reliability']);
  const [selected,setSelected]=useState<string[]>([]);
  const [recipes,setRecipes]=useState<Record<string,string>>({});
  const [plan,setPlan]=useState<Plan|null>(null);
  const [error,setError]=useState('');
  const [pending,setPending]=useState(false);
  const [filter,setFilter]=useState<ResultGroup|'all'>('all');
  const [importError,setImportError]=useState<{message:string;raw:string}|null>(null);
  useEffect(()=>{
    let current=true;
    if(s){
      setPending(true);setError('');
      makePlan(db,s,{goals,selected,recipes}).then(p=>{if(current){setPlan(p);setPending(false);}}).catch(e=>{if(current){setError(e.message);setPending(false);}});
    }
    return()=>{current=false;};
  },[s,goals,selected,recipes]);
  const importCard=async(file?:File)=>{
    if(!file)return;
    let raw='';
    try{raw=await file.text();const snapshot=importDump(raw,file.name,db);setImportError(null);onImport(snapshot);}
    catch(e){setImportError({message:(e as Error).message,raw});}
  };
  const importPicker=<label className="button improvement-cta file-picker"><Upload size={15}/> Import your card<input aria-label="Import card for improvements" type="file" accept=".json,.csv" onChange={e=>{void importCard(e.target.files?.[0]);e.target.value='';}}/></label>;
  const importFailure=importError&&<div className="notice warning" role="alert"><p>{importError.message}</p><button onClick={()=>download('original-import.txt',importError.raw,'text/plain')}>Save original text locally</button></div>;
  if(!s)return <>
    <section className="planner-welcome panel">
      <div className="planner-welcome-icon"><Cpu size={30}/></div>
      <div><h2>What can your card already do?</h2><p>Import a capture to see its observed targets, applicable improvements, incompatible changes, and missing information.</p>
        <div className="inline">{importPicker}<button onClick={loadExamples}>Try synthetic examples <ArrowRight size={15}/></button></div>
        <p className="muted small">pico fusedump JSON · ffcalc JSON · generic JSON/CSV. Files stay in this browser session.</p>
      </div>
    </section>
    {importFailure}
    <div className="planner-legend">{resultGroups.map(g=>{const Icon=resultIcons[g.id];return <span className={`tone-${g.id}`} key={g.id}><Icon size={15}/>{g.title}</span>;})}</div>
    <div className="notice safety-note"><Info size={17}/><span>Offline analysis only. Permanent OTP modifications cannot be undone. The website does not establish physical health.</span></div>
  </>;
  const counts=Object.fromEntries(resultGroups.map(g=>[g.id,plan?.assessments.filter(a=>resultGroup(a)===g.id).length??0])) as Record<ResultGroup,number>;
  const chosen=plan?.assessments.filter(a=>a.selected)??[];
  const ff=decode(s,byKind(db,'architecture').find(a=>a.id===s.architecture)!);
  const groupsToShow=resultGroups.filter(g=>filter==='all'?counts[g.id]>0:g.id===filter);
  const renderSettings=(rows:ReturnType<typeof targetSettings>)=><div className="table-scroll settings-table"><table><thead><tr><th>Setting</th><th>Current capture</th><th>Target</th></tr></thead><tbody>{rows.map((row,k)=><tr key={k}><td>{row.claimId?link(row.claimId,row.name):row.name}</td><td><span className={`setting-result ${row.result==='matches'?'tone-present':row.current===null?'tone-attention':''}`}>{row.result==='matches'&&<CheckCircle2 size={13}/>}<span>{row.currentMeaning&&<span className='setting-meaning'>{row.currentMeaning}</span>}<code>{row.current??'Unknown'}</code></span></span></td><td>{row.targetMeaning&&<span className='setting-meaning'>{row.targetMeaning}</span>}<code>{row.target??'Not established'}</code>{row.note&&<small>{row.note}</small>}</td></tr>)}</tbody></table></div>;
  const renderImprovement=(a:Assessment)=>{
    const i=byKind(db,'improvement').find(i=>i.id===a.id)!;
    const group=resultGroup(a),Icon=resultIcons[group],settings=targetSettings(i,s,db),missing=prerequisiteSummary(i,s,db);
    const rs=byKind(db,'recipe').filter(r=>i.recipeIds.includes(r.id)),recipe=rs.find(r=>r.id===a.recipeId);
    const goalMatch=i.policy.goals.some(g=>goals.includes(g));
    const status=group==='available'?(a.classification==='recommended'?'Recommended improvement':'Optional improvement'):group==='incompatible'?'Incompatible with this card':resultGroups.find(g=>g.id===group)!.title;
    const explanation=group==='present'?'The captured target settings already match. No candidate change is needed for this target.':group==='available'?'The captured settings satisfy this recipe’s requirements. You can select it for offline review.':group==='incompatible'?a.reasons[0]:group==='research'?(a.classification==='discouraged'?'This change is discouraged and has no established improvement benefit.':a.state==='experimental'?'Experimental evidence does not support a plan candidate.':'A supported recipe and recommendation have not been established.'):a.reasons[0]??'This change cannot be included until its blockers are resolved.';
    return <section className={`panel improvement result-${group} ${a.selected?'is-selected':''}`} key={a.id} aria-labelledby={`title-${a.id}`}>
      <div className="panel-body">
        <div className={`result-status tone-${group}`}><Icon size={16}/><span>{status}</span>{a.selected&&<span className="selected-label">Selected for review</span>}</div>
        <h3 id={`title-${a.id}`}>{link(i.id)}</h3>
        <p className="result-explanation">{explanation}</p>
        {group!=='research'&&renderSettings(settings.slice(0,4))}
        {group==='research'&&<div className="research-observation"><span>Current capture</span><strong>{settings.some(r=>r.current!==null)?'Some option values observed':'Not enough observations to establish this target'}</strong><span>Target: not established for a supported plan</span></div>}
        {group==='attention'&&a.reasons.length>1&&<ul className="result-reasons">{a.reasons.slice(1,3).map((r,k)=><li key={k}>{r}</li>)}</ul>}
        {group==='research'&&missing.length>0&&<p className="missing-summary">{missing.length} prerequisite {missing.length===1?'observation is':'observations are'} missing or unmet. Details below.</p>}
        {group==='available'&&<div className="select-improvement">{a.classification==='recommended'?<p><CheckCircle2 size={16}/>{goalMatch?'Included automatically for your selected goals.':'Choose a matching analysis goal to include this recommendation.'}</p>:<label className="check"><input type="checkbox" checked={a.selected} disabled={!goalMatch} onChange={e=>setSelected(old=>e.target.checked?[...old,a.id]:old.filter(x=>x!==a.id))}/>Include in my review plan</label>}{!goalMatch&&<p>Choose the {i.policy.goals.join(' or ')} goal above to include this change.</p>}</div>}
        {group==='present'&&<p className="result-next-step tone-present"><CheckCircle2 size={14}/>Target settings already present. Functional behavior still needs verification.</p>}
        {group==='incompatible'&&<p className="result-next-step tone-incompatible"><Ban size={14}/>Excluded. No candidate changes will be generated for this card.</p>}
        {group==='attention'&&<p className="result-next-step tone-attention"><CircleHelp size={14}/>Resolve the observations or prerequisites above before including this change.</p>}
        {group==='research'&&<p className="result-next-step tone-research"><FlaskConical size={14}/>Research reference only. No candidate changes are generated.</p>}
        <details className="improvement-details"><summary>Technical details, evidence & verification</summary>
          <div className="detail-dimensions"><span>Policy <Badge value={a.classification}/></span><span>Functional evidence <Badge value={a.evidence.badge}/></span></div>
          <p>{i.policy.rationale}</p><p>{a.evidence.support} supporting / {a.evidence.refute} refuting independent comparable testers.</p>
          <p>Scope: {i.scope.skuIds.join(', ')||'architecture'}; {i.scope.conditions}</p>
          {rs.length>1?<label className="block">Recipe<select aria-label={`Recipe for ${i.title}`} value={recipes[i.id]??rs[0].id} onChange={e=>setRecipes(old=>({...old,[i.id]:e.target.value}))}>{rs.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>:recipe&&<p>Recipe: {link(recipe.id)}</p>}
          {group==='research'&&renderSettings(settings)}
          {group!=='research'&&settings.length>4&&renderSettings(settings.slice(4))}
          <h4>Requirements and exclusions</h4>
          {[...new Set([...a.reasons,...missing])].map((r,k)=><p key={k}>{r}</p>)}
          <p>Dependencies: {i.requires.length?i.requires.map(id=>label(id)).join(', '):'none declared'}</p>
          <p>Review date: {i.policy.reviewedAt??'not community-reviewed'}</p>
          <h4>Verify separately</h4>{i.verificationCriteria.map((v,k)=><p key={k}>{v}</p>)}
          <div className="inline">{i.fieldIds.map(id=>link(id))}{i.experimentIds.map(id=>link(id))}</div><EvidenceList ids={i.evidenceIds}/>
        </details>
      </div>
    </section>;
  };
  return <>
    <div className="card-baseline card-results-baseline"><Cpu size={25}/><div><span className="card-label">RESULTS FOR YOUR CARD</span><strong>{s.id}</strong><p>{s.sku??'SKU unknown'} · {s.completeness.observed}/{s.completeness.expected} main rows observed {s.state==='synthetic'?'· Synthetic example, fictional observations':''}</p></div><div className="baseline-actions"><Badge value={ff.complete?'FF history complete':'FF history incomplete'}/>{importPicker}</div></div>
    {importFailure}
    {error&&<div className="notice warning" role="alert">{error}</div>}
    {!plan&&!error&&<p role="status">Checking your card’s observations and improvement requirements…</p>}
    {plan&&<>
      <section className="results-overview" aria-labelledby="card-results-title">
        <div className="results-heading"><div><h2 id="card-results-title">Your card at a glance</h2><p>Choose a status to inspect it. Missing information stays separate from incompatibility.</p></div><button aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>Show all {plan.assessments.length}</button></div>
        <div className="result-summary" aria-label="Improvement result filters">{resultGroups.map(g=>{const Icon=resultIcons[g.id];return <button key={g.id} className={`summary-status tone-${g.id} ${filter===g.id?'is-active':''}`} aria-pressed={filter===g.id} onClick={()=>setFilter(g.id)}><div><Icon size={19}/><strong>{counts[g.id]}</strong></div><span>{g.title}</span></button>;})}</div>
        <p className="results-scope">Results cover the improvements cataloged in this release. <a href={routeFor('features',architecture)}>Inspect all captured feature fields <ArrowRight size={12}/></a></p>
      </section>
      <div className="toolbar goal-toolbar"><strong>My goals</strong>{['connectivity','compute','memory','reliability','research'].map(g=><label className="check" key={g}><input type="checkbox" checked={goals.includes(g)} onChange={e=>setGoals(old=>e.target.checked?[...old,g]:old.filter(x=>x!==g))}/>{g}</label>)}{pending&&<span className="muted small" role="status">Updating analysis…</span>}</div>
      <div className="explorer-layout planner-layout">
        <div className="improvement-list">{groupsToShow.map(g=><section className={`result-group group-${g.id}`} key={g.id} aria-labelledby={`group-${g.id}`}><div className="result-group-heading"><h2 id={`group-${g.id}`} className={`tone-${g.id}`}>{g.title}<span>{counts[g.id]}</span></h2><p>{g.description}</p></div>{plan.assessments.filter(a=>resultGroup(a)===g.id).map(renderImprovement)}{!counts[g.id]&&<div className="empty group-empty"><p>{g.empty}</p><button onClick={()=>setFilter('all')}>Show all results</button></div>}</section>)}
          {filter==='all'&&counts.available===0&&<div className="notice"><h3>No additional supported improvement is available from this capture.</h3><p>Check Already present for observed targets, and Needs attention or Research only for exclusions.</p></div>}
        </div>
        <aside className="inspector plan-inspector"><div className="panel-head"><h2>Selected review plan</h2><Activity size={17}/></div><div className="panel-body">
          <div className="plan-total"><strong>{chosen.length}</strong><span>{chosen.length===1?'improvement selected':'improvements selected'}<small>{plan.candidates.length} simulated row candidates</small></span></div>
          {!chosen.length&&<div className="plan-empty"><ArrowUpCircle size={21}/><p>Select an available improvement to see its current and proposed values here.</p>{counts.available>0&&<button onClick={()=>setFilter('available')}>Show available improvements</button>}{counts.available===0&&<p>There are no selectable improvements in this capture’s results.</p>}</div>}
          {chosen.length>0&&<div className="selected-targets">{chosen.map(a=><p key={a.id}><CheckCircle2 size={13}/>{a.title}</p>)}</div>}
          {plan.blockers.map((b,k)=><div className="notice warning" key={k}>{b}</div>)}
          {chosen.length>0&&<h3>{plan.candidates.length} candidates · manual review</h3>}
          {plan.candidates.map((c,k)=><div className="candidate" key={k}><div className="inline"><Badge value={c.mechanism}/><Badge value={c.status}/></div><h3>{c.macro} row {c.row}</h3>{c.chain!==null&&<p>Chain {c.chain} / block {c.block}</p>}<div className="candidate-values"><div><span>Current</span><code>{c.before}</code></div><ArrowRight size={15}/><div><span>Proposed</span><code>{c.after}</code></div></div><p>{c.mechanism==='FPF'?'Physical 0→1 delta':'Logical XOR mask'} <code>{c.delta}</code></p>{c.encoded&&<p>Candidate FF word <code>{c.encoded}</code></p>}<details><summary>Bit diagram & source mapping</summary><BitDiagram value={c.after} width={c.mechanism==='FF'?16:32}/><p>Supersedes recorded rows: {c.supersedes.join(', ')||'none'}</p>{c.claimIds.map(id=>link(id))}</details></div>)}
          <div className="notice safety-note"><Info size={16}/><span>Offline analysis only. Proposed values are simulated. Permanent OTP changes cannot be undone.</span></div>
          <div className="report-actions"><h3>Export this analysis</h3><div className="inline"><button onClick={()=>download('fusedb-analysis.json',JSON.stringify(plan,null,2))}>JSON report</button><button onClick={()=>download('fusedb-candidates.csv',csv(plan.candidates),'text/csv')}>CSV</button><button onClick={()=>download('fusedb-analysis.md',planMarkdown(plan),'text/markdown')}>Markdown</button></div><p className="muted small">Reports contain card-specific values. Review before sharing.</p></div>
          <details className="plan-provenance"><summary>Baseline, allocation & verification</summary><p className="eyebrow">BASELINE SHA-256</p><code className="fingerprint">{plan.baselineFingerprint}</code><p>Data {plan.dataRelease} · {plan.dataCommit}</p><h3>FF allocation</h3><p>{plan.resources.requiredRows} rows required · {plan.resources.availableRows??'unknown'} available · {plan.resources.remainingRows??'unknown'} remaining</p><h3>Post-change verification</h3>{plan.verificationCriteria.map((v,k)=><p key={k}>{v}</p>)}{plan.warnings.map((w,k)=><p key={k}>{w}</p>)}{plan.excludedAlternatives.map(a=><p key={a.recipeId}>{link(a.recipeId)}: {a.reason}</p>)}</details>
        </div></aside>
      </div>
    </>}
  </>;
}

function Cards({loadExamples}:{loadExamples:()=>void}) {return <section className="panel"><div className="panel-head"><h2>Public profiles</h2><span>PERMISSION REQUIRED FOR REAL CAPTURES</span></div><div className="panel-body"><p>No real card dumps with established redistribution permission have been imported. The catalog currently contains software fixtures only.</p>{byKind(db,'card').map(c=><div className="claim" key={c.id}><h2>{link(c.id)}</h2><p>{c.provenance}</p><p>{c.permission}</p>{c.snapshotIds.map(id=>link(id))}</div>)}<button onClick={loadExamples}>Load synthetic comparison fixtures</button></div></section>;}
function Research({query}:{query:string}) {const claims=byKind(db,'claim').filter(c=>JSON.stringify(c).toLowerCase().includes(query.toLowerCase()));return <><div className="notice">Citation count is not independent reproduction. Mirrors share evidence origins; comparable experiments require distinct testers. Unresolved disagreements are retained.</div><section className="panel"><div className="panel-head"><h2>Claims & contradictions</h2><span>{claims.length} CLAIMS</span></div><div className="table-scroll"><table><thead><tr><th>Claim</th><th>Confidence</th><th>Conflict</th><th>Evidence origins</th></tr></thead><tbody>{claims.map(c=><tr key={c.id}><td>{link(c.id,label(c.fieldId))}<small>{c.id}</small></td><td><Badge value={c.confidence}/></td><td>{c.conflictsWith.length?c.conflictsWith.map(id=>link(id,'competing claim')):c.confidence==='contested'?'Contested source findings':'none declared'}</td><td>{[...new Set(c.evidenceIds.map(id=>byKind(db,'evidence').find(e=>e.id===id)?.originId))].join(', ')}</td></tr>)}</tbody></table></div></section><section className="panel"><div className="panel-head"><h2>Open questions</h2></div><div className="panel-body">{byKind(db,'field').filter(f=>f.unknowns.length).map(f=><p key={f.id}>{link(f.id)}: {f.unknowns.join(' ')}</p>)}</div></section></>;}
function Sources() {
  const [sort,setSort]=useState<'verification'|'title'>('verification');
  const sources=byKind(db,'source').map(s=>({source:s,ids:byKind(db,'evidence').filter(e=>e.sourceId===s.id).map(e=>e.id)})).map(s=>({...s,profile:evidenceProfile(db,s.ids)})).sort((a,b)=>sort==='verification'?b.profile.score-a.profile.score||a.source.title.localeCompare(b.source.title):a.source.title.localeCompare(b.source.title));
  return <><div className="notice"><h2>Verification is scoped to a claim and a test</h2><p>The signal below counts distinct comparable functional testers. More links, multiple cards from one lab, and mirrored wiki summaries do not add independent confirmations. Register definitions and readback-only tests are useful evidence with a different purpose.</p></div><section className="panel"><div className="panel-head"><h2>Pinned source catalog</h2><span>ATTRIBUTION & REUSE</span></div><div className="toolbar"><label>Sort sources<select value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="verification">Functional verification signal</option><option value="title">Title</option></select></label><span className="muted small">A coverage signal, not a probability of correctness or a recommendation.</span></div>{sources.map(({source:s,profile,ids})=><div className="source-row" key={s.id}><div><h2>{link(s.id)}</h2><p className="source-author">{s.author}</p><a href={s.url} target="_blank" rel="noreferrer">Original source <ExternalLink size={13}/></a><p>Retrieved {s.retrievedAt}</p><details><summary>Revision, attribution & reuse</summary><code className="fingerprint">{s.revision}</code><p>{s.license}</p><p>{s.redistribution}</p><EvidenceList ids={ids}/></details></div><div><Verification ids={ids}/>{profile.disputed&&<p className="tone-attention">This source includes disputed findings. Follow each claim’s scope and conflicting evidence.</p>}</div></div>)}</section></>;
}
function EntityDetail({entity:e,s}:{entity:Entity;s?:Snapshot}) {
  const claims=e.kind==='field'?byKind(db,'claim').filter(c=>c.fieldId===e.id):e.kind==='group'?byKind(db,'claim').filter(c=>e.claimIds.includes(c.id)):e.kind==='register'?byKind(db,'claim').filter(c=>c.location?.space==='register'&&c.location.registerId===e.id):[];
  const github=import.meta.env.VITE_REPOSITORY_URL as string | undefined;
  return <section className="panel entity-detail"><div className="panel-head"><div className="inline"><Badge value={e.kind}/><code>{e.id}</code></div><a href={`${base}${db.paths[e.id]}`} download>Canonical YAML <Download size={14}/></a></div><div className="panel-body">
    {github?<a href={`${github}/edit/${encodeURIComponent(import.meta.env.VITE_REPOSITORY_BRANCH||'master')}/${db.paths[e.id]}`} target="_blank" rel="noreferrer">Edit on GitHub <ExternalLink size={13}/></a>:<a href={`${base}CONTRIBUTING.md`} target="_blank" rel="noreferrer">Edit {db.paths[e.id]} in your GitHub fork</a>}
    {'description'in e&&<p>{e.description}</p>}{'note'in e&&<p>{e.note}</p>}{'notes'in e&&<p>{e.notes}</p>}
    {e.kind==='claim'&&<ClaimView claim={e} s={s}/>}
    {e.kind==='record_pattern'&&<RecordPattern pattern={e} s={s}/>}
    {e.kind==='register'&&<><p className="mono large">{e.address}</p><p>Access: {e.access??'unknown'} · Width {e.width} · MMIO bit indices below</p><BitDiagram value={s?.registers[e.id]??null} knownBits={e.fields.flatMap(f=>Array.from({length:f.bits.hi-f.bits.lo+1},(_,i)=>f.bits.lo+i))}/>{e.fields.map((f,i)=><p key={i}>{f.name} [{f.bits.hi}:{f.bits.lo}] {f.fieldId&&link(f.fieldId)} {Object.entries(f.values).map(([k,v])=>`${k}=${v}`).join(', ')}</p>)}</>}
    {e.kind==='field'&&<><p>Category: {e.category} · Aliases: {e.aliases.join(', ')}</p>{e.unknowns.map((u,i)=><div className="notice warning" key={i}>{u}</div>)}</>}
    {e.kind==='group'&&<><p>{e.semantics}</p><p>Tags: {e.tags.join(', ')}</p>{e.fieldIds.map(id=>link(id))}</>}
    {claims.length>0&&<><h2>Location claims</h2>{claims.map(c=><ClaimView key={c.id} claim={c} s={s}/>)}</>}
    {e.kind==='experiment'&&<><Badge value={e.outcome}/><p>Tester: {e.testerId} · Origin: {e.originId}</p><p>{e.functionalTest}</p><p>{e.conditions}</p><p>Before: {e.before??'not available'} · After: {e.after??'not available'}</p></>}
    {e.kind==='improvement'&&<><Badge value={e.policy.classification}/><p>{e.policy.rationale}</p><Badge value={independentEvidence(db,e.experimentIds,s?.sku??null).badge}/>{e.recipeIds.map(id=>link(id))}<p>{e.tradeoffs.join(' ')}</p><a className="button" href={routeFor('improve',e.architecture)}>Open card planner <ArrowRight size={14}/></a></>}
    <h2>Evidence</h2><Verification ids={e.evidenceIds.length?e.evidenceIds:claims.flatMap(c=>c.evidenceIds)} fields={e.kind==='field'?[e.id]:e.kind==='improvement'||e.kind==='group'?e.fieldIds:[]}/><EvidenceList ids={e.evidenceIds}/><details><summary>Full normalized record</summary><pre>{JSON.stringify(e,null,2)}</pre></details></div></section>;
}
function DataPage({build}:{build:string}) {
  const [kind,setKind]=useState<'claim'|'group'|'recipe'|'experiment'|'source'>('claim'),[draft,setDraft]=useState(''),[feedback,setFeedback]=useState('');
  const template=()=>{const e=structuredClone(byKind(db,kind)[0]);e.id=`ga100.new.${kind}`;setDraft(stringify(e,{lineWidth:100}));setFeedback('Template only: replace every inherited fact, scope and evidence reference before submitting.');};
  const validate=async()=>{try{const{parseDocument}=await import('yaml');const d=parseDocument(draft,{uniqueKeys:true});if(d.errors.length)throw d.errors[0];const e=entitySchema.parse(d.toJS({maxAliasCount:0}));const refs=JSON.stringify(e).match(/"(?:ga100|ev|source)\.[a-z0-9._-]+"/g)??[];const missing=refs.map(x=>JSON.parse(x) as string).filter(id=>id!==e.id&&!db.entities.some(e=>e.id===id));if(missing.length)throw new Error(`Unknown references: ${[...new Set(missing)].join(', ')}`);setFeedback('Schema valid. Cross-dataset coordinate, dependency and reference validation runs in CI; evidence still requires human review.');download(`${e.id}.yaml`,stringify(e,{lineWidth:100}),'application/yaml');}catch(e){setFeedback((e as Error).message);}};
  return <><section className="panel"><div className="panel-head"><h2>Versioned open datasets</h2><span>YAML IS CANONICAL</span></div><div className="panel-body"><p>Release {db.version} · schema {db.schemaVersion} · deployment commit <code>{build}</code></p><p>Generated JSON and CSV are deterministic exports. Full deployment provenance is in <a href={`${base}data/build.json`}>build.json</a>.</p><div className="inline"><a className="button" href={`${base}data/database.json`} download>Complete JSON <Download size={14}/></a><a className="button" href={`${base}data/entity.schema.json`} download>JSON Schema</a><a className="button" href={`${base}data/manifest.json`} download>Export manifest</a><a className="button" href={`${base}CONTRIBUTING.md`}>Contribution guide</a></div></div><div className="download-grid">{[...new Set(db.entities.map(e=>e.kind))].sort().map(k=><div key={k}><strong>{k}</strong><span>{byKind(db,k).length} records</span><a href={`${base}data/${k}.json`} download>JSON</a><a href={`${base}data/${k}.csv`} download>CSV</a></div>)}</div></section>
    <section className="panel"><div className="panel-head"><h2>Prepare a YAML contribution</h2><GitPullRequest size={18}/></div><div className="panel-body"><p>This local editor produces a reviewable YAML file. Submit through a GitHub pull request; there is no account or submission backend.</p><div className="toolbar"><label>Entity type<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}>{['claim','group','recipe','experiment','source'].map(k=><option key={k}>{k}</option>)}</select></label><button onClick={template}>Load annotated example shape</button></div><label className="block">Canonical YAML<textarea aria-label="Contribution YAML" spellCheck={false} rows={16} value={draft} onChange={e=>setDraft(e.target.value)}/></label><button disabled={!draft} onClick={()=>void validate()}>Validate schema & download YAML</button><p role="status" className="muted">{feedback}</p></div></section></>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
