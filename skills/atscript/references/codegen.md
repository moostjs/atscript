# Codegen

How `.as` → `.as.d.ts` + `.as.js`. Job of `@atscript/typescript`.

## Pipeline

```
.as source
  ↓ @atscript/core tokenizer + parser
AtscriptDoc (AST + diagnostics + token index)
  ↓ plugin hooks:
      onDocument(doc)              per-document post-processing
      diagnostics(doc)             extra messages in doc.getDiagMessages()
      render(doc, 'dts' | DEFAULT) TypeRenderer → .as.d.ts
      render(doc, 'js')            JsRenderer → .as.js
  ↓ aggregation
      buildEnd('dts' | DEFAULT, …) emits per-project atscript.d.ts
  ↓ writer
foo.as.d.ts  +  foo.as.js  +  atscript.d.ts
```

The TS plugin treats `format === 'dts'` and `format === DEFAULT_FORMAT` identically. `format === 'js'` emits the runtime tree.

## `.d.ts` shape

For `interface X`, renderer emits a **`declare class` with static members**:

Input:

```atscript
export interface User {
  @meta.id
  id: string.uuid
  name: string
}
```

Approximate output:

```ts
export declare class User {
  id: string
  name: string

  static __is_atscript_annotated_type: true
  static type: TAtscriptTypeObject<keyof User & string, User>
  static metadata: TMetadataMap<AtscriptMetadata>
  static validator: (opts?: Partial<TValidatorOptions>) => Validator<typeof User>
  static toJsonSchema: () => any
  static toExampleData?: () => any
}
```

For `export type X = …` aliases: `export type X = …` plus a `declare namespace X` carrying `const type`, `const metadata`, `const validator`, etc.

DB entities (`@db.table` / `@db.view` / `@db.view.for`) also get `static __flat` / `__ownProps` — dot-path → type maps the DB layer uses for filters, `$select`, `$sort` (`FlatOf<T>` / `OwnPropsOf<T>` in `@atscript/typescript/utils` read them): intermediate paths `never`, `@db.json` fields `string`, and optional entries `<type> | null` (`"address.zip"?: string | null` — the DB layer treats optional as nullable in filters; instance props stay `zip?: string`).

