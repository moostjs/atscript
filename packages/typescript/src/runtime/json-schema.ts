import {
  annotate,
  defineAnnotatedType,
  isAnnotatedType,
  isPhantomType,
  propAtChain,
  type TAnnotatedTypeHandle,
  type TAtscriptAnnotatedType,
  type TAtscriptTypeArray,
  type TAtscriptTypeComplex,
  type TAtscriptTypeFinal,
  type TAtscriptTypeObject,
} from './annotated-type'
import { validRawValue } from './default-value'
import { detectDiscriminator } from './discriminator'
import { strictSchema, type TStrictProfile } from './json-schema-strict'
import { metaEmpty } from './layers'
import { jsonSchemaPattern } from './stateless-regex'
import { forAnnotatedType, runWalk, type TWalk } from './traverse'
import { uniqueName } from './unique-name'
import { arrayKeyProps, boundOf, DECIMAL_RE, LONG_RE, VALIDATOR_KEYS } from './validator-keys'

/** A JSON Schema object (draft-compatible). */
export type TJsonSchema = Record<string, any>

/** Options of {@link buildJsonSchema} (and of the `jsonSchemaOptions` plugin option). */
export interface TJsonSchemaOptions {
  /**
   * `additionalProperties: false` on every object schema: the schema rejects keys the type does
   * not declare, as the validator does with its default `unknownProps: 'error'`. An object type
   * with `@expect.unknownProps 'ignore'` stays open; one with `'error'` is closed anyway.
   * *(default: `false`)*
   */
  closed?: boolean
  /**
   * `@meta.description` → `description` and `@meta.label` → `title`, on the schema of the
   * type or field that carries them. The description ends with a line per value that
   * `@ui.literalLabel` describes. `@meta.default` → `default` of the field.
   * *(default: `true`)*
   */
  annotations?: boolean
  /**
   * A text of the app for the `description`, for example from an annotation of its own:
   * `describe: type => type.metadata.get('app.ask')`. Called for the type itself, each field and
   * each type inside a list or a union. The text is a line after `@meta.description` and before
   * the lines of the values, also with `annotations: false`. Runtime only (not a plugin option).
   */
  describe?: (type: TAtscriptAnnotatedType) => string | undefined
  /**
   * A union of literals (`'a' | 'b'`, also with `null`) → `{ type, enum }` instead of an
   * `anyOf` of `const` schemas. *(default: `true`)*
   */
  enums?: boolean
  /**
   * An optional field also accepts `null`, as the validator does. With `false` it can only be left
   * out, and is `null` just where its type says so: shorter, for the input of a tool that a
   * language model calls. No effect with `strict`. *(default: `true`)*
   */
  optionalNull?: boolean
  /**
   * Targets a strict LLM tool / structured-output schema: `OPENAI_STRICT`, `ANTHROPIC_STRICT` or
   * a profile of your own (see {@link TStrictProfile}). The schema is built `closed`, then keeps
   * only the keywords the profile allows (the dropped constraints described in `description`);
   * a shape the profile can't take throws. The provider does not enforce what was dropped:
   * validate the model's output with the type's validator. Runtime only (not a plugin option).
   */
  strict?: TStrictProfile
}

/**
 * The designTypes held as text, with the validator's format as their `pattern` (a long's int64
 * range is not in its pattern).
 */
const TEXT_FORMATS: Partial<Record<string, RegExp>> = { decimal: DECIMAL_RE, long: LONG_RE }

/** Annotations written as JSON Schema annotation keywords (`annotations` option). */
const ANNOTATION_KEYWORDS = [
  ['meta.label', 'title'],
  ['meta.description', 'description'],
] as const

/** What a named type's `$defs` entry takes from the annotations of the type (see `sharedDefs`). */
const ENTRY_KEYS = ['meta.label', 'meta.description', 'expect.unknownProps'] as const

/**
 * Builds a JSON Schema from an {@link TAtscriptAnnotatedType}.
 *
 * Translates the atscript type structure and validation metadata
 * (min/max, patterns, integer constraints, etc.) into a standard JSON Schema.
 *
 * @example
 * ```ts
 * import { buildJsonSchema } from '@atscript/typescript'
 *
 * const schema = buildJsonSchema(MyInterface)
 * // { type: 'object', properties: { ... }, required: [...] }
 * ```
 *
 * @param type - The annotated type to convert.
 * @param opts - {@link TJsonSchemaOptions}.
 * @returns A JSON Schema object.
 */
