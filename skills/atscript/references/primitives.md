# Primitives

## Built-ins

| Name        | TS shape                    | Notes                                                                                                                                                                                                                                                                               |
| ----------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `string`    | `string`                    |                                                                                                                                                                                                                                                                                     |
| `number`    | `number`                    | JS float: integers exact to 2^53, fractions binary (`0.1 + 0.2 ≠ 0.3`). Use `number.int` for integers.                                                                                                                                                                              |
| `decimal`   | `decimal` (marked `string`) | Arbitrary-precision. For money/financial. Maps to SQL `DECIMAL`. TS: see below.                                                                                                                                                                                                     |
| `long`      | `long` (marked `string`)    | Signed 64-bit integer as canonical text (`"9223372036854775807"`), exact in every language. See below.                                                                                                                                                                              |
| `boolean`   | `boolean`                   |                                                                                                                                                                                                                                                                                     |
| `null`      | `null`                      |                                                                                                                                                                                                                                                                                     |
| `undefined` | `undefined`                 |                                                                                                                                                                                                                                                                                     |
| `void`      | `undefined`                 |                                                                                                                                                                                                                                                                                     |
| `never`     | `never`                     | Result of an impossible merge only; writing it in a model is an error (`Invalid type`).                                                                                                                                                                                             |
| `unknown`   | `unknown`                   | Any value (opaque JSON); nothing inside is checked; `undefined` is never a value (a required field must be present, no `undefined` in `unknown[]`); default data `null`. JSON Schema `{}`. In a merge with a scalar = that scalar; with an object / array / `null` = compile error. |
| `phantom`   | (none)                      | Type-system only; not validated/serialized; discoverable via runtime traversal.                                                                                                                                                                                                     |

## Semantic extensions

Chained via dots. Each narrows the parent with annotation-based constraints; TS output shape = base primitive.

### `string.*`

| Extension         | Effect                                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `string.email`    | `expect.pattern` for email format.                                                                                                                             |
| `string.phone`    | `expect.pattern` `^\+?[0-9\s-]{10,15}$`.                                                                                                                       |
| `string.date`     | `expect.pattern` (single alternation): `YYYY-MM-DD` / `MM/DD/YYYY` / `DD-MM-YYYY` / `D Month YYYY`. Day not checked (`99/99/9999` passes).                                                         |
| `string.day`      | `expect.pattern`: exactly `YYYY-MM-DD` and a day that exists (`2026-02-31`, `2025-02-29` refused; code `DAY`). Default choice for a plain day; sorts as text. No `format` in JSON Schema. |
| `string.isoDate`  | `expect.pattern` (single alternation): ISO 8601, UTC `Z` or numeric offset.                                                                                    |
| `string.uuid`     | `expect.pattern` UUID (any version, case-insensitive).                                                                                                         |
| `string.url`      | `expect.pattern` `^https?:\/\/[^\s]+$`.                                                                                                                        |
| `string.ip`       | `expect.pattern` IPv4 or IPv6.                                                                                                                                 |
| `string.ipv4`     | `expect.pattern` IPv4 only.                                                                                                                                    |
| `string.ipv6`     | `expect.pattern` IPv6 only; IPv4-embedded (`::ffff:127.0.0.1`) ok, zone id (`%eth0`) refused (`string.ip` too).                                                |
| `string.char`     | `expect.minLength 1` + `expect.maxLength 1`.                                                                                                                   |
| `string.required` | `meta.required` — validator rejects whitespace-only strings (`value.trim().length === 0`). NOT `minLength: 1`.                                                 |
| `string.trimmed`  | `normalize.trim` — `normalizeForType` (and `validatorPipe`) strip surrounding whitespace before validation. Not a check: the validator itself accepts `' a '`. |

### `number.*`