Nav props (`@db.rel.to` / `.from` / `.via`, and `.store`: a relation resolved by the store, an adapter that reads the related rows itself, without foreign keys) are listed in `__flat` with nothing below them (`"author"?: never`; the target's paths live in its own `__flat`), left out of `__ownProps`, and listed in `static __navProps` as the target table's class (`"author"?: typeof Author`, `"comments": (typeof Comment)[]`, so relation filters / `$with` controls are typed by the target's statics; read an entry as a row type with `InstanceType`, a to-many one indexed first: `InstanceType<NavPropsOf<typeof Post>['comments'][number]>`). An inherited nav prop whose table is not in scope in the view's file is written `typeof import("./tables.as").OrderLine` (rule below). The list: `NAV_PROP_ANNOTATIONS` from `@atscript/core`, or from `@atscript/core/nav` in run-time/browser code (no compiler loaded).

By field annotation (own, inherited or written by an `annotate` block in any file of the build; type-only, absent when no field has it): `static __pk` (type of the `@meta.id` field(s) and single-field `@db.index.unique` ones; `PrimaryKeyOf<T>` reads it), `static __version: "<prop>"` (`@db.column.version`), `static __dim` / `__measure` (prop names of `@db.column.dimension` / `.measure`).

From the interface's own `@db.table.ownedBy '<prop>'` (type-only, not inherited): `static __owner: "<prop>"`, a union when it is repeated. The DB layer then refuses `getTable(X).findMany()` before `of(owner)` / `ofAll()`.

A `@db.view.writable` view also gets `static __write: typeof <its @db.view.for table>` (type-only): the DB layer types writes through the view by that table.

A type an inherited prop names (via `extends`) that is not in scope in the inheriting file — not imported there, imported but unused, or shadowed by a local declaration of that name — is reached through its file (a package's `.as` by the specifier it is imported by, `import("@acme/models/tables.as")`): `note: import("./tables.as").Status`, `"tags": import("./tables.as").Tags` in `__flat`, `TAtscriptField<import("./tables.as").Meta, "labels">`.

`decimal` fields are written `decimal`, `long` fields `long` — global types `string & { readonly __exactNumeric?: true }` declared by `@atscript/typescript/utils` (every `.d.ts` imports it). A number literal value arg on a `decimal` / `long` field is emitted as its exact text. See [primitives.md](primitives.md).

The JSDoc blocks in generated `.d.ts` are produced by codegen (entity name + `@see` source link, deprecation notices); source `.as` comments are **not** preserved in output.

## `.js` shape

Runtime tree via `defineAnnotatedType()` chains from `@atscript/typescript/utils`. Each declaration becomes a `class` with the same statics (`__is_atscript_annotated_type`, `type`, `metadata`, `id`, `validator`, `toJsonSchema`):

```js
import { defineAnnotatedType as $ } from '@atscript/typescript/utils'

export class User {
  static __is_atscript_annotated_type = true
  static type = {}
  static metadata = new Map()
  static id = 'User'
  static toJsonSchema() {
    /* … */
  }
}

// Type & metadata populated post-class via $(...).prop(...).annotate(...) chains.
```

- Every interface/type/annotate-alias gets a stable `static id` string (collision-safe within the document).
- Ref-typed props (`foo: OtherType`) → `.ref(OtherType)`: the same def, metadata layered over the target's. Generated modules are built against the runtime of the `@atscript/typescript` version that generated them: rebuild them (yours and dependencies shipping generated `.as` code) after updating it.
- A definition inlined from another file (`extends`, an intersection member, `annotate … as`) brings its references along, and the generated `.js` imports them from that file. The type a definition takes its fields from must be exported when a second file extends / merges the result (`b.as`: `export interface M extends Base`; `c.as`: `N extends M` → `Base` needs `export`; types its fields merely use do not): else `Type "Base" (declared in ./b.as) is not exported but is required here — export it`, an error at that `extends` / `&` (whatever the output format).
- Structures, unions/intersections, tuples, arrays each use their dedicated `defineAnnotatedType` constructor.
- Relative `.as` imports render as `from "./b.as"`; `ts({ moduleExtension: '.as.js' | '.as.mjs' })` changes that extension for relative imports only — bare specifiers (`some-pkg/x.as`) always keep `.as` and resolve through the package `exports` map. `asc db sync` compiles with `'.as.mjs'` to load models straight from Node. With the option set (either value), the `.d.ts` imports `./b.as.js`, which TypeScript resolves to `b.as.d.ts` — required for `moduleResolution: "nodenext"`, where `./b.as` is not found (and is silently `any` under `skipLibCheck`).
- `ts({ jsonSchema: 'bundle' })` (or `@emit.jsonSchema`): `toJsonSchema()` returns the build-time schema while the modules whose `annotate` blocks applied are exactly those the build accounted for; else `buildJsonSchema(this)`. Runtime writes (`metadata.set`, `annotate()`) are NOT seen by the build-time schema (use `buildJsonSchema(type)`; `'lazy'` rebuilds after writes). Bundle mode includes `buildJsonSchema`. `ts({ jsonSchemaOptions: { closed?, annotations?, enums?, optionalNull? } })` sets the options of every generated `toJsonSchema()` ('lazy', 'bundle', `@emit.jsonSchema`): the result equals `buildJsonSchema(type, jsonSchemaOptions)`.
- Merges are written as their final structure: a named merge is its own class, unnamed merges are hidden per-module classes; nothing is merged at runtime. `.as` import cycles need native ESM.
- `ts({ compileValidators: true })` additionally emits a compiled validator check per type (default off; backend builds; per type: `@emit.compiledValidator`) — rules in [validation.md](validation.md#compiled-validators-opt-in).

Consumer APIs: [runtime.md](runtime.md). Validation: [validation.md](validation.md).

## `atscript.d.ts` {#atscriptdts}

One per project, in `rootDir`. Global ambient decls:

```ts
declare global {
  interface AtscriptMetadata {
    'meta.id': boolean
    'meta.label': string
    'meta.description': string
    'expect.min': { minValue: number; message?: string }
    'expect.max': { maxValue: number; message?: string }
    'expect.pattern': Array<{ pattern: string; flags?: string; message?: string }>
    'expect.array.key': { message?: string } | true
    // … one entry per registered annotation spec (including plugin-contributed) …
  }

  type AtscriptPrimitiveTags = 'int8' | 'int16' | 'byte' | 'port' | 'created' | 'updated' | …
}
```

`AtscriptPrimitiveTags` is a **string union type**, not an interface. `AtscriptMetadata` is an interface keyed by annotation name; its value type matches what `metadata.get(...)` returns.

Gives `User.metadata.get('meta.label')` a `string | undefined` return type (not `unknown`). Regenerated by `buildEnd('dts' | DEFAULT_FORMAT, …)` in the TS plugin. After config/plugin changes, rerun `asc -f dts` (saving in the editor does not write it).

## New renderers (plugin authors)

For a new language extension (Python, Java, …), `render(doc, format)` returns `TPluginOutput[]`. Use a code-printer for indentation. See [plugin-development.md](plugin-development.md).

## See also

- [runtime.md](runtime.md) — what `.js` does at runtime.
- [asc-cli.md](asc-cli.md) — running codegen.
- [plugin-development.md](plugin-development.md) — hooks.