export function buildJsonSchema(
  type: TAtscriptAnnotatedType,
  opts?: TJsonSchemaOptions
): TJsonSchema {
  if (opts?.strict) {
    return strictSchema(
      buildJsonSchema(type, { ...opts, strict: undefined, closed: true, optionalNull: true }),
      opts.strict
    )
  }
  const closed = opts?.closed === true
  const annotations = opts?.annotations !== false
  const enums = opts?.enums !== false
  const optionalNull = opts?.optionalNull !== false
  const describe = opts?.describe
  /**
   * Writes the title and description of `def` onto `schema`, but not what `except` has too.
   */
  const applyNotes = (
    schema: TJsonSchema,
    def: TAtscriptAnnotatedType,
    except?: TAtscriptAnnotatedType
  ): void => {
    const notes = notesOf(def, annotations, describe)
    const known = except && notesOf(except, annotations, describe)
    for (const [, keyword] of ANNOTATION_KEYWORDS) {
      if (notes[keyword] !== undefined && notes[keyword] !== known?.[keyword]) {
        schema[keyword] = notes[keyword]
      }
    }
  }
  /**
   * `$defs` entries by type def (identity): named objects (always extracted) and types found
   * recursive (`type Json = string | Json[]`), with the name each asks for (its id). Names are
   * given once all are known (see `nameDefs`), so references are filled in at the end.
   */
  const defs = new Map<object, { base: string; schema: TJsonSchema; named?: boolean }>()
  /** References to `$defs` entries, filled in by `nameDefs`: `[holder, key, type def]`. */
  const refs: Array<[Record<string, unknown>, string, object]> = []
  /** A `$ref` to the `$defs` entry of `typeDef`. */
  /** The `$ref` schemas (filled in at the end: empty until then). */
  const refSchemas = new WeakSet<TJsonSchema>()
  const ref = (typeDef: object): TJsonSchema => {
    const schema: TJsonSchema = {}
    refs.push([schema, '$ref', typeDef])
    refSchemas.add(schema)
    return schema
  }
  /**
   * An optional prop's schema: the validator accepts `null` for an optional prop (like a
   * missing one), so its schema accepts `null` too — `type: [t, 'null']` for a schema of one
   * `type` (its other keywords apply to that type only), else `anyOf: [schema, null]`.
   */
  const nullable = (schema: TJsonSchema): TJsonSchema => {
    if (acceptsNull(schema, refSchemas)) {
      return schema
    }
    if (typeof schema.type === 'string' && !('const' in schema) && !schema.enum) {
      return { ...schema, type: [schema.type, 'null'] }
    }
    // (the field's annotation keywords — title, description — stay on the field: beside `anyOf`)
    const notes: TJsonSchema = {}
    let body = schema
    for (const [, keyword] of ANNOTATION_KEYWORDS) {
      if (body[keyword] !== undefined) {
        if (body === schema) {
          body = { ...schema }
        }
        notes[keyword] = body[keyword]
        delete body[keyword]
      }
    }
    // (a use's notes beside a `$ref` sat in an `allOf` of the reference alone: now beside the
    // `anyOf`, the reference stands by itself)
    if (body !== schema && Object.keys(body).length === 1 && body.allOf?.length === 1) {
      body = body.allOf[0]
    }
    if (Object.keys(body).length === 1 && Array.isArray(body.anyOf)) {
      return { anyOf: [...body.anyOf, { type: 'null' }], ...notes }
    }
    return { anyOf: [body, { type: 'null' }], ...notes }
  }
  /**
   * A use of a `$defs` entry: `schema` (its `$ref`) with what the use adds to the entry (built
   * from `own`, see `ownDef`): its key counts, and its title / description when they differ
   * from the entry's — beside the reference, in an `allOf`.
   */
  const useOf = (
    schema: TJsonSchema,
    def: TAtscriptAnnotatedType,
    own: TAtscriptAnnotatedType | undefined,
    keyCounts = false
  ): TJsonSchema => {
    const extra: TJsonSchema = {}
    applyNotes(extra, def, own)
    if (keyCounts) {
      applyKeyCounts(extra, def.metadata)
    }
    return Object.keys(extra).length > 0 ? { allOf: [schema], ...extra } : schema
  }
  /** `schema` of the prop `def` with its `@meta.default`, unless that is no value of the prop. */
  const withDefault = (schema: TJsonSchema, def: TAtscriptAnnotatedType): TJsonSchema => {
    const raw = def.metadata.get('meta.default')
    const known = raw === undefined ? undefined : validRawValue(raw, def)
    if (!known) {
      return schema
    }
    // (beside a reference in an `allOf`, as the notes of `useOf`)
    const own = refSchemas.has(schema) ? { allOf: [schema] } : schema
    return Object.assign(own, { default: known.value })
  }
  /**
   * Non-primitive type defs being built: `true` once re-entered (recursive). A named object
   * starts afresh: recursion through it ends at its `$ref`.
   */
  let building = new Map<object, boolean>()
  /**
   * Per type def, a node standing in for a declaration no reference leads to (see `ownDef`):
   * without metadata but the notes every use of a named type has (they are the type's).
   */
  const standIns = new Map<object, TAtscriptAnnotatedType>()
  const standIn = (def: TAtscriptAnnotatedType): TAtscriptAnnotatedType => {
    let node = standIns.get(def.type)
    if (!node) {
      const metadata = notes.get(def.type) ?? new Map()
      node = { ...def, metadata, optional: undefined } as TAtscriptAnnotatedType
      standIns.set(def.type, node)
    }
    return node
  }
  /** References being inlined with their own constraints (see `refTo`). */
  const inlining = new Set<TAtscriptAnnotatedType>()
  /** The types without an id the tree holds in several places (see `sharedDefs`). */
  const { shared, notes } = sharedDefs(type)

  /** Reserves a `$defs` entry for `typeDef`, asking for name `base` (`named`: a type's id). */
  const reserve = (typeDef: object, base: string, named = false): object => {
    defs.set(typeDef, { base, schema: {}, named })
    return typeDef
  }

  /**
   * A reference to `$defs[name]`, built from `own` (the type's own metadata, see `ownDef`).
   * A reference whose constraints differ (`@expect.maxLength 3 a: Json`) is inlined with
   * them instead, its recursion referring to the shared definition.
   */
  function* refTo(
    typeDef: object,
    def: TAtscriptAnnotatedType,
    own: TAtscriptAnnotatedType
  ): TWalk<TJsonSchema> {
    if (def === own || inlining.has(def) || sameConstraints(def, own)) {
      return useOf(ref(typeDef), def, own)
    }
    inlining.add(def)
    const schema = (yield buildDef(def)) as TJsonSchema
    inlining.delete(def)
    return schema
  }

  function* buildObject(d: TAtscriptAnnotatedType): TWalk<TJsonSchema> {
    const properties: Record<string, TJsonSchema> = {}
    const required: string[] = []
    for (const [key, val] of (d.type as TAtscriptTypeObject<string>).props.entries()) {
      if (isPhantomType(val)) {
        continue
      }
      let schema = (yield build(val)) as TJsonSchema
      if (!val.optional) {
        required.push(key)
      } else if (optionalNull && !val.metadata.get('meta.required')) {
        // (`@meta.required` on an optional prop: omitting it is fine, `null` is not)
        schema = nullable(schema)
      }
      properties[key] = annotations ? withDefault(schema, val) : schema
    }
    const schema: TJsonSchema = { type: 'object', properties }
    if (required.length > 0) {
      schema.required = required
    }
    const patterns = (d.type as TAtscriptTypeObject<string>).propsPatterns
    if (patterns.length > 0) {
      const built: Array<[RegExp, TJsonSchema]> = []
      for (const p of patterns) {
        built.push([p.pattern, (yield build(p.def)) as TJsonSchema])
      }
      schema.patternProperties = patternProperties(built, Object.keys(properties))
    }
    if (closes(d)) {
      schema.additionalProperties = false
    }
    return schema
  }

  /** Whether the schema of an object of type `def` refuses unknown keys. */
  const closes = (def: TAtscriptAnnotatedType): boolean => {
    const own = def.metadata.get('expect.unknownProps')
    return own === 'error' || (closed && own !== 'ignore')
  }
  /**
   * The key of the `$defs` entry of named object `def`: its type def. A use with an
   * `@expect.unknownProps` of its own, whose object is open where that of the type is closed (or
   * the other way round), has an entry of its own, as nothing beside a `$ref` can say that.
   */
  const entryKey = (def: TAtscriptAnnotatedType): object => {
    if (closes(def) === closes(ownOf(def))) {
      return def.type
    }
    let key = others.get(def.type)
    if (!key) {
      key = {}
      others.set(def.type, key)
    }
    return key
  }
  /** The key of that other entry, by type def. */
  const others = new Map<object, object>()

  /** Whether the root is being built (its own node met again below it is a reference). */
  let rootEntered = false
  /** The schema of `def` (an explicit-stack walk, see `runWalk`: no recursion per level). */
  function* build(def: TAtscriptAnnotatedType): TWalk<TJsonSchema> {
    const typeDef = def.type
    // A primitive never recurses.
    if (typeDef.kind === '') {
      return (yield buildDef(def)) as TJsonSchema
    }
    // (the root itself — not a reference to it below it, the same node in a deserialized copy)
    const atRoot = def === type && !rootEntered
    rootEntered = true
    // Extract named object types into $defs (unless root level)
    if (def.id && typeDef.kind === 'object' && !atRoot) {
      // (a use without a known declaration — no `ref`, e.g. of a deserialized type — keeps a
      // title / description that other uses do not have: it is the field's, not the type's)
      const own = annotations || describe ? ownOf(def) : undefined
      const key = entryKey(def)
      if (!defs.has(key)) {
        reserve(key, def.id, true)
        const outer = building
        building = new Map()
        const entry = (yield buildObject(def)) as TJsonSchema
        if (own) {
          applyNotes(entry, own)
        }
        defs.get(key)!.schema = entry
        building = outer
      }
      // (the named entry is the type's own: this use's key counts and notes go next to the
      // reference)
      return useOf(ref(key), def, own, true)
    }
    if (defs.has(typeDef)) {
      return (yield refTo(typeDef, def, shared.get(typeDef)?.first ?? ownOf(def))) as TJsonSchema
    }
    // A type without an id held in several places (references, not copies): built
    // once, into $defs.
    const repeated = atRoot ? undefined : shared.get(typeDef)
    if (repeated && repeated.count > 1) {
      // (the type's own constraints and notes, not those of its first use, where known)
      repeated.first = ownDef(repeated.first, type) ?? repeated.first
      reserve(typeDef, repeated.key)
      const outer = building
      building = new Map()
      inlining.add(repeated.first)
      defs.get(typeDef)!.schema = (yield buildDef(repeated.first)) as TJsonSchema
      inlining.delete(repeated.first)
      building = outer
      return (yield refTo(typeDef, def, repeated.first)) as TJsonSchema
    }
    if (building.has(typeDef)) {
      // Re-entered: a recursive type, built into $defs (once its first build returns).
      building.set(typeDef, true)
      const own = ownOf(def)
      return (yield refTo(
        reserve(typeDef, own.id ?? 'Recursive', own.id !== undefined),
        def,
        own
      )) as TJsonSchema
    }
    building.set(typeDef, false)
    inlining.add(def)
    const schema = (yield buildDef(def)) as TJsonSchema
    inlining.delete(def)
    const recursive = building.get(typeDef)
    building.delete(typeDef)
    if (!recursive) {
      return schema
    }
    // Recursive: the shared body comes from the type's own metadata (built again only when
    // this use's constraints differ); the root stays inline (like a named object).
    const own = ownOf(def)
    const same = def === own || sameConstraints(def, own)
    const entry = same ? { ...schema } : ((yield buildDef(own)) as TJsonSchema)
    if (same) {
      // (this use's notes stay beside its reference)
      for (const [, keyword] of ANNOTATION_KEYWORDS) {
        delete entry[keyword]
      }
      applyNotes(entry, own)
    }
    defs.get(typeDef)!.schema = entry
    return def === type || !same ? schema : useOf(ref(typeDef), def, own)
  }

  /** The node carrying `def`'s type's own metadata (see `ownDef`), memoized per node. */
  const owners = new Map<TAtscriptAnnotatedType, TAtscriptAnnotatedType>()
  const ownOf = (def: TAtscriptAnnotatedType) => {
    let own = owners.get(def)
    if (!own) {
      own = ownDef(def, type) ?? standIn(def)
      owners.set(def, own)
    }
    return own
  }

  /** The schema of `def`'s own type (see {@link build}), with its title / description. */
  function* buildDef(def: TAtscriptAnnotatedType): TWalk<TJsonSchema> {
    const schema = (yield buildBody(def)) as TJsonSchema
    applyNotes(schema, def)
    return schema
  }

  /** The schema of `def`'s own type, without its title / description (see {@link buildDef}). */
  function* buildBody(def: TAtscriptAnnotatedType): TWalk<TJsonSchema> {
    const meta = def.metadata
    const all = function* (items: TAtscriptAnnotatedType[]): TWalk<TJsonSchema[]> {
      const out: TJsonSchema[] = []
      for (const item of items) {
        out.push((yield build(item)) as TJsonSchema)
      }
      return out
    }
    const kind = def.type.kind
    if (kind === 'object') {
      const schema = (yield buildObject(def)) as TJsonSchema
      applyKeyCounts(schema, meta)
      return schema
    }
    if (kind === 'array') {
      const d = def as TAtscriptAnnotatedType<TAtscriptTypeArray>
      const schema: TJsonSchema = { type: 'array', items: (yield build(d.type.of)) as TJsonSchema }
      applyArrayConstraints(schema, meta, d.type.of)
      return schema
    }
    if (kind === 'union' || kind === 'intersection' || kind === 'tuple') {
      const items = (def as TAtscriptAnnotatedType<TAtscriptTypeComplex>).type.items
      const built = (yield all(items)) as TJsonSchema[]
      if (kind === 'intersection') {
        return { allOf: built }
      }
      if (kind === 'tuple') {
        // (the validator wants exactly as many items)
        return {
          type: 'array',
          items: built,
          additionalItems: false,
          minItems: items.length,
          maxItems: items.length,
        }
      }
      const disc = detectDiscriminator(items)
      let schema: TJsonSchema
      if (disc) {
        const mapping: Record<string, string> = {}
        let mapped = false
        for (const [val, idx] of Object.entries(disc.indexMapping)) {
          const key = items[idx].id ? entryKey(items[idx]) : items[idx].type
          if (defs.has(key)) {
            refs.push([mapping, val, key])
          } else if (def === type && !defs.has(def.type)) {
            // (an unnamed member has an address in the root union only: elsewhere it is left out,
            // also in a recursive root, whose `$defs` entry is that of every schema using it)
            mapping[val] = `#/oneOf/${idx}`
          } else {
            continue
          }
          mapped = true
        }
        schema = {
          oneOf: built,
          discriminator: {
            propertyName: disc.propertyName,
            ...(mapped && { mapping }),
          },
        }
      } else {
        if (!metaEmpty(meta)) {
          // Constraints annotated on the union itself (`@expect.min 0` on `number | null`)
          // go onto the members they apply to.
          applyUnionConstraints(built, meta, items)
        }
        schema = (enums && enumOf(built, refSchemas)) || { anyOf: built }
      }
      // (key counts apply to the object members only, as the JSON Schema keywords do)
      applyKeyCounts(schema, meta)
      return schema
    }
    return forAnnotatedType(def, {
      phantom() {
        return {}
      },
      final(d) {
        // (an impossible type: no value matches)
        if (d.type.designType === 'never') {
          return { not: {} }
        }
        const schema: TJsonSchema = {}
        if (d.type.value !== undefined) {
          schema.const = d.type.value
        }
        if (d.type.designType && d.type.designType !== 'any') {
          const dt = d.type.designType
          const format = TEXT_FORMATS[dt]
          schema.type = dt === 'undefined' ? 'null' : format ? 'string' : dt
          if (format && d.type.value === undefined) {
            schema.pattern = format.source
          }
        }
        applyScalarConstraints(schema, meta)
        return schema
      },
      object: unreachable,
      array: unreachable,
      union: unreachable,
      intersection: unreachable,
      tuple: unreachable,
    })
  }

  const schema = runWalk(build(type))
  if (defs.size === 0) {
    return schema
  }
  const same = sameDefs(defs, refs)
  for (const typeDef of defs.keys()) {
    if (same.get(typeDef) !== typeDef) {
      defs.delete(typeDef)
    }
  }
  const names = nameDefs(defs)
  for (const [holder, key, typeDef] of refs) {
    holder[key] = `#/$defs/${names.get(same.get(typeDef)!)}`
  }
  return {
    ...schema,
    $defs: Object.fromEntries([...defs].map(([typeDef, d]) => [names.get(typeDef)!, d.schema])),
  }
}

