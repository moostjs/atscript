# Type Definitions

Every Atscript type compiles to a runtime `TAtscriptAnnotatedType` object that carries the type structure, metadata, and a validator factory. This page covers the runtime type system, automatic DataType inferring, and type traversal.

All runtime utilities are imported from `@atscript/typescript/utils`.

## The Annotated Type

`TAtscriptAnnotatedType` is the core runtime representation of any Atscript type:

```typescript
interface TAtscriptAnnotatedType<T = TAtscriptTypeDef, DataType = InferDataType<T>> {
  __is_atscript_annotated_type: true
  type: T // the type definition (object, array, union, etc.)
  metadata: TMetadataMap<AtscriptMetadata> // annotation values
  validator: (opts?) => Validator // creates a validator instance
  optional?: boolean
  id?: string // stable type name (e.g. "Cat") — used for $defs/$ref in JSON Schema
  ref?: { type: () => TAtscriptAnnotatedType; field: string } // set on every reference to another named type
}
```

`ref` is present on every node authored as a reference to another named type — nav props (`customer: Customer`), chain refs (`customerId: Customer.id`), array elements (`Line[]` → on `type.of`), aliases with annotations of their own (`@meta.description 'x' export type X = Y`) and `annotate Y as X` copies. A bare alias (`export type X = Y`) is `Y` itself, so it has `Y`'s `ref` (none, for a declared type). `ref.type()` returns the referenced type; `ref.field` is the dot-joined chain, or `''` for a plain reference. Since 0.1.95 this holds for same-file and imported targets alike — earlier versions set `ref` on same-file targets only for chain refs.

Generated interfaces expose this as static members:

```typescript
import { Product } from './product.as'

Product.type // TAtscriptTypeObject — the type structure
Product.metadata // TMetadataMap — top-level annotations
Product.validator() // Validator<typeof Product> — with type guard support
```

A reference node reads its structure from the referenced type and its `metadata` through it: see [Runtime Metadata](/plugin-development/runtime-metadata) for which nodes are shared and how a runtime write spreads.

## Type Kinds

The `type` field is one of these shapes, distinguished by `kind`:

| Kind             | Interface              | Description                                                  |
| ---------------- | ---------------------- | ------------------------------------------------------------ |
| `''`             | `TAtscriptTypeFinal`   | Primitives and literals — `designType`, optional `value`     |
| `'object'`       | `TAtscriptTypeObject`  | Named `props` (Map) and `propsPatterns` (regex-matched keys) |
| `'array'`        | `TAtscriptTypeArray`   | Element type in `of`                                         |
| `'union'`        | `TAtscriptTypeComplex` | Alternatives in `items`                                      |
| `'intersection'` | `TAtscriptTypeComplex` | Combined types in `items`                                    |
| `'tuple'`        | `TAtscriptTypeComplex` | Positional types in `items`                                  |

Each shape also has a `tags` set — semantic type tags like `'email'`, `'uuid'`, `'positive'` that come from primitives like `string.email`.

## DataType Inferring

Each type definition interface carries a phantom `DataType` generic:

```typescript
interface TAtscriptTypeObject<K extends string, DataType = Record<K, unknown>> {
  // ...
  __dataType?: DataType // phantom — never set at runtime
}
```

This allows TypeScript to automatically infer the data shape. When you call `.validator()` on a generated type, the `Validator` extracts `DataType` from the type definition — so `validate()` acts as a **type guard** without any manual generic parameters:

```typescript
import { Product } from './product.as'

function processData(data: unknown) {
  const validator = Product.validator()

  if (validator.validate(data, true)) {
    // TypeScript knows data is Product here
    console.log(data.name, data.price)
  }
}
```

Use `TAtscriptDataType<T>` to extract the DataType from any annotated type — this is the recommended utility for end users:

```typescript
import type { TAtscriptDataType } from '@atscript/typescript/utils'

import { Product } from './product.as'

type ProductData = TAtscriptDataType<typeof Product>
// ProductData = { name: string; price: number; tags: string[] }
```

When the phantom `__dataType` is `unknown` (unset), `TAtscriptDataType` falls back to the constructor's instance type — so it works seamlessly with both typed and untyped generated interfaces.