| Extension                  | Effect                                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `number.positive`          | `expect.min 0` (inclusive, `0` passes; strict: add `@expect.exclusiveMin 0`).                                           |
| `number.negative`          | `expect.max 0` (inclusive, `0` passes; strict: add `@expect.exclusiveMax 0`).                                           |
| `number.single`            | Single-precision float. Has `.positive` / `.negative`.                                                                  |
| `number.double`            | Double-precision float. Has `.positive` / `.negative`.                                                                  |
| `number.int`               | `expect.int true`. Has `.positive` / `.negative`.                                                                       |
| `number.int.int8`          | tag `int8`, range −128…127.                                                                                             |
| `number.int.int16`         | tag `int16`, range −32 768…32 767.                                                                                      |
| `number.int.int32`         | tag `int32`, 32-bit signed range.                                                                                       |
| `number.int.int64`         | tag `int64`, a JS number within the safe-int range (±(2^53 − 1)). Beyond: `long`.                                       |
| `number.int.uint8`         | tag `uint8`, range 0…255.                                                                                               |
| `number.int.uint8.byte`    | tag `byte` — alias for `uint8`.                                                                                         |
| `number.int.uint16`        | tag `uint16`, range 0…65 535.                                                                                           |
| `number.int.uint16.port`   | tag `port` — network port (alias for `uint16`).                                                                         |
| `number.int.uint32`        | tag `uint32`, range 0…4 294 967 295.                                                                                    |
| `number.int.uint64`        | tag `uint64`, a JS number, range 0…2^53 − 1. Beyond: `long`.                                                            |
| `number.timestamp`         | `expect.int true`.                                                                                                      |
| `number.timestamp.created` | tag `created` + `@db.default.now` (directly and through aliases; not through a field ref like `Order.createdAt`).       |
| `number.timestamp.updated` | tag `updated` + `@db.default.now` + `@db.onUpdate.now` — set on insert and on every update (same scoping as `created`). |

### `boolean.*`

| Extension          | Effect                                                              |
| ------------------ | ------------------------------------------------------------------- |
| `boolean.required` | `meta.required` — validator requires `true`.                        |
| `boolean.true`     | Documentation marker for a `true` value (no constraints attached).  |
| `boolean.false`    | Documentation marker for a `false` value (no constraints attached). |

Pick a numeric type: `number` (JS double; exact integers to 2^53) · `number.int.int64` (JS number, ids/counters within ±2^53) · `decimal` (exact base-10 text) · `long` (exact int64 text). `decimal` / `long` are text in JS — no `+` / `*` on them; never `Number()` a long (rounds above 2^53), use `BigInt(v)`.