/**
 * The `$defs` entry each one is the same as (itself, or an earlier one): entries without a name
 * of their own (a merge reached at several places, a recursion of types without an id) whose
 * schemas are the same once their references are — the coarsest such partition (refined from
 * one class until stable), so a recursion written out at several places is one entry. A named
 * entry is only itself. `refs` are the references the schemas hold (filled in afterwards).
 */
function sameDefs(
  defs: Map<object, { schema: TJsonSchema; named?: boolean }>,
  refs: Array<[Record<string, unknown>, string, object]>
): Map<object, object> {
  const entries = [...defs.keys()]
  const index = new Map(entries.map((typeDef, i) => [typeDef, i]))
  /** The references each holder holds, by key: their entries' numbers. */
  const held = new Map<object, Map<string, number>>()
  for (const [holder, key, typeDef] of refs) {
    let keys = held.get(holder)
    if (!keys) {
      keys = new Map()
      held.set(holder, keys)
    }
    keys.set(key, index.get(typeDef)!)
  }
  let classes = entries.map((typeDef, i) => (defs.get(typeDef)!.named ? i + 1 : 0))
  // Each entry's schema written once, its references left as slots (`targets`: their entries,
  // in the order written): an entry's signature is its class, that text and its slots' classes.
  // (an object's keys and the `required` names in any order — a merge of the same members in
  // another order is the same schema —, so sorted)
  const targets: number[][] = entries.map(() => [])
  const texts = entries.map((typeDef, i) =>
    JSON.stringify(defs.get(typeDef)!.schema, (key, value: unknown) => {
      if (!value || typeof value !== 'object') {
        return value
      }
      if (Array.isArray(value)) {
        return key === 'required' ? [...(value as string[])].sort() : value
      }
      const keys = held.get(value)
      const out: Record<string, unknown> = keys
        ? { ...value, '\u0000': [...keys.keys()] }
        : (value as Record<string, unknown>)
      if (keys) {
        targets[i].push(...keys.values())
      }
      return Object.fromEntries(
        Object.keys(out)
          .sort()
          .map(k => [k, out[k]])
      )
    })
  )
  const textIds = new Map<string, number>()
  const shapes = texts.map(text => {
    let id = textIds.get(text)
    if (id === undefined) {
      id = textIds.size
      textIds.set(text, id)
    }
    return id
  })
  const signature = (i: number) =>
    `${classes[i]}:${shapes[i]}:${targets[i].map(j => classes[j]).join(',')}`
  for (let count = new Set(classes).size; ;) {
    const signatures = new Map<string, number>()
    const next = entries.map((_, i) => {
      const s = signature(i)
      let c = signatures.get(s)
      if (c === undefined) {
        c = signatures.size
        signatures.set(s, c)
      }
      return c
    })
    classes = next
    if (signatures.size === count) {
      break
    }
    count = signatures.size
  }
  const first = new Map<number, object>()
  const out = new Map<object, object>()
  entries.forEach((typeDef, i) => {
    if (!first.has(classes[i])) {
      first.set(classes[i], typeDef)
    }
    out.set(typeDef, first.get(classes[i])!)
  })
  return out
}

