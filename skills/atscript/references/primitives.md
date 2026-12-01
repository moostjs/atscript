# Primitives

## Built-ins

| Name        | TS shape    | Notes                                                                             |
| ----------- | ----------- | --------------------------------------------------------------------------------- |
| `string`    | `string`    |                                                                                   |
| `number`    | `number`    | JS float. Use `number.int` for integers.                                          |
| `decimal`   | `string`    | Arbitrary-precision. For money/financial. Maps to SQL `DECIMAL`. TS: see below.   |
| `boolean`   | `boolean`   |                                                                                   |
| `null`      | `null`      |                                                                                   |
| `undefined` | `void`      |                                                                                   |
| `void`      | `void`      |                                                                                   |
| `never`     | `never`     |                                                                                   |
| `unknown`   | `unknown`   | Any value (opaque JSON); nothing inside is checked; `undefined` is never a value (a required field must be present, no `undefined` in `unknown[]`); default data `null`. JSON Schema `{}`. In a merge with a scalar = that scalar; with an object / array / `null` = compile error. |
| `phantom`   | (none)      | Type-system only; not validated/serialized; discoverable via runtime traversal.   |

## Semantic extensions

Chained via dots. Each narrows the parent with annotation-based constraints; TS output shape = base primitive.

### `string.*`

| Extension         | Effect                                                                            |
| ----------------- | --------------------------------------------------------------------------------- |
| `string.email`    | `expect.pattern` for email format.                                                |
| `string.phone`    | `expect.pattern` `^\+?[0-9\s-]{10,15}$`.                                          |
| `string.date`     | `expect.pattern` (single alternation): `YYYY-MM-DD` / `MM/DD/YYYY` / `DD-MM-YYYY` / `D Month YYYY`. |
| `string.isoDate`  | `expect.pattern` (single alternation): ISO 8601, UTC `Z` or numeric offset.       |
| `string.uuid`     | `expect.pattern` UUID (any version, case-insensitive).                            |
| `string.url`      | `expect.pattern` `^https?:\/\/[^\s]+$`.                                           |
| `string.ip`       | `expect.pattern` IPv4 or IPv6.                                                    |
| `string.ipv4`     | `expect.pattern` IPv4 only.                                                       |
| `string.ipv6`     | `expect.pattern` IPv6 only.                                                       |
| `string.char`     | `expect.minLength 1` + `expect.maxLength 1`.                                      |
| `string.required` | `meta.required` — validator rejects whitespace-only strings (`value.trim().length === 0`). NOT `minLength: 1`. |
| `string.trimmed`  | `normalize.trim` — `normalizeForType` (and `validatorPipe`) strip surrounding whitespace before validation. Not a check: the validator itself accepts `' a '`. |

### `number.*`

| Extension                | Effect                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------- |
| `number.positive`        | `expect.min 0` (inclusive, `0` passes; strict: add `@expect.exclusiveMin 0`).         |
| `number.negative`        | `expect.max 0` (inclusive, `0` passes; strict: add `@expect.exclusiveMax 0`).         |
| `number.single`          | Single-precision float. Has `.positive` / `.negative`.                                |
| `number.double`          | Double-precision float. Has `.positive` / `.negative`.                                |
| `number.int`             | `expect.int true`. Has `.positive` / `.negative`.                                     |
| `number.int.int8`        | tag `int8`, range −128…127.                                                           |
| `number.int.int16`       | tag `int16`, range −32 768…32 767.                                                    |
| `number.int.int32`       | tag `int32`, 32-bit signed range.                                                     |
| `number.int.int64`       | tag `int64`, clamped to JS safe-int range.                                            |
| `number.int.uint8`       | tag `uint8`, range 0…255.                                                             |
| `number.int.uint8.byte`  | tag `byte` — alias for `uint8`.                                                       |
| `number.int.uint16`      | tag `uint16`, range 0…65 535.                                                         |
| `number.int.uint16.port` | tag `port` — network port (alias for `uint16`).                                       |
| `number.int.uint32`      | tag `uint32`, range 0…4 294 967 295.                                                  |
| `number.int.uint64`      | tag `uint64`, clamped to JS safe-int range.                                           |
| `number.timestamp`       | `expect.int true`.                                                                    |
| `number.timestamp.created` | tag `created` + `@db.default.now` (directly and through aliases; not through a field ref like `Order.createdAt`). |
| `number.timestamp.updated` | tag `updated` + `@db.default.now` + `@db.onUpdate.now` — set on insert and on every update (same scoping as `created`). Since 0.1.106. |

### `boolean.*`

| Extension          | Effect                                                                              |
| ------------------ | ----------------------------------------------------------------------------------- |
| `boolean.required` | `meta.required` — validator requires `true`.                                        |
| `boolean.true`     | Documentation marker for a `true` value (no constraints attached).                  |
| `boolean.false`    | Documentation marker for a `false` value (no constraints attached).                 |

`decimal` in TS (since 0.2.30): a global `type decimal = string` declared by `@atscript/typescript/utils` (every generated `.d.ts` imports it). Write decimal values and DB filter operands as strings (`{ price: { $gt: '10' } }`; a number fails to compile). Hovers show `string`. Never declare your own global `decimal` — delete an old workaround (redundant; `Duplicate identifier 'decimal'`: in a `.d.ts` like `env.d.ts` under `skipLibCheck: false`, in a `.ts` module's `declare global` even under `skipLibCheck: true`). Two `@atscript/typescript` versions in one program each declare it (`Duplicate identifier` under `skipLibCheck: false`): keep one version. Before 0.2.30: undeclared → `any`.

`phantom` exists at runtime for type-system purposes only; not serialized/validated. For branded types or metadata-only properties.

## Usage

```atscript
export interface Product {
  id: string.uuid
  price: decimal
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
  @expect.pattern '^\\+[0-9]{7,15}$'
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

Primitives use generic `annotations: Record<string, TPrimitiveAnnotationValue>` — no hardcoded `expect` property. Reference full annotation names (`expect.pattern`, `expect.min`, …).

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
- `multiple: true` annotations → array of values.
- No-arg annotations (`@meta.sensitive`) → `true`.
- Object-argument annotations → full object.

## `AtscriptPrimitiveTags`

Generated `atscript.d.ts` declares `AtscriptPrimitiveTags` as a **string union type** mapping each primitive tag (e.g. `'int8'`, `'byte'`, `'created'`) to itself. Powers typed `tags: Set<AtscriptPrimitiveTags>` on runtime defs. Never hand-edit; regenerate with `npx asc -f dts`.

## See also

- [annotations.md](annotations.md) — `@meta.*` / `@expect.*` / `@emit.*`, authoring new ones.
- [config.md](config.md) — where `primitives` lives.
- [plugin-development.md](plugin-development.md) — contributing from a plugin.
