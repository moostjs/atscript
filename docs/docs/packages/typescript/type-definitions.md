# Runtime Types

A model such as `Order` is an object that your code can read while it runs. This page lists what is in this object, and the TypeScript types and guards that belong to it. To read labels and rules, start with [Read Metadata](/packages/typescript/metadata-export).

## The annotated type

Every model, every field and every item of a list or union is the same kind of object, a `TAtscriptAnnotatedType`. The docs call it a **node**.

| Property | What it is |
|---|---|
| `type` | the structure: its [kind](#kinds) and its parts |
| `metadata` | a `Map` with the annotations: `metadata.get('meta.label')` |
| `validator(options?)` | makes a [validator](/packages/typescript/validation) for this node, also for a single field |
| `optional` | `true` for a field with `?` |
| `id` | the name of the type, such as `'Address'`. A field that refers to `Address` has it too. Unnamed types, such as `string` or `{ a: string }`, have none |
| `ref` | set on a node that refers to another type: `ref.type()` returns that type, and `ref.field` the path for a reference such as `Customer.id`, otherwise `''` |

```ts
// src/read-order.ts
import { Order } from './order.as'

const shipTo = Order.type.props.get('shipTo')!

shipTo.id // 'Address'
shipTo.optional // true
shipTo.ref?.type().id // 'Address'
Order.type.props.get('customer')!.validator().validate('ada', true) // false
```

The example uses this model:

```atscript
// src/order.as
export interface Address {
    city: string
}

export interface Order {
    customer: string.email
    shipTo?: Address
}
```

A field that refers to a named type shares the structure of that type. Read these objects, but do not change them; [Runtime Metadata](/plugin-development/runtime-metadata) explains what a change would affect.

## Kinds

`node.type.kind` says what the node is. The other properties of `node.type` depend on it:

| `kind` | For | Properties | TypeScript type |
|---|---|---|---|
| `''` | a primitive or a literal | `designType`, and `value` for a literal | `TAtscriptTypeFinal` |
| `'object'` | an interface or `{ … }` | `props`, a `Map` from name to node; `propsPatterns`, a list of `{ pattern, def }` for dynamic keys | `TAtscriptTypeObject` |
| `'array'` | `T[]` | `of`, the node of the items | `TAtscriptTypeArray` |
| `'union'` | `A \| B` | `items` | `TAtscriptTypeComplex` |
| `'tuple'` | `[A, B]` | `items` | `TAtscriptTypeComplex` |
| `'intersection'` | `A & B`, if it could not be merged into one type | `items` | `TAtscriptTypeComplex` |

- `designType` is `'string'`, `'number'`, `'boolean'`, `'decimal'`, `'long'`, `'null'`, `'undefined'`, `'never'`, `'phantom'` or `'any'` (written `unknown` in the model).
- `type.tags` is a `Set` with the names of the primitive: `string.email` has `'string'` and `'email'`.

[`forAnnotatedType()`](/packages/typescript/walk-types#forannotatedtype) calls a function of yours for each kind, with the right TypeScript type.

## TypeScript types

| Type | What it gives |
|---|---|
| `Order` | the data, like any interface |
| `typeof Order` | the model object |
| `TAtscriptAnnotatedType` | any node. Use it for functions that accept every model |
| `TAtscriptDataType<typeof Order>` | the data type of a model, for generic code |

A function that works with every model, and returns the right type:

```ts
// src/parse.ts
import type { TAtscriptAnnotatedType, TAtscriptDataType } from '@atscript/typescript/utils'

export function parse<T extends TAtscriptAnnotatedType>(model: T, json: string) {
  const data: unknown = JSON.parse(json)
  model.validator().validate(data) // throws if the data is wrong
  return data as TAtscriptDataType<T>
}
```

```ts
// src/use-parse.ts
import { Order } from './order.as'
import { parse } from './parse'

const order = parse(Order, '{ "customer": "ada@example.com" }')
order.customer.toUpperCase() // 'ADA@EXAMPLE.COM'
```

## Type guards

| Function | `true` for |
|---|---|
| `isAnnotatedType(value)` | a node, and nothing else |
| `isPhantomType(node)` | a [`phantom`](/packages/typescript/primitives#phantom) field, which holds no data |
| `isAnnotatedTypeOfPrimitive(node)` | a primitive or a literal, and a union, tuple or intersection made of these only |
| `isSameProp(a, b)` | two nodes that are the same field, also after an `annotate` block changed one of them. See [Comparing fields](/plugin-development/runtime-metadata#comparing-fields) |

All of them come from `@atscript/typescript/utils`. The complete list is on the [API](/packages/typescript/api) page.

## Next steps

- [Walk a Type](/packages/typescript/walk-types): go through all fields of any model
- [Default and Example Data](/packages/typescript/create-data): an object that fits a model
- [Send Types to a Client](/packages/typescript/serialization): turn a model into JSON and back