/**
 * `$defs` names: the name each entry asks for, unless an earlier entry asks for it too — then
 * the first free `<name>_<n>` that no entry asks for (a type named `Helper_1` keeps its name).
 */
function nameDefs(defs: Map<object, { base: string }>): Map<object, string> {
  const asked = new Set([...defs.values()].map(d => d.base))
  const taken = new Set<string>()
  const names = new Map<object, string>()
  for (const [typeDef, { base }] of defs) {
    const name = uniqueName(base, n => taken.has(n) || (n !== base && asked.has(n)), '_')
    taken.add(name)
    names.set(typeDef, name)
  }
  return names
}

/**
 * The node carrying a type's own metadata: following references (a chained one through the
 * props it names) to the declaration that shares the type def — a reference also carries its
 * own annotations. `def` itself for the root; `undefined` when `def` is a use whose declaration
 * is unknown (no `ref`, e.g. a deserialized type): its metadata may be the use's own.
 */
function ownDef(
  def: TAtscriptAnnotatedType,
  root: TAtscriptAnnotatedType
): TAtscriptAnnotatedType | undefined {
  if (def === root) {
    return def
  }
  let own = def
  for (const seen = new Set<TAtscriptAnnotatedType>(); own !== root && own.ref && !seen.has(own);) {
    seen.add(own)
    const ref = own.ref.type()
    const target = isAnnotatedType(ref)
      ? propAtChain(ref, own.ref.field ? own.ref.field.split('.') : [])
      : undefined
    if (!isAnnotatedType(target) || target.type !== def.type) {
      break
    }
    own = target
  }
  return own === def && !def.ref ? undefined : own
}

/**
 * The non-primitive types without an id `root`'s tree holds in more than one place (by type
 * def), with the first node holding each and the prop it was found under (the `$defs` name it
 * asks for). Named objects are extracted anyway (their bodies counted once): for them,
 * `notes` has the {@link ENTRY_KEYS} all their uses agree on (the root's own for its type).
 */
function sharedDefs(root: TAtscriptAnnotatedType): {
  shared: Map<object, { count: number; first: TAtscriptAnnotatedType; key: string }>
  notes: Map<object, TMetadata>
} {
  const out = new Map<object, { count: number; first: TAtscriptAnnotatedType; key: string }>()
  const notes = new Map<object, TMetadata>()
  const walked = new Set<object>()
  /** The types being walked (a type met again among them is recursive: named so). */
  const walking = new Set<object>()
  /** Pending visits, last first (`leave`: a type's children are done). */
  const stack: Array<
    { node: TAtscriptAnnotatedType | undefined; key: string } | { leave: object }
  > = [{ node: root, key: 'Shared' }]
  for (let step = stack.pop(); step; step = stack.pop()) {
    if ('leave' in step) {
      walking.delete(step.leave)
      continue
    }
    const { node, key } = step
    const type = node?.type
    if (!node || !type || type.kind === '') {
      continue
    }
    if (!node.id && node !== root) {
      const known = out.get(type)
      if (known) {
        known.count++
        if (walking.has(type)) {
          known.key = 'Recursive'
        }
        continue
      }
      out.set(type, { count: 1, first: node, key })
    } else if (node.id && type.kind === 'object') {
      const agreed = notes.get(type)
      if (!agreed) {
        const own = ENTRY_KEYS.map(k => [k, node.metadata.get(k)] as const)
        notes.set(type, new Map(own.filter(([, v]) => v !== undefined)) as TMetadata)
      } else if (type !== root.type) {
        for (const k of ENTRY_KEYS) {
          if (agreed.get(k) !== node.metadata.get(k)) {
            agreed.delete(k)
          }
        }
      }
    }
    if (walked.has(type)) {
      continue
    }
    walked.add(type)
    walking.add(type)
    const children: Array<{ node: TAtscriptAnnotatedType; key: string }> = []
    if (type.kind === 'object') {
      for (const [k, prop] of (type as TAtscriptTypeObject<string>).props) {
        children.push({ node: prop, key: k })
      }
      for (const { def } of (type as TAtscriptTypeObject<string>).propsPatterns) {
        children.push({ node: def, key })
      }
    } else if (type.kind === 'array') {
      children.push({ node: (type as TAtscriptTypeArray).of, key })
    } else {
      for (const item of (type as TAtscriptTypeComplex).items) {
        children.push({ node: item, key })
      }
    }
    stack.push({ leave: type })
    for (let c = children.length - 1; c >= 0; c--) {
      stack.push(children[c])
    }
  }
  return { shared: out, notes }
}