For lower-level use, `InferDataType<T>` extracts the DataType from a raw type definition (not an annotated type):

```typescript
import type { InferDataType, TAtscriptTypeObject } from '@atscript/typescript/utils'

type MyData = InferDataType<TAtscriptTypeObject<'name' | 'age', { name: string; age: number }>>
// MyData = { name: string; age: number }
```

## Type Traversal

Atscript types form a tree — objects contain props, arrays wrap an element type, unions hold alternatives. The `forAnnotatedType()` helper provides type-safe dispatch over this tree, replacing manual `switch (def.type.kind)` patterns.

### `forAnnotatedType()`

Supply a handler for each type kind. Each handler receives the correctly narrowed type:

```typescript
import { forAnnotatedType } from '@atscript/typescript/utils'

const description = forAnnotatedType(someType, {
  final: d => `primitive: ${d.type.designType}`,
  object: d => `object with ${d.type.props.size} props`,
  array: d => `array`,
  union: d => `union of ${d.type.items.length}`,
  intersection: d => `intersection of ${d.type.items.length}`,
  tuple: d => `tuple of ${d.type.items.length}`,
  phantom: d => `phantom element`, // optional
})
```

| Handler                | Receives                                       | Key fields                                  |
| ---------------------- | ---------------------------------------------- | ------------------------------------------- |
| `final`                | `TAtscriptAnnotatedType<TAtscriptTypeFinal>`   | `designType`, `value`, `tags`               |
| `object`               | `TAtscriptAnnotatedType<TAtscriptTypeObject>`  | `props` (Map), `propsPatterns`              |
| `array`                | `TAtscriptAnnotatedType<TAtscriptTypeArray>`   | `of` (element type)                         |
| `union`                | `TAtscriptAnnotatedType<TAtscriptTypeComplex>` | `items` (alternatives)                      |
| `intersection`         | `TAtscriptAnnotatedType<TAtscriptTypeComplex>` | `items` (combined types)                    |
| `tuple`                | `TAtscriptAnnotatedType<TAtscriptTypeComplex>` | `items` (positional types)                  |
| `phantom` _(optional)_ | `TAtscriptAnnotatedType<TAtscriptTypeFinal>`   | Same as `final`, `designType === 'phantom'` |

