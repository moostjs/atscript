# Runtime

What the generated `.as.js` exports at runtime, and how consumers use it.

All APIs live in `@atscript/typescript/utils`. The main entry `@atscript/typescript` is build-time (`tsPlugin`, `withLoadCheck`; contains the compiler): never import it in app code.

## Contents

- [`TAtscriptAnnotatedType`](#tatscriptannotatedtype) — core shape
- [Runtime vs serialized form](#runtime-vs-serialized-form)
- [`defineAnnotatedType`](#defineannotatedtype) — builder used by generated code
- [`TAtscriptDataType<T>`](#tatscriptdatatypet) — extract TS data shape
- [`forAnnotatedType`](#forannotatedtype) — kind-dispatched walker
- [`serializeAnnotatedType` / `deserializeAnnotatedType`](#serializeannotatedtype--deserializeannotatedtype) — JSON round-trip, `SERIALIZE_VERSION`, `refDepth` shallow FK targets, annotation filtering
- [`createDataFromAnnotatedType`](#createdatafromannotatedtype) — build empty/default/example data objects from a type
- [Metadata access](#metadata-access) — typed `metadata.get(...)` via `AtscriptMetadata`; [layers + runtime writes](#metadata-layers--runtime-writes) (`metadata.set` is local, `delete` own-only, arrays read may be stored or shared: never mutate; same field? `isSameProp`, not `===`)
- [What `.as.js` exports](#what-asjs-exports)

## `TAtscriptAnnotatedType`

Every generated `.as` export conforms to this shape (type importable from `@atscript/typescript/utils`):

| Field                                | Use                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `__is_atscript_annotated_type: true` | Brand — what `isAnnotatedType()` checks                                                                                                                                                                                                                                                                                                                       |
| `type`                               | Type tree node — dispatch on `type.kind` (see below)                                                                                                                                                                                                                                                                                                          |
| `metadata`                           | Typed `Map` — `metadata.get('meta.label')` returns the type declared in global `AtscriptMetadata` (see [codegen.md](codegen.md))                                                                                                                                                                                                                              |
| `id?`                                | Stable type name; used by `buildJsonSchema()` for `$defs`/`$ref`                                                                                                                                                                                                                                                                                              |
| `optional?`                          | Set when the node is an optional object prop                                                                                                                                                                                                                                                                                                                  |
| `ref?`                               | Present only when authored as a reference to another type: `{ type, field }` — `type` is a **lazy function** resolving the target; `field` is a dot-joined chain into it, or `''` for a plain ref (`customer: Customer`, `@meta.x '…' type X = Y`, `annotate Y as X`). A bare `type X = Y` IS `Y` (same object). Set for same-file and imported targets alike |
| `validator(opts?)`                   | Constructs `new Validator(this, opts)`. **Not cached.**                                                                                                                                                                                                                                                                                                       |

- `type.kind` is one of `'' | 'object' | 'array' | 'union' | 'intersection' | 'tuple'`. There is **no `'ref'` kind at runtime** — refs are carried via the sibling `ref?` field. `'$ref'` only appears in the _serialized_ form.
- `'' (final)` — primitive/literal node. Has `designType` (`'string'`, `'number'`, `'boolean'`, `'decimal'`, `'long'`, `'null'`, `'undefined'`, `'never'`, `'phantom'`, `'any'` = `unknown`), optional `value`, `tags`.
- `'object'` — has `props: Map<string, TAtscriptAnnotatedType>`, `propsPatterns`, `tags`.
- `'array'` — has `of: TAtscriptAnnotatedType`, `tags`.
- `'union' | 'intersection' | 'tuple'` — has `items: TAtscriptAnnotatedType[]`, `tags`.

## Runtime vs serialized form

| Concept             | Runtime                                   | Serialized                                                                                           |
| ------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Ref to another type | `ref: { type: () => Target; field: '…' }` | `type: { kind: '$ref', id: 'Target' }` (also `ref` shallow target form when `refDepth` ends in `.5`) |
| Primitive node      | `type.kind = ''`                          | `type.kind = ''`                                                                                     |
| Object node         | `type.kind = 'object'`, `props: Map`      | `type.kind = 'object'`, `props: Record`                                                              |

## `defineAnnotatedType`

Builder used by generated code. Returns a handle (not the annotated type directly) — read `.\$type`:

```ts
import { defineAnnotatedType as $ } from '@atscript/typescript/utils'

const _User = $('object', class User {})
  .id('User')
  .prop('id', $().designType('string').annotate('meta.id', true).$type)
  .prop('name', $().designType('string').annotate('meta.label', 'Full name').$type)
  .annotate('meta.label', 'User')

export const User = _User.$type
```

Subtleties:

- `$('object', Class)` **resets** the node. Never reuse a handle across declarations.
- `.ref(Target)` / `.ref(Target, ['field'])` makes a reference node (structure from `Target`, metadata reading through it). Generated `.as` modules call the runtime of the version that generated them: rebuild packages shipping generated `.as` code with the `@atscript/typescript` version you use.

Prefer `.as` fixtures compiled via `prepareFixtures()` over hand-written `$()` chains in tests — hand-written builders are fragile. It recompiles `.as.js` + `.as.d.ts` next to the source on every run but **writes only files whose content changed** (up-to-date artifacts keep their mtime — no watch-mode churn, no cache busting). Gitignore `*.as.js` / `*.as.d.ts` and let it regenerate.

## `TAtscriptDataType<T>`

Extracts TS data shape from a generated type:

```ts
import type { TAtscriptDataType } from '@atscript/typescript/utils'

import { User } from './user.as'

type UserData = TAtscriptDataType<typeof User>
// ⇒ { id: string; name: string; … }
```

## `forAnnotatedType`

Kind-dispatched walker. Each handler receives the full `TAtscriptAnnotatedType` node — access the structural body via `node.type`.

```ts
import { forAnnotatedType } from '@atscript/typescript/utils'

forAnnotatedType(User, {
  object(node) {
    for (const [name, child] of node.type.props) {
      /* … */
    }
  },
  array(node) {
    /* node.type.of */
  },
  union(node) {
    /* node.type.items */
  },
  intersection(node) {
    /* node.type.items */
  },
  tuple(node) {
    /* node.type.items */
  },
  final(node) {
    /* primitive — node.type.designType, node.type.value, node.type.tags */
  },
  phantom(node) {
    /* optional — diverts phantoms away from final */
  },
})
```

Use for custom traversals (serializers, schema exporters, form generators). Don't reimplement kind-dispatch manually. It handles ONE node; recurse yourself and stop at types containing themselves.

Every field at any depth → `flattenAnnotatedType(T, { excludePhantomTypes?, stopAt?(path, type), onField? })`: `Map<path, node>` (`''` = the type itself, list items without index: `lines.product`; union members' fields merged per path).

## `serializeAnnotatedType` / `deserializeAnnotatedType`

Round-trip a runtime type tree as JSON. Ship types to the browser without codegen, cache compiled metadata, share cross-process.

```ts
import {
  serializeAnnotatedType,
  deserializeAnnotatedType,
  SERIALIZE_VERSION,
} from '@atscript/typescript/utils'

const json = serializeAnnotatedType(User)
// json.$v === SERIALIZE_VERSION
const restored = deserializeAnnotatedType(json)
```

### `SERIALIZE_VERSION`

Bumped when the serialized JSON shape changes. `deserializeAnnotatedType` throws `Unsupported serialized type version` on a mismatch — regenerate + reship; don't store the JSON for long.

### `refDepth` — shallow FK targets

`serializeAnnotatedType(type, { refDepth })`:

- `0` (default) — refs stripped.
- `1` — immediate refs serialized; refs inside referenced types stripped.
- `2+` — deeper expansion.
- **`.5`** — emits `TSerializedShallowRefTarget` (`{ id, metadata }`) at that level instead of the full structural body. Client gets the target's identity without its field tree (useful for FK value-help dropdowns).

```ts
// Order.customerId → Customer. Client gets { id: 'Customer', metadata: {...} }.
serializeAnnotatedType(Order, { refDepth: 0.5 })
```

Self-referential FKs handled via the serialized `kind: '$ref'` node.

**Refs inside annotation values.** A type reference in an annotation value (`ref` argument getter, class, or `{ type, field }` query field ref) serializes as a shallow target: `{ id }` at `refDepth` 0, `{ id, metadata }` when `refDepth > 0`; refs inside that `metadata` are `{ id }` only (no cycles). Plain objects/arrays recurse, other values pass through.

**Repeated named types and `own`.** A named type serializes in full once; later uses are `type: { kind: '$ref', id }`. A later use that carries something of its own — different prop-level `metadata`, `optional`, or FK `ref` (another target type/field, e.g. `customerCode: Customer.code` vs `supplierCode: Supplier.code` sharing alias `Code`) — gets `type: { kind: '$ref', id, own: true }` plus its own `metadata`, `optional` and, when `refDepth > 0`, its use-site `ref`; `deserializeAnnotatedType` builds a separate node over the shared type with that `.ref`. Annotation values compare structurally, type-reference values (`@x Country`) by the type they resolve to (different targets => `own`, same target => collapse), other functions/instances by reference. Uses adding nothing stay `{ kind: '$ref', id }` with empty `metadata` and restore to the same node. `processAnnotation` runs only for the first use and `own` entries. Cyclic plain objects in annotation values serialize the repeat as `'[Circular]'`; BigInt is tolerated. Distinct types sharing an `id` (same name, different modules) never collapse: each further one is serialized in full under a unique payload `id` (`Name@1`, `Name@2`, …) plus `origId: 'Name'`, and its `$ref` uses that payload id; `deserializeAnnotatedType` restores `origId` as the type's `id`. Code walking the serialized form by `id` sees distinct ids per distinct type. A self-reaching reference without an id (`interface T { d?: { x?: T.d } }`) gets a payload `id` (`Recursive`, `Recursive@1`, …) with `anon: true` (restored without an id), so its repeat is a `$ref`; so is any other id-less type the tree holds in several places (types refer to each other's nodes: a prop inherited through `extends` / an intersection, `T.a` used twice). A deserialized type is a snapshot: later changes to the source types (blocks loaded later, metadata edits) do not reach it. `buildJsonSchema()` likewise extracts such a repeated id-less type into `$defs` once (named after its prop, `Recursive` when it reaches itself).

### Annotation filtering

```ts
// Strip by name:
serializeAnnotatedType(Product, {
  ignoreAnnotations: ['db.table', 'db.mongo.collection'],
})

// Transform via callback:
serializeAnnotatedType(Product, {
  processAnnotation({ key, value, path, kind }) {
    if (key.startsWith('meta.') || key.startsWith('expect.') || key.startsWith('ui.')) {
      return { key, value }
    }
    // return undefined to strip
  },
})
```

Callback args: `key`, `value`, `path: string[]`, `kind` (type kind at node).

Per-node overrides (add / replace / remove, without mutating runtime metadata):

```ts
serializeAnnotatedType(Product, {
  annotationOverrides: type =>
    type === Product
      ? { 'db.http.path': '/api/products', 'meta.description': undefined }
      : undefined,
})
```

Called with the owning node for every serialized metadata block (root, props, items, full ref bodies, shallow ref targets, annotation-value targets; not collapsed `$ref` uses). `undefined` value removes the key. Applied before `ignoreAnnotations` / `processAnnotation`, which still filter the result. Keep it a pure function of the node.

## Metadata access

```ts
import { User } from './user.as'

const label = User.metadata.get('meta.label') // string | undefined (via AtscriptMetadata)
const isId = User.type.props.get('id')?.metadata.get('meta.id') // true on a @meta.id prop

forAnnotatedType(User, {
  object(node) {
    for (const [name, child] of node.type.props) {
      const childLabel = child.metadata.get('meta.label')
    }
  },
})
```

Never cast `metadata.get(...)` to `any`. If the type is wrong/missing, `atscript.d.ts` is stale — see [codegen.md](codegen.md#atscriptdts).

### Metadata layers + runtime writes

A node's metadata = own values + bases it reads through (reference → target, path override → overridden prop, merged prop → each member's prop, `as` copy → `T`). Docs: https://atscript.dev/plugin-development/runtime-metadata

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L1  | `get` = own value, else first base having it (later merge member first). `append` keys (per spec, core + plugins — raw writes included) = bases' values first (lowest priority first), then own.                                                                                                                                                                                                                                                                                                                                                     |
| L2  | Iteration / `size` / `has` = effective entries, each key once, own keys first.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| L3  | Shared nodes: bare alias IS its target; inherited prop IS the parent's (a write through `Child` changes `Parent` + siblings); prop one merge member has IS that member's; `p?: T` is its own thin node over `T`; named merge = own class; same unnamed merge in two modules = two objects.                                                                                                                                                                                                                                                           |
| L4  | `metadata.set` is LOW-LEVEL and LOCAL: writes only the held node; shows where that node object is and through every node reading through it. Prefer `annotate` blocks.                                                                                                                                                                                                                                                                                                                                                                               |
| L5  | A block loaded later setting the same key overwrites a raw write → write only after all annotate modules have loaded.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| L6  | `delete(key)` removes only the OWN value (a base's shows again). To hide, set another value. Ends an `@annotate.reset`.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| L7  | An array read from metadata is never a copy: it may be the node's stored array, a base node's array shared through layers, or (an append key read through layers) a concatenation the node keeps and returns on every read until the next metadata write. Mutating it (`push`, `splice`, `sort`) changes other nodes or later reads. Never mutate; write with `set()`, append with `annotate(map, key, value, true)` (it writes the node's OWN list: for a list key that is not `append`, that list replaces the base's).                            |
| L8  | `passedWhenReferred: false` keys (per spec, core + plugins) never pass a reference layer — raw writes of them included.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| L9  | Who sees a write through `set`/`delete`/`clear`/`annotate()`/handle methods (metadata, and props added/removed via `type.props.set`/`delete`): validator (interpreted + compiled), `'lazy'` `toJsonSchema()`, `normalizeForType`, readers. NOT a `'bundle'` `toJsonSchema()` literal → use `buildJsonSchema(type)`. ONE rule, both engines: any other edit (`node.metadata = otherMap`, `node.optional = …`, a stored value changed in place) → call `invalidateCompiledValidators()` (layered reads are cached until a tracked write or that call). |
| L10 | `deserializeAnnotatedType` → plain maps (effective entries), no layers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| L11 | Same field? NOT `===` once an `annotate` block names an inherited/referenced prop (the block gives the type its own node over the parent's). Use `isSameProp(a, b)` / `propBase(node)` from `@atscript/typescript/utils`: resolves block path overrides (also overrides of overrides, any load order). Chain refs, `as` copy entry nodes, merged props = own fields (`propBase` returns them as is).                                                                                                                                                 |

## What `.as.js` exports

Each top-level `.as` export → a `class` of the same name with `static __is_atscript_annotated_type`, `static id`, `static type`, `static metadata`, `static validator`. The class itself **is** the `TAtscriptAnnotatedType`:

```ts
import { User } from './models/user.as'

User.metadata.get('meta.label')
User.validator().validate(data)
User.type.kind // 'object' | 'array' | 'union' | …
```

`.as` resolution: `unplugin-atscript` in bundlers, VSCode extension in editors, or without a bundler `asc -f dts,js` + `import … from './user.as.js'` (models importing each other: `ts({ moduleExtension: '.as.js' })`, else Node: `Unknown file extension ".as"`).

## `createDataFromAnnotatedType`

Builds a plain data object matching a type's shape. `opts.mode` (default `'empty'`):

- `'empty'` — structural defaults (`''`, `0`, `false`, `[]`, nested objects; a literal itself, a union's first member, `unknown` → `null`, `decimal` / `long` → `undefined`); optional props skipped.
- `'default'` — values from `@meta.default`; optional props skipped unless annotated.
- `'example'` — values from `@meta.example`; optional props always included; arrays get one sample item. This is what the generated `.toExampleData()` calls when `exampleData: true` is set in the TS plugin config.
- `'db'` — `@db.default` / `@db.default.increment|uuid|now` (DB layer — see https://db.atscript.dev).
- a `TValueResolver` — `(prop, path) => value` for full control (`undefined` = empty value).

A default / example / resolver value the field's type or rules refuse is ignored silently. Result type is `unknown`, not necessarily valid.

Recursive types stop where they would repeat (an optional prop leading back is omitted even in `'example'` mode, an array of it is `[]`, a union takes a branch that ends); an intersection of objects gets every member's props.

```ts
import { createDataFromAnnotatedType } from '@atscript/typescript/utils'
const blank = createDataFromAnnotatedType(Product) // empty
const sample = createDataFromAnnotatedType(Product, { mode: 'example' })
```

Full reference: https://atscript.dev/packages/typescript/create-data

## DB-oriented helpers (documented elsewhere)

`@atscript/typescript/utils` also exports type helpers consumed by the DB layer — `FlatOf`, `OwnPropsOf`, `NavPropsOf`, `PrimaryKeyOf`, and the query-AST types (`AtscriptRef`, `AtscriptQueryFieldRef`, `AtscriptQueryComparison`, `AtscriptQueryNode`). They ship from this package but are only meaningful with `@atscript/db`. Documented in the `atscript-db` skill and https://db.atscript.dev — not here.

## See also

- [validation.md](validation.md) — `Validator` details.
- [codegen.md](codegen.md) — how the tree is produced.
- [annotations.md](annotations.md) — metadata keys.