/** A `forAnnotatedType` handler for kinds handled before it. */
function unreachable(): never {
  throw new Error('unreachable')
}

function withoutUniqueItems(meta: TMetadata): TMetadata {
  if (!meta.get('expect.array.uniqueItems')) {
    return meta
  }
  const copy = new Map(meta) as TMetadata
  copy.delete('expect.array.uniqueItems')
  return copy
}

/**
 * The `patternProperties` of an object's pattern props (`[/^k/]: T`): the validator checks a key
 * against them when the object declares no prop of that name, so each pattern excludes the
 * declared names (`^(?!(?:a|b)$)[\s\S]*?(?:pattern)`); a pattern written twice accepts what
 * either prop accepts. (A key matching several different patterns passes one of them in the
 * validator, all of them in JSON Schema: see the JSON Schema guide.)
 */
function patternProperties(
  patterns: Array<[RegExp, TJsonSchema]>,
  declared: string[]
): Record<string, TJsonSchema> {
  const exclude =
    declared.length > 0
      ? `^(?!(?:${declared.map(n => n.replaceAll(/[\\^$.*+?()[\]{}|/]/g, '\\$&')).join('|')})$)[\\s\\S]*?`
      : ''
  const out: Record<string, TJsonSchema> = {}
  for (const [regex, schema] of patterns) {
    const pattern = jsonSchemaPattern(regex.source, regex.flags)
    const key = exclude ? `${exclude}(?:${pattern})` : pattern
    const taken = out[key]
    out[key] = taken
      ? {
          anyOf: [
            ...(Object.keys(taken).length === 1 && taken.anyOf ? taken.anyOf : [taken]),
            schema,
          ],
        }
      : schema
  }
  return out
}

/** Whether `schema` accepts `null` as it is (`{}`, a `null` type or value, a union with one). */
function acceptsNull(schema: TJsonSchema, refs: WeakSet<TJsonSchema>): boolean {
  if (refs.has(schema)) {
    // (a `$ref`, filled in later: what it refers to is a named object or a recursive type)
    return false
  }
  if (Object.keys(schema).length === 0) {
    return true
  }
  if ('const' in schema) {
    return schema.const === null
  }
  if (schema.enum) {
    return schema.enum.includes(null)
  }
  if (schema.type !== undefined) {
    return schema.type === 'null' || (Array.isArray(schema.type) && schema.type.includes('null'))
  }
  return Array.isArray(schema.anyOf) && schema.anyOf.some(s => acceptsNull(s, refs))
}

/** `a` and `b` carry the same schema constraints. */
function sameConstraints(a: TAtscriptAnnotatedType, b: TAtscriptAnnotatedType): boolean {
  return (
    a.metadata === b.metadata ||
    VALIDATOR_KEYS.every(key => {
      const x = a.metadata.get(key)
      const y = b.metadata.get(key)
      return x === y || JSON.stringify(x) === JSON.stringify(y)
    })
  )
}

type TMetadata = TAtscriptAnnotatedType['metadata']

/**
 * `@expect.minLength` / `maxLength` → `minItems` / `maxItems` on an array schema, and
 * `@expect.array.uniqueItems` → `uniqueItems` unless the items are objects with
 * `@expect.array.key` props (unique by those props: JSON Schema compares whole items).
 */
function applyArrayConstraints(
  schema: TJsonSchema,
  meta: TMetadata,
  of?: TAtscriptAnnotatedType
): void {
  if (meta.get('expect.array.uniqueItems') && arrayKeyProps(of).length === 0) {
    schema.uniqueItems = true
  }
  const minLength = meta.get('expect.minLength')
  if (minLength !== undefined) {
    schema.minItems = boundOf(minLength, 'length')
  }
  const maxLength = meta.get('expect.maxLength')
  if (maxLength !== undefined) {
    schema.maxItems = boundOf(maxLength, 'length')
  }
}

/**
 * `@expect.minKeys` / `maxKeys` → `minProperties` / `maxProperties` (they constrain objects
 * only, so they also sit on a union's schema as they are).
 */
function applyKeyCounts(schema: TJsonSchema, meta: TMetadata): void {
  const minKeys = meta.get('expect.minKeys')
  if (minKeys !== undefined) {
    schema.minProperties = boundOf(minKeys, 'count')
  }
  const maxKeys = meta.get('expect.maxKeys')
  if (maxKeys !== undefined) {
    schema.maxProperties = boundOf(maxKeys, 'count')
  }
}

/**
 * The title and description of a type: `@meta.label`, and `@meta.description`, the text of
 * `describe` and the lines of {@link literalLines} below each other.
 */
function notesOf(
  def: TAtscriptAnnotatedType,
  annotations: boolean,
  describe: TJsonSchemaOptions['describe']
): { title?: string; description?: string } {
  const text = describe?.(def)
  if (!annotations || metaEmpty(def.metadata)) {
    return { description: text || undefined }
  }
  const description = def.metadata.get('meta.description')
  const lines = [text, ...literalLines(def.metadata)].filter(Boolean)
  return {
    title: def.metadata.get('meta.label'),
    description:
      lines.length > 0 ? [description, ...lines].filter(Boolean).join('\n') : description,
  }
}

/**
 * A line per value that `@ui.literalLabel` (of the UI plugin) describes:
 * `receipt: Receipt. Already paid.` The entries of the type come first in the metadata, then
 * those of the field: they win per value, a description left out stays the type's.
 */
function literalLines(meta: TMetadata): string[] {
  const entries = meta.get('ui.literalLabel') as
    | Array<{ value: string; label: string; description?: string }>
    | undefined
  const lines = new Map<string, { label: string; description?: string }>()
  for (const { value, label, description } of entries ?? []) {
    lines.set(value, { label, description: description ?? lines.get(value)?.description })
  }
  return [...lines]
    .filter(([, { description }]) => description)
    .map(([value, { label, description }]) => `${value}: ${label}. ${description}`)
}

/**
 * The `{ type, enum }` schema of a union whose members are all literals (`const`, a nested
 * union of literals' `enum`, or `null`), at least one of them not `null`; `undefined` for any
 * other union (a member with other keywords — a title, a constraint — keeps the `anyOf`).
 */