The optional `phantom` handler intercepts [phantom](/packages/typescript/primitives#phantom) types before they reach `final`. If omitted, phantom types fall through to `final`.

### Recursive Walking

`forAnnotatedType` dispatches a single node — recursion is up to you. For most cases reach for the built-in [`flattenAnnotatedType()`](#flattenannotatedtype) below; if you need full control over path formatting and what to collect, recurse into `props` (objects), `of` (arrays), and `items` (unions/intersections/tuples) and call `forAnnotatedType` again on each child.

### Example: Collecting Form Field Metadata

Given this `.as` file:

```atscript
export interface SignupForm {
    @meta.label "Full Name"
    @ui.placeholder "Enter your name"
    name: string

    @meta.label "Email Address"
    email: string.email

    @meta.label "Password"
    @meta.sensitive
    password: string

    @meta.label "Already have an account? Sign in"
    @ui.component "link"
    @ui.attr "href", "/login"
    signIn: phantom
}
```

Walk the type to build a form descriptor:

```typescript
import { forAnnotatedType, isPhantomType } from '@atscript/typescript/utils'
import type { TAtscriptAnnotatedType } from '@atscript/typescript/utils'

import { SignupForm } from './signup-form.as'

interface FormField {
  key: string
  label: string
  type: 'input' | 'phantom'
  tags: string[]
  metadata: Record<string, unknown>
}

function collectFields(def: TAtscriptAnnotatedType): FormField[] {
  if (def.type.kind !== 'object') return []

  const fields: FormField[] = []

  for (const [key, prop] of def.type.props.entries()) {
    const label = (prop.metadata.get('meta.label') as string) || key

    if (isPhantomType(prop)) {
      // Non-data element — collect its annotations for the renderer
      fields.push({
        key,
        label,
        type: 'phantom',
        tags: [...prop.type.tags],
        metadata: Object.fromEntries(prop.metadata),
      })
      continue
    }

    fields.push({
      key,
      label,
      type: 'input',
      tags: [...prop.type.tags],
      metadata: Object.fromEntries(prop.metadata),
    })
  }

  return fields
}

const fields = collectFields(SignupForm)
// [
//   { key: 'name',     label: 'Full Name',  type: 'input',   tags: ['string'], ... },
//   { key: 'email',    label: 'Email Address', type: 'input', tags: ['email', 'string'], ... },
//   { key: 'password', label: 'Password',   type: 'input',   tags: ['string'], ... },
//   { key: 'signIn',   label: 'Already have an account? Sign in', type: 'phantom',
//     tags: ['phantom'], metadata: { 'meta.label': '...', 'ui.component': 'link', ... } },
// ]
```

### Example: Flattening Nested Types

Walk a deeply nested type to produce a flat map of all leaf paths and their `designType`:

```typescript
import { forAnnotatedType, isPhantomType } from '@atscript/typescript/utils'
import type { TAtscriptAnnotatedType } from '@atscript/typescript/utils'

function flattenType(def: TAtscriptAnnotatedType, prefix = ''): Record<string, string> {
  return forAnnotatedType(def, {
    final: d => ({ [prefix || '(root)']: d.type.designType }),
    phantom: () => ({}), // skip phantom props

    object(d) {
      let result: Record<string, string> = {}
      for (const [key, prop] of d.type.props.entries()) {
        if (!isPhantomType(prop)) {
          Object.assign(result, flattenType(prop, prefix ? `${prefix}.${key}` : key))
        }
      }
      return result
    },

    array: d => flattenType(d.type.of, `${prefix}[]`),

    union(d) {
      let result: Record<string, string> = {}
      for (const item of d.type.items) {
        Object.assign(result, flattenType(item, prefix))
      }
      return result
    },

    intersection(d) {
      let result: Record<string, string> = {}
      for (const item of d.type.items) {
        Object.assign(result, flattenType(item, prefix))
      }
      return result
    },

    tuple(d) {
      let result: Record<string, string> = {}
      d.type.items.forEach((item, i) => {
        Object.assign(result, flattenType(item, `${prefix}[${i}]`))
      })
      return result
    },
  })
}

// flattenType(Product) → { 'name': 'string', 'price': 'number', 'tags[]': 'string', ... }
```

This manual pattern gives full control over path formatting and what to collect. The [Validator](/packages/typescript/validation), [JSON Schema builder](/packages/typescript/json-schema), and [serializer](/packages/typescript/serialization) all use similar recursive walks internally.

For the common case of producing a flat `Map` of dot-separated paths to their annotated types, use the built-in `flattenAnnotatedType()` described below.

### `flattenAnnotatedType()`

Tools built on Atscript — form builders, query builders, index managers, schema generators — often need to iterate over every concrete field in a complex, deeply nested type. Manually walking objects, arrays, unions, intersections, and tuples is repetitive and error-prone. `flattenAnnotatedType()` handles this in one call:

```typescript
import { flattenAnnotatedType } from '@atscript/typescript/utils'

import { Product } from './product.as'

const flatMap = flattenAnnotatedType(Product)
// Map {
//   ''                → root object type,
//   'name'            → string type,
//   'price'           → number type,
//   'address'         → nested object type,
//   'address.street'  → string type,
//   'address.city'    → string type,
//   'tags'            → array type,
//   'items'           → array type,
//   'items.label'     → string type,
//   'items.count'     → number type,
// }
```

Each entry in the map is a full `TAtscriptAnnotatedType` — with metadata, tags, and validator support — so downstream tools can inspect annotations at any depth without re-walking the tree.

**Union merging:** When multiple union branches contribute different types at the same path, `flattenAnnotatedType` merges them into a synthetic union type. For example, `{ a: string } | { a: number, b: string }` produces `a → union(string, number)` and `b → string`.

**Intersections:** An intersection of objects is an object at runtime (the compiler writes the merged type), so `pt: { lat: number } & { lng: number }` produces `pt → object`, `pt.lat` and `pt.lng` (see [How a merge is built](/packages/typescript/interfaces-types#how-a-merge-is-built)). A node of kind `'intersection'` (two sides that each check something, or a type built by hand) is flattened item by item, as in 0.1.110.

**Arrays:** The function recurses into array element types using the same path prefix (no `[]` suffix), so `items: { label: string }[]` produces `items.label → string`.

**Recursion:** A type reached again on the same path — the declaration it names, else its definition (`next?: Node` inside `Node`) — is reported at that path and not expanded further; primitives are never cut. A merge is a type of its own: below `n?: A & B`, a reference to `A` is expanded once more. So is a reference to a prop of a type that reaches itself through that prop (`d?: { x?: T.d }` gives `d`, `d.x`, `d.x.x` and `d.x.s`, `d.s`), cut where the reference repeats.

#### Options

```typescript
interface TFlattenOptions {
  /** Called for each field with a non-empty path. */
  onField?: (path: string, type: TAtscriptAnnotatedType, metadata: TMetadataMap) => void

  /** Metadata key to tag top-level array fields (e.g. 'mongo.__topLevelArray'). */
  topLevelArrayTag?: string

  /** When true, phantom-typed properties are skipped. Included by default. */
  excludePhantomTypes?: boolean

  /** Whether to stop at a field: it is listed, its sub-paths are not. */
  stopAt?: (path: string, type: TAtscriptAnnotatedType) => boolean
}
```

**`onField`** is called for every field after it is added to the flat map. This is the hook point for domain-specific logic — for example, `@atscript/db-mongo` uses it to extract index definitions from field metadata:

```typescript
const flatMap = flattenAnnotatedType(collectionType, {
  topLevelArrayTag: 'mongo.__topLevelArray',
  excludePhantomTypes: true,
  onField: (path, _type, metadata) => {
    // read @index, @unique, @textSearch etc. from metadata
    prepareIndexesForField(path, metadata)
  },
})
```

**`topLevelArrayTag`** marks array fields that are direct properties of the root object (not arrays nested inside other arrays or unions). This is useful for systems like MongoDB that treat top-level arrays differently.

**`excludePhantomTypes`** controls whether [phantom](/packages/typescript/primitives#phantom) properties appear in the result. By default phantom types are included — form builders may want to render them as non-data UI elements (links, headings). Set to `true` when only data-bearing fields matter (e.g. database schemas).

**`stopAt`** (since 0.2.24) ends the walk at a field: the field is listed and `onField` runs for it, but nothing below it is. It is asked once per field with the field's own type (its metadata included), never for the root. The generated `.d.ts` of a database table uses it to stop at navigation properties:

```typescript
import { NAV_PROP_ANNOTATIONS } from '@atscript/core/nav'

const flatMap = flattenAnnotatedType(Post, {
  // `author` (a `@db.rel.to` field) is listed, `author.name` is not
  stopAt: (_path, type) => NAV_PROP_ANNOTATIONS.some(name => type.metadata.has(name)),
})
```

## Type Guards and Identity

- `isAnnotatedType(value)` — returns `true` if the value is a `TAtscriptAnnotatedType`
- `isAnnotatedTypeOfPrimitive(type)` — returns `true` if the type resolves to a primitive shape (not object or array). Recursively checks union/intersection/tuple members.
- `isPhantomType(def)` — returns `true` if the type is a [phantom](/packages/typescript/primitives#phantom) type (`kind === ''` and `designType === 'phantom'`)
- `isSameProp(a, b)` / `propBase(node)` — whether two nodes are the same field, also after an `annotate` block named an inherited property; see [Comparing fields](/plugin-development/runtime-metadata#comparing-fields)

## Default Data Generation

`createDataFromAnnotatedType()` creates a data object that conforms to an annotated type's shape. It supports four modes for controlling how values are resolved.

### Generated `toExampleData()` Method

When `exampleData: true` is set in the [plugin options](/packages/typescript/configuration#exampledata), each generated class includes a `toExampleData()` static method:

```typescript
import { Product } from './product.as'

// Uses @meta.example annotations, creates a new object each call
const example = Product.toExampleData()
```

This is equivalent to calling `createDataFromAnnotatedType(Product, { mode: 'example' })` manually. Without the plugin option, the method is not rendered in `.js` and the `.d.ts` declaration marks it as `@deprecated`.

### Basic Usage

```typescript
import { createDataFromAnnotatedType } from '@atscript/typescript/utils'

import { Product } from './product.as'

// Empty mode (default) — structural defaults only
const empty = createDataFromAnnotatedType(Product)
// { name: '', price: 0, tags: [] }

// Default mode — reads @meta.default annotations
const withDefaults = createDataFromAnnotatedType(Product, { mode: 'default' })

// Example mode — reads @meta.example annotations
const withExamples = createDataFromAnnotatedType(Product, { mode: 'example' })

// DB mode — reads @db.default and @db.default.increment/uuid/now annotations
const withDbDefaults = createDataFromAnnotatedType(Product, { mode: 'db' })
```

### Modes

| Mode        | Value source                                                                                  | Optional props                          |
| ----------- | --------------------------------------------------------------------------------------------- | --------------------------------------- |
| `'empty'`   | Structural defaults (`''`, `0`, `false`, `[]`, `{}`)                                          | Always skipped                          |
| `'default'` | `@meta.default` annotations                                                                   | Skipped unless annotated                |
| `'example'` | `@meta.example` annotations                                                                   | Always included                         |
| `'db'`      | `@db.default` (parsed) or `@db.default.increment`/`uuid`/`now` (returns function name string) | Skipped unless annotated                |
| `function`  | Custom resolver callback                                                                      | Skipped unless resolver returns a value |

### Annotations

`@meta.default` and `@meta.example` accept a string argument. For string fields, the value is used as-is. For other types, it is parsed as JSON:

```atscript
export interface User {
    @meta.default "unknown"
    name: string

    @meta.default "0"
    age: number

    @meta.example '{"street": "123 Main St", "city": "Springfield"}'
    address: Address

    @meta.example '["admin", "user"]'
    roles: string[]
}
```

When an annotation is set on a complex type (object, array) and passes validation, the entire subtree is used as-is — inner properties are not traversed. If validation fails, the annotation is ignored and the utility falls back to building from inner properties.

### Validation

All resolved values are validated against the full type definition (including `@expect.*` constraints). If a default or example value doesn't pass validation, it is silently ignored and the structural default is used instead.

### Custom Resolver

Pass a function to compute values per field:

```typescript
const data = createDataFromAnnotatedType(Product, {
  mode: (prop, path) => {
    if (path === 'name') return 'Custom Name'
    if (path === 'price') return 9.99
    return undefined // fall through to structural default
  },
})
```

The resolver receives the `TAtscriptAnnotatedType` for each field and the dot-separated path. Return `undefined` to use the structural default. Returned values are validated against the type — invalid values are skipped.

### Optional Props

Optional properties are **omitted** from the output (the key is not present in the object) unless the active mode provides a value for them. The exception is **`'example'` mode**, which always includes all optional props (using `@meta.example` annotations when available, structural defaults otherwise):

```atscript
export interface User {
    name: string
    @meta.default "buddy"
    nickname?: string
    bio?: string
}
```

```typescript
createDataFromAnnotatedType(User, { mode: 'empty' })
// { name: '' }  — both optional props omitted

createDataFromAnnotatedType(User, { mode: 'default' })
// { name: '', nickname: 'buddy' }  — bio omitted, nickname included

createDataFromAnnotatedType(User, { mode: 'example' })
// { name: '', nickname: '', bio: '' }  — all props included
```

### Arrays in Example Mode

In `'example'` mode, arrays generate **one sample item** from the element type instead of an empty array. This makes examples much more useful:

```typescript
// empty mode: { tags: [], items: [] }
// example mode: { tags: [''], items: [{ name: '', price: 0 }] }
```

If `@meta.example` is annotated on the array itself, that annotation takes priority over the generated item.

### Recursive Types

A recursive type (`next?: Node`, `children: Node[]`) is built down to the point where it would repeat. An optional prop leading back to a type being built is omitted (also in `'example'` mode), an array of it is empty, and a union takes its first branch that does not lead back. The result is always finite.

A runtime intersection of object types (built by hand) gets the props of all its members.

## Next Steps

- [Validation](/packages/typescript/validation) — validate data against annotated types
- [JSON Schema](/packages/typescript/json-schema) — generate JSON Schema from types
- [Serialization](/packages/typescript/serialization) — serialize types for transport
