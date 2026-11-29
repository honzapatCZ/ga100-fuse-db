import { z } from 'zod';

export const hex32 = z.string().regex(/^0x[0-9A-F]{8}$/);
const id = z.string().regex(/^[a-z0-9][a-z0-9._-]*$/);
const refs = z.array(id);
const range = z.object({ lo: z.number().int().nonnegative(), hi: z.number().int().nonnegative() }).strict();
export const confidence = z.enum(['documented', 'corroborated', 'reported', 'inferred', 'contested', 'unknown']);
export const classification = z.enum(['recommended', 'optional', 'experimental', 'discouraged', 'unknown']);
const scope = z.object({ skuIds: z.array(z.string()), board: z.string().nullable(), firmware: z.string().nullable(), driver: z.string().nullable(), conditions: z.string() }).strict();
const base = { schemaVersion: z.literal(1), id, architecture: id, evidenceIds: refs };
export const locationSchema = z.discriminatedUnion('space', [
  z.object({ space: z.literal('chain'), chain: z.number().int().nonnegative(), bits: range }).strict(),
  z.object({ space: z.literal('physical'), macro: id, row: z.number().int().nonnegative(), bits: range, relationship: z.enum(['primary', 'redundant', 'none']), fieldBits:range.optional(), continuation:z.array(z.object({row:z.number().int().nonnegative(),bits:range,fieldBits:range}).strict()).optional() }).strict(),
  z.object({ space: z.literal('register'), registerId: id, bits: range }).strict(),
  z.object({ space: z.literal('runtime'), key: z.string() }).strict(),
]);
const predicate = z.discriminatedUnion('op', [
  z.object({ op: z.literal('required'), key: z.string() }).strict(),
  z.object({ op: z.literal('eq'), key: z.string(), value: hex32 }).strict(),
  z.object({ op: z.literal('masked_eq'), key: z.string(), mask: hex32, value: hex32 }).strict(),
  z.object({ op: z.literal('eq_observation'), key: z.string(), other: z.string() }).strict(),
  z.object({ op: z.literal('paired_masks'), key: z.string(), pairedKeys: z.array(z.string()).min(1), units: z.number().int().min(1).max(16) }).strict(),
  z.object({ op: z.literal('live_units'), key: z.string(), childKeys: z.array(z.string()).min(1).max(32), childWidth: z.number().int().min(1).max(32), groupedKey: z.string(), groupWidth: z.number().int().min(1).max(4) }).strict(),
]);
const operation = z.discriminatedUnion('op', [
  z.object({ op: z.literal('ff_edit'), claimId: id, value: hex32.nullable(), fromObservation: z.string().nullable(), protectObservation: z.string().optional(), order: z.number().int().min(0).max(1000).optional() }).strict(),
  z.object({ op: z.literal('fpf_set'), claimId: id, value: hex32 }).strict(),
  z.object({ op: z.literal('unsupported'), mechanism: z.enum(['IFF', 'RIR', 'software', 'research']), reason: z.string() }).strict(),
]);
export const entitySchema = z.discriminatedUnion('kind', [
  z.object({ ...base, kind: z.literal('architecture'), name: z.string(), skuIds: z.array(z.string()), macros: z.array(z.object({ id, name: z.string(), rows: z.number().int().positive(), width: z.literal(32) }).strict()), chains: z.array(z.object({ chain: z.number().int().nonnegative(), documentedBlocks: z.array(z.number().int().nonnegative()), note: z.string() }).strict()), codec: z.enum(['ff16-v1', 'unsupported']), ffStart: z.number().int().nonnegative(), conservativeEnd: z.number().int().nonnegative(), iffRegister: z.string(), notes: z.string() }).strict(),
  z.object({ ...base, kind: z.literal('region'), name: z.string(), macro: id, start: z.number().int().nonnegative(), end: z.number().int().nonnegative(), classification: z.enum(['regular', 'FF', 'IFF', 'disputed', 'unknown', 'RIR']), layout: z.string(), note: z.string() }).strict(),
  z.object({ ...base, kind: z.literal('source'), title: z.string(), url: z.url(), revision: z.string(), retrievedAt: z.iso.date(), author: z.string(), license: z.string(), redistribution: z.string(), originId: id }).strict(),
  z.object({ ...base, kind: z.literal('evidence'), sourceId: id, locator: z.string().min(1), url: z.url(), date: z.string().nullable(), author: z.string(), supports: refs, refutes: refs, note: z.string(), originalLabel: z.string().nullable(), originId: id }).strict(),
  z.object({ ...base, kind: z.literal('register'), name: z.string(), aliases: z.array(z.string()), address: hex32, width: z.literal(32), access: z.string().nullable(), fields: z.array(z.object({ name: z.string(), bits: range, fieldId: id.nullable(), values: z.record(z.string(), z.string()) }).strict()), note: z.string() }).strict(),
  z.object({ ...base, kind: z.literal('field'), name: z.string(), aliases: z.array(z.string()), category: z.string(), description: z.string(), tags: z.array(z.string()), unknowns: z.array(z.string()) }).strict(),
  z.object({ ...base, kind: z.literal('claim'), fieldId: id, confidence, location: locationSchema.nullable(), polarity: z.enum(['set_disables', 'set_enables', 'value', 'unknown']), scope, conflictsWith: refs, note: z.string() }).strict(),
  z.object({ ...base, kind: z.literal('group'), name: z.string(), fieldIds: refs, claimIds: refs, tags: z.array(z.string()), semantics: z.string() }).strict(),
  z.object({ ...base, kind: z.literal('card'), name: z.string(), sku: z.string(), memoryGiB: z.number().nonnegative().nullable(), board: z.string().nullable(), pseudonym: z.string().nullable(), provenance: z.string(), permission: z.string(), snapshotIds: refs }).strict(),
  z.object({ ...base, kind: z.literal('snapshot'), cardId: id, capturedAt: z.string().nullable(), tool: z.string(), state: z.enum(['stock', 'modified', 'unknown', 'synthetic']), completeness: z.enum(['partial', 'full']), rows: z.array(z.object({ macro: id, row: z.number().int().nonnegative(), value: hex32.nullable() }).strict()), registers: z.record(z.string(), hex32.nullable()), permission: z.string(), note: z.string() }).strict(),
  z.object({ ...base, kind: z.literal('observation'), snapshotId: id.nullable(), experimentId: id.nullable(), fieldId: id, value: hex32.nullable(), result: z.string(), context: z.string() }).strict(),
  z.object({ ...base, kind: z.literal('experiment'), testerId: id, originId: id, cardIds: refs, snapshotIds: refs, fieldIds: refs, scope, conditions: z.string(), before: z.string().nullable(), after: z.string().nullable(), testKind: z.enum(['functional','readback','mapping']).default('functional'), functionalTest: z.string(), outcome: z.enum(['not_tested', 'reported_working', 'reported_failed']), comparableKey: z.string().nullable(), independent: z.boolean() }).strict(),
  z.object({ ...base, kind: z.literal('improvement'), title: z.string(), fieldIds: refs, tags: z.array(z.string()), policy: z.object({ classification, rationale: z.string(), goals: z.array(z.string()), reviewedAt: z.iso.date().nullable(), minIndependentTests: z.number().int().positive() }).strict(), scope, requires: refs, conflictsWith: refs, desired: z.array(predicate), prerequisites: z.array(predicate), recipeIds: refs, experimentIds: refs, verificationCriteria: z.array(z.string()), tradeoffs: z.array(z.string()) }).strict(),
  z.object({ ...base, kind: z.literal('recipe'), improvementId: id, title: z.string(), mechanism: z.enum(['FF', 'FPF', 'IFF', 'software', 'research', 'RIR']), scope, preconditions: z.array(predicate), operations: z.array(operation), risk: z.string(), expectedEffects: z.array(z.string()), experimentIds: refs }).strict(),
  z.object({ ...base, kind:z.literal('record_pattern'), title:z.string(), description:z.string(), mechanism:z.literal('IFF'), confidence, scope, words:z.array(hex32).min(1), roles:z.array(z.enum(['header','data','unknown'])), exampleRows:z.array(z.number().int().nonnegative()), registerId:id.nullable(), resultValue:hex32.nullable(), limitations:z.array(z.string()), decoder:z.literal('exact-match-only') }).strict(),
]);
export type Entity = z.infer<typeof entitySchema>;
export type OfKind<K extends Entity['kind']> = Extract<Entity, { kind: K }>;
export type Location = z.infer<typeof locationSchema>;
export type Predicate = z.infer<typeof predicate>;
export type Operation = z.infer<typeof operation>;
export type Database = { schemaVersion: 1; version: string; commit: string; entities: Entity[]; search: { id: string; text: string }[] };
export const byKind = <K extends Entity['kind']>(db: Database, kind: K): OfKind<K>[] => db.entities.filter((x): x is OfKind<K> => x.kind === kind);
export const findEntity = (db: Database, id: string) => db.entities.find(x => x.id === id);
export const hex = (n: number | bigint) => `0x${BigInt(n).toString(16).toUpperCase().padStart(8, '0')}`;
export const numberOf = (s: string) => Number(BigInt(s));
export const bitMask = (lo: number, hi: number) => ((1n << BigInt(hi - lo + 1)) - 1n) << BigInt(lo);