function enumOf(members: TJsonSchema[], refs: WeakSet<TJsonSchema>): TJsonSchema | undefined {
  const values: unknown[] = []
  const types: string[] = []
  let literal = false
  for (const member of members) {
    if (refs.has(member)) {
      return undefined
    }
    const keys = Object.keys(member)
    let memberValues: unknown[]
    if ('const' in member && keys.every(k => k === 'const' || k === 'type')) {
      memberValues = [member.const]
      literal = true
    } else if (Array.isArray(member.enum) && keys.every(k => k === 'enum' || k === 'type')) {
      memberValues = member.enum
      literal = true
    } else if (member.type === 'null' && keys.length === 1) {
      memberValues = [null]
    } else {
      return undefined
    }
    for (const value of memberValues) {
      if (!values.includes(value)) {
        values.push(value)
      }
    }
    for (const t of [member.type ?? []].flat() as string[]) {
      if (!types.includes(t)) {
        types.push(t)
      }
    }
  }
  if (!literal) {
    return undefined
  }
  const schema: TJsonSchema = {}
  if (types.length > 0) {
    schema.type = types.length === 1 ? types[0] : types
  }
  schema.enum = values
  return schema
}

/** String / number constraints on a scalar schema whose `type` is already set. */
function applyScalarConstraints(schema: TJsonSchema, meta: TMetadata): void {
  if (schema.type === 'number' && meta.get('expect.int')) {
    schema.type = 'integer'
  }
  if (schema.type === 'string') {
    if (meta.get('meta.required')) {
      schema.minLength = 1
    }
    const minLength = meta.get('expect.minLength')
    if (minLength !== undefined) {
      schema.minLength = boundOf(minLength, 'length')
    }
    const maxLength = meta.get('expect.maxLength')
    if (maxLength !== undefined) {
      schema.maxLength = boundOf(maxLength, 'length')
    }
    const patterns = (
      (meta.get('expect.pattern') as Array<{ pattern: string; flags?: string }> | undefined) ?? []
    ).map(p => jsonSchemaPattern(p.pattern, p.flags))
    if (meta.get('meta.required')) {
      // (the validator wants a character other than whitespace)
      patterns.push('\\S')
    }
    if (schema.pattern !== undefined) {
      // (a decimal's / long's format)
      patterns.unshift(schema.pattern)
      delete schema.pattern
    }
    if (patterns.length === 1 && !schema.allOf) {
      schema.pattern = patterns[0]
    } else if (patterns.length > 0) {
      schema.allOf = (schema.allOf || []).concat(patterns.map(pattern => ({ pattern })))
    }
  }
  if (schema.type === 'boolean' && meta.get('meta.required')) {
    // (the validator wants `true`)
    schema.const = true
  }
  if (schema.type === 'number' || schema.type === 'integer') {
    const min = meta.get('expect.min')
    if (min !== undefined) {
      schema.minimum = boundOf(min, 'minValue')
    }
    const max = meta.get('expect.max')
    if (max !== undefined) {
      schema.maximum = boundOf(max, 'maxValue')
    }
    const exMin = meta.get('expect.exclusiveMin')
    if (exMin !== undefined) {
      schema.exclusiveMinimum = boundOf(exMin, 'exclusiveMinValue')
    }
    const exMax = meta.get('expect.exclusiveMax')
    if (exMax !== undefined) {
      schema.exclusiveMaximum = boundOf(exMax, 'exclusiveMaxValue')
    }
  }
}

const LOWER_BOUNDS = new Set(['minimum', 'exclusiveMinimum', 'minLength', 'minItems'])
const UPPER_BOUNDS = new Set(['maximum', 'exclusiveMaximum', 'maxLength', 'maxItems'])

/**
 * Puts union-level constraints onto the matching `anyOf` members (numbers, strings,
 * arrays; nested `anyOf` members recursively). When a member already has the same
 * bound, the stricter one wins; patterns accumulate.
 */
function applyUnionConstraints(
  members: TJsonSchema[],
  meta: TMetadata,
  /** the member types (`members[i]` built from `types[i]`), when known */
  types?: TAtscriptAnnotatedType[]
): void {
  for (const [i, member] of members.entries()) {
    const memberType = types?.[i]
    if (Array.isArray(member.anyOf)) {
      applyUnionConstraints(
        member.anyOf,
        meta,
        memberType?.type.kind === 'union' ? memberType.type.items : undefined
      )
      continue
    }
    // A literal member is exempt, as in the validator: its value is fixed (a union of
    // literals, `enums`, too).
    if (member.const !== undefined || member.enum !== undefined) {
      continue
    }
    const type = member.type
    const extra: TJsonSchema = { type }
    if (type === 'array') {
      // (`uniqueItems` only when the item type is known: unique by key props otherwise)
      const of = memberType?.type.kind === 'array' ? memberType.type.of : undefined
      applyArrayConstraints(extra, of ? meta : withoutUniqueItems(meta), of)
    } else if (type === 'string' || type === 'number' || type === 'integer') {
      applyScalarConstraints(extra, meta)
    } else {
      continue
    }
    if (extra.type === 'integer') {
      member.type = 'integer'
    }
    for (const [key, value] of Object.entries(extra)) {
      if (key === 'type') {
        continue
      }
      if (key === 'pattern' || key === 'allOf') {
        const patterns = key === 'pattern' ? [{ pattern: value }] : (value as TJsonSchema[])
        if (member.pattern === undefined && key === 'pattern' && !member.allOf) {
          member.pattern = value
        } else {
          member.allOf = (member.allOf || []).concat(patterns)
        }
      } else if (member[key] === undefined) {
        member[key] = value
      } else if (LOWER_BOUNDS.has(key)) {
        member[key] = Math.max(member[key], value)
      } else if (UPPER_BOUNDS.has(key)) {
        member[key] = Math.min(member[key], value)
      }
    }
  }
}

/**
 * Converts a JSON Schema object into a {@link TAtscriptAnnotatedType}.
 *
 * This is the inverse of {@link buildJsonSchema}. A round-trip
 * `buildJsonSchema(fromJsonSchema(schema))` preserves structure and constraints.
 *
 * Supports the JSON Schema subset produced by `buildJsonSchema` plus
 * common extensions like `oneOf` (treated as union) and `enum` (union of literals). A `$ref`
 * that leads back to itself with no object or array in between throws.
 *
 * @example
 * ```ts
 * import { fromJsonSchema } from '@atscript/typescript'
 *
 * const type = fromJsonSchema({ type: 'object', properties: { name: { type: 'string' } }, required: ['name'] })
 * type.validator().validate({ name: 'Alice' }) // passes
 * ```
 *
 * @param schema - A JSON Schema object.
 * @returns An annotated type with full validator support.
 */