`long` rules:

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Validator accepts ONLY canonical int64 text (`isLongText(s)` from `@atscript/typescript/utils` is the rule; codes, samples, JSON Schema: [validation.md](validation.md#long-format)). A JS number is refused.                                                                                                                                                                                                                      |
| 2   | `@expect.min/max/exclusiveMin/exclusiveMax/int`, `@expect.pattern`, `@meta.required` on `long` = compile error (as on `decimal`).                                                                                                                                                                                                                                                                                                  |
| 3   | A value arg (`@db.default 42`) on a `decimal`/`long` field is emitted as its exact text (`"42"`), so it must already be valid text, else compile error: decimal `0.5` not `.5`/`1e3`; long a safe integer in long form, beyond 2^53 a string literal (`@db.default '9223372036854775807'`), `'01'`/`'-0'` refused. `@meta.default`/`@meta.example` are plain strings, unchecked at compile time (invalid → no default at runtime). |
| 4   | `long` is a reserved name: `type long` / `interface long` → `Reserved keyword "long"`. Props named `long` are fine.                                                                                                                                                                                                                                                                                                                |
| 5   | Served/serialized types carry `designType: "long"`; a runtime that does not know a `designType` throws `Unknown type "…"` → keep clients on the server's atscript version.                                                                                                                                                                                                                                                         |
| 6   | Coercion (`coerceForType`, `@Query`) keeps long text as is and never turns a number into a long. In a union with `number` declare `long` / `decimal` FIRST (`number \| long` rounds big text): [validation.md](validation.md#coercefortype--string-transport-coercion) rule 1.                                                                                                                                                     |

`decimal` / `long` in TS: global `type decimal = string & { readonly __exactNumeric?: true }` (`long` the same) declared by `@atscript/typescript/utils` (every generated `.d.ts` imports it). The marker is type-only (never set): a plain string assigns to it and it reads as a string, but typed queries tell it from `string` (typed aggregates: `sum` / `avg` take number, decimal and long fields, not `string` ones). Write decimal / long values and DB filter operands as strings (`{ price: { $gt: '10' } }`; a number fails to compile). Hovers and errors show `decimal` / `long`. Never declare your own global `decimal` or `long` (redundant; `Duplicate identifier 'decimal'`: in a `.d.ts` like `env.d.ts` under `skipLibCheck: false`, in a `.ts` module's `declare global` even under `skipLibCheck: true`). Two `@atscript/typescript` versions in one program each declare it (`Duplicate identifier` under `skipLibCheck: false`): keep one version.

`phantom` exists at runtime for type-system purposes only; not serialized/validated. For branded types or metadata-only properties.

## Usage

```atscript
export interface Product {
  id: string.uuid
  price: decimal
  views: long
  inStock: boolean
  legalAgreement: boolean.required
  quantity: number.int.positive
  port: number.int.uint16.port
  updatedAt: number.timestamp.updated
}
```

Primitives merge with per-property `@expect.*`:

```atscript
export interface User {
  @expect.pattern '^\+[0-9]{7,15}$'   // one backslash: text is taken as written
  phone: string.required
}
```

## Aliases as decorated param types

Primitive type aliases compile to **runtime classes**, so they work as decorator-aware parameter types under `emitDecoratorMetadata` — exactly like atscript interfaces. The pipe in `@atscript/moost-validator` (or any framework reading `design:paramtypes` through `reflect-metadata`) sees them and runs validation automatically.

```atscript
// src/wiki.as
@expect.minLength 1
@expect.maxLength 64
@expect.pattern '^[a-zA-Z0-9_-]+$'
export type WikiName = string
```

```ts
// HTTP
@Post(':name')
create(@Param('name') name: WikiName) { /* validated before this body runs */ }

// CLI
@Cli('create/:name')
create(@Param('name') name: WikiName) { /* same pipe, same validation */ }
```

At the TS level, `name` is `string`. In the bundled output, `WikiName` is a class whose `metadata` carries the merged `@expect.*` constraints; `TypeScript`'s `__decorateMetadata` emit guards `typeof WikiName !== 'undefined' && typeof WikiName === 'function' ? WikiName : Object`, which resolves to the class. The `.as.d.ts` looks like `export type WikiName = string` + a `declare namespace WikiName { ... }`, but the runtime `.as.js` emits a real class — that's why this works.

Use anywhere `design:paramtypes` is read: `@Body()`, `@Query()`, `@Param()`, `@CliOption()`, custom decorators in your own framework integrations.

## Extending via config

Custom extensions under `primitives` in `atscript.config.*`. Identified by dotted name (`string.slug`, `number.int.port`). Declares base type + annotations.

`annotations` keys are full annotation names (`expect.pattern`, `expect.min`, …), built-in or your own.

```js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  plugins: [ts()],
  primitives: {
    string: {
      extensions: {
        slug: {
          type: 'string',
          annotations: {
            'expect.pattern': { pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' },
            'expect.minLength': 1,
            'expect.maxLength': 80,
            'meta.description': 'Lowercase, hyphen-separated identifier.',
          },
        },
      },
    },
    number: {
      extensions: {
        int: {
          extensions: {
            myPort: {
              type: 'number',
              annotations: {
                'expect.min': 1,
                'expect.max': 65535,
                'expect.int': true,
              },
            },
          },
        },
      },
    },
  },
})
```

Use:

```atscript
export interface Site {
  slug: string.slug
  hostPort: number.int.myPort
}
```

Value shape per `AnnotationSpec`:

- `multiple: true` annotations → array of values (patterns: ALL must match).
- No-arg annotations (`@meta.sensitive`) → `true`. `false` does not switch one off, it sets it: leave the key out.
- Several args → object keyed by argument name (`{ minValue: 0, message: '…' }`).

An extension takes over `type`, `documentation`, annotations and tags of the name above it. `isContainer: true` = only a group for the names below (`x: geo` is an error). A primitive's name and its parents' names are always its tags; `tags` adds more.

## `AtscriptPrimitiveTags`

Generated `atscript.d.ts` declares `AtscriptPrimitiveTags`, a **string union** of all primitive tags (`'int8'`, `'byte'`, `'created'`, those of plugins). Powers typed `tags: Set<AtscriptPrimitiveTags>` on runtime defs. Never hand-edit; regenerate with `npx asc -f dts`.

## See also

- [annotations.md](annotations.md) — `@meta.*` / `@expect.*` / `@emit.*`, authoring new ones.
- [config.md](config.md) — where `primitives` lives.
- [plugin-development.md](plugin-development.md) — contributing from a plugin.

A model of another package that names a primitive the app does not define gets a warning at the import (`"lib/customer" uses types that this project does not define: string.iban`): add its plugin / `primitives` entry to the app. In a file of the same package the same name is an error.
