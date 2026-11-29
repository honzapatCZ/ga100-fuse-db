import { readdir, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { parseDocument } from 'yaml';
import { z } from 'zod';
import { entitySchema, type Database } from '../src/domain/schema';
import { validateDatabase } from '../src/domain/validate';
import { csv } from '../src/domain/dumps';

const check = process.argv.includes('--check');
const generated = new Map<string,string>();
export async function files(root: string): Promise<string[]> {
  return (await Promise.all((await readdir(root, { withFileTypes: true })).map(e => e.isDirectory() ? files(join(root, e.name)) : [join(root, e.name)]))).flat().sort();
}
export function parseYaml(text: string, file: string) {
  const doc = parseDocument(text, { uniqueKeys: true, schema: 'core' });
  if (doc.errors.length) throw new Error(`${file}: ${doc.errors[0].message}`);
  return doc.toJS({ maxAliasCount: 0 });
}
export async function loadDatabase(): Promise<{ db: Database; paths: Record<string, string> }> {
  const release = z.object({ schemaVersion: z.literal(1), version: z.string(), sourceRepository: z.string().nullable() }).strict().parse(parseYaml(await readFile('data/schema-version.yaml', 'utf8'), 'release'));
  const entities: Database['entities'] = [], paths: Record<string, string> = {};
  for (const file of await files('data/architectures')) {
    if (!file.endsWith('.yaml')) continue;
    const entity = entitySchema.parse(parseYaml(await readFile(file, 'utf8'), file));
    entities.push(entity); paths[entity.id] = relative('.', file).replaceAll('\\', '/');
  }
  entities.sort((a, b) => a.id.localeCompare(b.id));
  const digest = createHash('sha256').update(JSON.stringify(entities)).digest('hex');
  const db: Database = { schemaVersion: 1, version: release.version, commit: `sha256:${digest}`, entities, search: entities.map(e => ({ id: e.id, text: JSON.stringify(e).toLowerCase() })) };
  const errors = validateDatabase(db); if (errors.length) throw new Error(errors.join('\n'));
  return { db, paths };
}
async function emit(path: string, value: string) {
  if(check)generated.set(path,value);
  else { await mkdir(join(path, '..'), { recursive: true }); await writeFile(path, value); }
}
export async function generateData() {
  const { db, paths } = await loadDatabase();
  if(!check){
    const output=resolve('public/data');
    if(relative(resolve('public'),output)!=='data')throw new Error('Invalid generated output directory');
    await rm(output,{recursive:true,force:true});
  }
  const json = (v: unknown) => JSON.stringify(v, null, 2) + '\n';
  await emit('public/data/database.json', json(db));
  await emit('public/data/paths.json', json(paths));
  const schema = z.toJSONSchema(entitySchema, { target: 'draft-2020-12' });
  await emit('schemas/entity.schema.json', json(schema));
  await emit('public/data/entity.schema.json', json(schema));
  const manifest: { kind: string; count: number; json: string; csv: string }[] = [];
  for (const kind of [...new Set(db.entities.map(e => e.kind))].sort()) {
    const entries = db.entities.filter(e => e.kind === kind);
    await emit(`public/data/${kind}.json`, json({ schemaVersion: db.schemaVersion, version: db.version, commit: db.commit, entries }));
    await emit(`public/data/${kind}.csv`, csv(entries) + '\n');
    manifest.push({ kind, count: entries.length, json: `${kind}.json`, csv: `${kind}.csv` });
  }
  await emit('public/data/manifest.json', json({ version: db.version, schemaVersion: db.schemaVersion, datasets: manifest }));
  await emit('src/generated/database.json', json({ ...db, paths }));
  for (const path of Object.values(paths)) await emit(`public/${path}`, await readFile(path, 'utf8'));
  await emit('public/CONTRIBUTING.md', await readFile('CONTRIBUTING.md', 'utf8'));
  return {db,paths};
}
async function main() {
  const {db}=await generateData();
  if(check){
    const first=new Map(generated);generated.clear();await generateData();
    if(first.size!==generated.size||[...first].some(([path,value])=>generated.get(path)!==value))throw new Error('Normalized exports are not reproducible');
    const schema=await readFile('schemas/entity.schema.json','utf8');
    if(schema!==generated.get('schemas/entity.schema.json'))throw new Error('Committed JSON Schema is stale. Run npm run data:build.');
    console.log(`Validated ${db.entities.length} YAML entities and verified deterministic generation without requiring generated files`);return;
  }
  // Deployment provenance is separate from deterministic canonical exports.
  let commit = process.env.GITHUB_SHA ?? 'uncommitted';
  if (!process.env.GITHUB_SHA) try { commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* empty scaffold */ }
  await writeFile('public/data/build.json',JSON.stringify({commit,version:db.version},null,2)+'\n');
  console.log(`Generated ${db.entities.length} validated entities from YAML`);
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('scripts/build-data.ts')) await main();