export function fromJsonSchema(schema: TJsonSchema): TAtscriptAnnotatedType {
  const defsSource = schema.$defs || schema.definitions || {}
  const resolved = new Map<string, TAtscriptAnnotatedType>()
  /** The references being resolved with no object or array between them and the current schema. */
  let direct = new Set<string>()
  /** {@link convert} of a schema below an object or an array: a value may recurse through it. */
  const convertBelow = (s: TJsonSchema): TAtscriptAnnotatedType => {
    const outer = direct
    direct = new Set()
    const type = convert(s)
    direct = outer
    return type
  }

  /** A node of its own over `type` (a `$ref`'s, perhaps not filled yet), for one use of it. */
  const useOf = (type: TAtscriptAnnotatedType): TAnnotatedTypeHandle =>
    defineAnnotatedType().type(type).over([type])

  /** `title` → `@meta.label`, `description` → `@meta.description` (not on a shared `$ref`). */
  const convert = (s: TJsonSchema): TAtscriptAnnotatedType => {
    const type = convertNode(s)
    if (s && !s.$ref) {
      for (const [key, keyword] of ANNOTATION_KEYWORDS) {
        if (typeof s[keyword] === 'string') {
          annotate(type.metadata, key, s[keyword])
        }
      }
    }
    return type
  }

  const convertNode = (s: TJsonSchema): TAtscriptAnnotatedType => {
    if (!s || Object.keys(s).length === 0) {
      return defineAnnotatedType().designType('any').$type
    }

    if (s.$ref) {
      const refName = s.$ref.replace(/^#\/(\$defs|definitions)\//, '')
      if (direct.has(refName)) {
        throw new Error(`Circular $ref: ${s.$ref}`)
      }
      const known = resolved.get(refName)
      if (known) {
        return known
      }
      const source = defsSource[refName] as TJsonSchema | undefined
      if (!source) {
        throw new Error(`Unresolvable $ref: ${s.$ref}`)
      }
      direct.add(refName)
      let type: TAtscriptAnnotatedType
      if (source.$ref) {
        // (another name of the definition it refers to)
        type = convert(source)
        resolved.set(refName, type)
      } else {
        // The node the references below it (a recursive type) hold: filled in place.
        const node = defineAnnotatedType()
        type = node.$type
        resolved.set(refName, type)
        const built = convert(source)
        Object.assign(type.type, built.type)
        node.copyMetadata(built.metadata)
      }
      direct.delete(refName)
      return type
    }

    if (s.not && Object.keys(s.not).length === 0) {
      return defineAnnotatedType().designType('never').tags('never').$type
    }

    if ('const' in s) {
      const val = s.const
      const dt = val === null ? 'null' : (typeof val as TAtscriptTypeFinal['designType'])
      return defineAnnotatedType().designType(dt).value(val).$type
    }

    if (s.enum) {
      const handle = defineAnnotatedType('union')
      for (const val of s.enum) {
        const dt = val === null ? 'null' : (typeof val as TAtscriptTypeFinal['designType'])
        handle.item(defineAnnotatedType().designType(dt).value(val).$type)
      }
      return handle.$type
    }

    if (s.anyOf) {
      const handle = defineAnnotatedType('union')
      for (const item of s.anyOf) {
        handle.item(convert(item))
      }
      annotateKeyCounts(handle, s)
      return handle.$type
    }

    if (s.oneOf) {
      const handle = defineAnnotatedType('union')
      for (const item of s.oneOf) {
        handle.item(convert(item))
      }
      annotateKeyCounts(handle, s)
      return handle.$type
    }

    const keyCounts = s.minProperties !== undefined || s.maxProperties !== undefined
    if (keyCounts && s.allOf?.length === 1 && !s.type) {
      // (a use of a `$defs` entry with key counts of its own, as `buildJsonSchema` writes it)
      const handle = useOf(convert(s.allOf[0]))
      annotateKeyCounts(handle, s)
      return handle.$type
    }

    if (s.allOf && !s.type) {
      const handle = defineAnnotatedType('intersection')
      for (const item of s.allOf) {
        handle.item(convert(item))
      }
      return handle.$type
    }

    if (Array.isArray(s.type)) {
      const handle = defineAnnotatedType('union')
      for (const t of s.type) {
        handle.item(convert({ ...s, type: t, title: undefined, description: undefined }))
      }
      return handle.$type
    }

    if (s.type === 'object') {
      const handle = defineAnnotatedType('object')
      const required = new Set<string>(s.required || [])
      if (s.properties) {
        for (const [key, propSchema] of Object.entries(s.properties)) {
          const optional = !required.has(key)
          const propType = convertBelow(
            optional ? withoutNullType(propSchema as TJsonSchema) : (propSchema as TJsonSchema)
          )
          // (a `$ref`'s node is shared: optional is this use of it only)
          const shared = optional && (propSchema as TJsonSchema).$ref
          const node = shared ? useOf(propType).$type : propType
          if (optional) {
            node.optional = true
          }
          handle.prop(key, node)
        }
      }
      for (const [pattern, propSchema] of Object.entries(s.patternProperties ?? {})) {
        handle.propPattern(compilePattern(pattern), convertBelow(propSchema as TJsonSchema))
      }
      annotateKeyCounts(handle, s)
      return handle.$type
    }

    if (s.type === 'array') {
      if (Array.isArray(s.items)) {
        const handle = defineAnnotatedType('tuple')
        for (const item of s.items) {
          handle.item(convertBelow(item))
        }
        return handle.$type
      }
      const itemType = s.items
        ? convertBelow(s.items)
        : defineAnnotatedType().designType('any').$type
      const handle = defineAnnotatedType('array').of(itemType)
      if (typeof s.minItems === 'number') {
        handle.annotate('expect.minLength', { length: s.minItems })
      }
      if (typeof s.maxItems === 'number') {
        handle.annotate('expect.maxLength', { length: s.maxItems })
      }
      if (s.uniqueItems === true) {
        handle.annotate('expect.array.uniqueItems', true)
      }
      return handle.$type
    }

    if (s.type === 'string') {
      const handle = defineAnnotatedType().designType('string').tags('string')
      if (typeof s.minLength === 'number') {
        handle.annotate('expect.minLength', { length: s.minLength })
      }
      if (typeof s.maxLength === 'number') {
        handle.annotate('expect.maxLength', { length: s.maxLength })
      }
      if (s.pattern) {
        handle.annotate('expect.pattern', { pattern: s.pattern }, true)
      }
      if (s.allOf) {
        for (const item of s.allOf) {
          if (item.pattern) {
            handle.annotate('expect.pattern', { pattern: item.pattern }, true)
          }
        }
      }
      return handle.$type
    }

    if (s.type === 'integer') {
      const handle = defineAnnotatedType().designType('number').tags('number')
      handle.annotate('expect.int', true)
      annotateNumberBounds(handle, s)
      return handle.$type
    }

    if (s.type === 'number') {
      const handle = defineAnnotatedType().designType('number').tags('number')
      annotateNumberBounds(handle, s)
      return handle.$type
    }

    if (s.type === 'boolean') {
      return defineAnnotatedType().designType('boolean').tags('boolean').$type
    }

    if (s.type === 'null') {
      return defineAnnotatedType().designType('null').tags('null').$type
    }

    return defineAnnotatedType().designType('any').$type
  }

  return convert(schema)
}

/** A JSON Schema pattern as a regex (compiled with `u`, like ajv; without when it must). */
function compilePattern(pattern: string): RegExp {
  try {
    return new RegExp(pattern, 'u')
  } catch {
    return new RegExp(pattern)
  }
}

/**
 * An optional prop's schema without the `null` its `type` lists (`buildJsonSchema` adds it: an
 * optional prop passes `null`), so the prop round-trips as `p?: T`.
 */
function withoutNullType(s: TJsonSchema): TJsonSchema {
  if (!Array.isArray(s.type) || !s.type.includes('null') || s.type.length < 2) {
    return s
  }
  const types = s.type.filter((t: string) => t !== 'null')
  return { ...s, type: types.length === 1 ? types[0] : types }
}

/** Maps `minProperties` / `maxProperties` onto `@expect.minKeys` / `maxKeys`. */
function annotateKeyCounts(handle: TAnnotatedTypeHandle, s: TJsonSchema): void {
  if (typeof s.minProperties === 'number') {
    handle.annotate('expect.minKeys', { count: s.minProperties })
  }
  if (typeof s.maxProperties === 'number') {
    handle.annotate('expect.maxKeys', { count: s.maxProperties })
  }
}

/**
 * Maps `minimum` / `maximum` / `exclusiveMinimum` / `exclusiveMaximum` onto
 * `@expect.min` / `max` / `exclusiveMin` / `exclusiveMax`. Also reads the draft-4 form,
 * where `exclusiveMinimum: true` makes `minimum` exclusive.
 */
function annotateNumberBounds(handle: TAnnotatedTypeHandle, s: TJsonSchema): void {
  if (typeof s.minimum === 'number') {
    if (s.exclusiveMinimum === true) {
      handle.annotate('expect.exclusiveMin', { exclusiveMinValue: s.minimum })
    } else {
      handle.annotate('expect.min', { minValue: s.minimum })
    }
  }
  if (typeof s.maximum === 'number') {
    if (s.exclusiveMaximum === true) {
      handle.annotate('expect.exclusiveMax', { exclusiveMaxValue: s.maximum })
    } else {
      handle.annotate('expect.max', { maxValue: s.maximum })
    }
  }
  if (typeof s.exclusiveMinimum === 'number') {
    handle.annotate('expect.exclusiveMin', { exclusiveMinValue: s.exclusiveMinimum })
  }
  if (typeof s.exclusiveMaximum === 'number') {
    handle.annotate('expect.exclusiveMax', { exclusiveMaxValue: s.exclusiveMaximum })
  }
}

/**
 * Merges multiple annotated types into a combined schema map with shared `$defs`.
 *
 * Each type must have an `id`. The returned `schemas` object contains individual
 * schemas keyed by type id, and `$defs` contains all shared type definitions
 * deduplicated across schemas: a definition equal to one already merged (the same schema,
 * its references leading to equal definitions) is shared; a different one asking for a name
 * already taken (two types named alike) gets the next free `<name>_<n>`, and the references
 * to it are renamed.
 *
 * @param types - Array of annotated types, each with an `id`.
 * @param opts - {@link TJsonSchemaOptions}, for every schema.
 * @returns An object with `schemas` (keyed by id) and shared `$defs`.
 */
export function mergeJsonSchemas(
  types: TAtscriptAnnotatedType[],
  opts?: TJsonSchemaOptions
): {
  schemas: Record<string, TJsonSchema>
  $defs: Record<string, TJsonSchema>
} {
  const mergedDefs: Record<string, TJsonSchema> = {}
  const schemas: Record<string, TJsonSchema> = {}

  for (const type of types) {
    const name = type.id
    if (!name) {
      throw new Error('mergeJsonSchemas: all types must have an id')
    }
    const { $defs: defs, ...schema } = buildJsonSchema(type, opts)
    if (!defs) {
      schemas[name] = schema
      continue
    }
    const local = defs as Record<string, TJsonSchema>
    /** The merged name of each of this schema's `$defs` entries. */
    const renamed = new Map<string, string>()
    for (const defName of Object.keys(local)) {
      const family = defName.replace(/_\d+$/, '')
      const same = Object.keys(mergedDefs).find(
        merged =>
          merged.replace(/_\d+$/, '') === family &&
          sameSchema(local[defName], local, mergedDefs[merged], mergedDefs, new Set())
      )
      renamed.set(
        defName,
        same ??
          (defName in mergedDefs || [...renamed.values()].includes(defName)
            ? uniqueName(family, n => n in mergedDefs || [...renamed.values()].includes(n), '_')
            : defName)
      )
    }
    for (const [defName, merged] of renamed) {
      if (!(merged in mergedDefs)) {
        mergedDefs[merged] = renameRefs(local[defName], renamed)
      }
    }
    schemas[name] = renameRefs(schema, renamed)
  }

  return { schemas, $defs: mergedDefs }
}

const DEF_REF = /^#\/\$defs\/(.+)$/

/** The `$defs` entry a reference string names (`#/$defs/<name>`), if it is one. */
function defRef(value: unknown): string | undefined {
  return typeof value === 'string' ? DEF_REF.exec(value)?.[1] : undefined
}

/**
 * What a value of a schema is: a schema (or any other value), a discriminator, its mapping, or a
 * reference (`$ref`, a mapping value).
 */
type TSchemaPart = 'schema' | 'discriminator' | 'mapping' | 'ref'

/** What `holder[key]` is, `holder` being a `part`. */
function partOf(part: TSchemaPart, key: string): TSchemaPart {
  if (part === 'mapping' || key === '$ref') {
    return 'ref'
  }
  if (part === 'discriminator' && key === 'mapping') {
    return 'mapping'
  }
  return key === 'discriminator' ? 'discriminator' : 'schema'
}

/**
 * Whether `a` (in a schema with `$defs` `defsA`) and `b` (with `defsB`) are the same schema:
 * equal, their references (`$ref`, discriminator mappings) leading to the same schemas.
 * `assumed`: the pairs of entries being compared (a recursive one is the same unless shown
 * otherwise).
 */
function sameSchema(
  a: unknown,
  defsA: Record<string, TJsonSchema>,
  b: unknown,
  defsB: Record<string, TJsonSchema>,
  assumed: Set<string>,
  part: TSchemaPart = 'schema'
): boolean {
  const refA = part === 'ref' ? defRef(a) : undefined
  const refB = part === 'ref' ? defRef(b) : undefined
  if (refA !== undefined || refB !== undefined) {
    if (refA === undefined || refB === undefined) {
      return false
    }
    const pair = `${refA}\u0000${refB}`
    if (assumed.has(pair)) {
      return true
    }
    assumed.add(pair)
    return sameSchema(defsA[refA], defsA, defsB[refB], defsB, assumed)
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, i) => sameSchema(item, defsA, b[i], defsB, assumed))
    )
  }
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    return a === b
  }
  const keysA = Object.keys(a)
  return (
    keysA.length === Object.keys(b).length &&
    keysA.every(
      key =>
        Object.hasOwn(b, key) &&
        sameSchema(
          (a as Record<string, unknown>)[key],
          defsA,
          (b as Record<string, unknown>)[key],
          defsB,
          assumed,
          partOf(part, key)
        )
    )
  )
}

/** `schema` with its references to `$defs` entries renamed by `renamed` (a copy). */
function renameRefs<T>(schema: T, renamed: Map<string, string>, part: TSchemaPart = 'schema'): T {
  const target = part === 'ref' ? defRef(schema) : undefined
  if (target !== undefined) {
    return `#/$defs/${renamed.get(target) ?? target}` as T
  }
  if (Array.isArray(schema)) {
    return schema.map(item => renameRefs(item, renamed)) as T
  }
  if (!schema || typeof schema !== 'object') {
    return schema
  }
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(schema)) {
    out[key] = renameRefs(value, renamed, partOf(part, key))
  }
  return out as T
}
