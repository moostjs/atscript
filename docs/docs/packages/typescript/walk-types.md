# Walk a Type

A model is a tree: an object has fields, a field may be a list, and the list has a type for its items. If your code works with any model, for example to build a form, an export or a search, it has to go through this tree. Two functions help:

- [`flattenAnnotatedType()`](#flattenannotatedtype) gives you every field at any depth in one flat list. Start with it.
- [`forAnnotatedType()`](#forannotatedtype) handles one node by its kind. Take it if you need the tree itself.

For the fields of a single object you need neither: [Read Metadata](/packages/typescript/metadata-export) shows a plain loop.

All examples use this model:

```atscript
// src/order.as
export interface Address {
    @meta.label 'Street'
    street: string

    @meta.label 'City'
    city: string
}

export interface OrderLine {
    @meta.label 'Product'
    product: string

    @meta.label 'Quantity'
    quantity: number.int
}

export interface Order {
    @meta.label 'Email'
    customer: string.email

    @meta.label 'Ship to'
    shipTo: Address

    @meta.label 'Lines'
    lines: OrderLine[]

    @meta.label 'Status'
    status: 'open' | 'sent'

    @meta.label 'Add a line'
    addLine: phantom
}
```

`addLine` is a [`phantom`](/packages/typescript/primitives#phantom) field: it holds no data, and stands here for a button of a form.

## Get all fields as a list {#flattenannotatedtype}

```ts
// src/labels.ts
import { flattenAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

const fields = flattenAnnotatedType(Order, { excludePhantomTypes: true })

for (const [path, field] of fields) {
  if (path) console.log(path, '=>', field.metadata.get('meta.label'))
}
```

```text
customer => Email
shipTo => Ship to
shipTo.street => Street
shipTo.city => City
lines => Lines
lines.product => Product
lines.quantity => Quantity
status => Status
```

The result is a `Map`. The key is the path of the field, the value is its type, with its metadata, its `optional` flag and its `validator()`. The model itself is there too, under the path `''`.

| In the model | In the list |
|---|---|
| an object | its own entry, and one for each field below it |
| a list | its own entry. The fields of its items follow without an index: `lines.product` |
| a union or a tuple of objects | its own entry, and the fields of all its members |
| the same path in several members | one entry, a union of their types |
| a type that contains itself (`parent?: Category`) | one entry where it comes back, and nothing below it |
| [dynamic keys](/packages/typescript/interfaces-types) such as `[*]: string` | nothing: they have no fixed path |
| a [`phantom`](/packages/typescript/primitives#phantom) field | an entry, unless you set `excludePhantomTypes` |

### Options

| Option | Default | Meaning |
|---|---|---|
| `excludePhantomTypes` | `false` | leaves out `phantom` fields, which hold no data |
| `stopAt(path, type)` | none | return `true` to list this field but nothing below it |
| `onField(path, type, metadata)` | none | runs for each field after everything below it. For a union it runs for each member first, then for the union |
| `topLevelArrayTag` | none | a metadata name. It is set to `true` on every list that is not inside another list or a union, in the result only and not in your model |

`stopAt` helps where a model refers to other large models:

```ts
// src/short-list.ts
import { flattenAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

const fields = flattenAnnotatedType(Order, {
  stopAt: (path, type) => type.id === 'Address',
})

fields.has('shipTo') // true
fields.has('shipTo.street') // false
```

## Handle each kind of type {#forannotatedtype}

`forAnnotatedType()` looks at one node and calls the handler for its kind. It does not go deeper by itself: your handlers do that, with the parts of the node. This function writes any model as a line of text:

```ts
// src/describe.ts
import { forAnnotatedType, type TAtscriptAnnotatedType } from '@atscript/typescript/utils'

type Node = TAtscriptAnnotatedType

export function describe(node: Node, above: Node['type'][] = []): string {
  // A type that contains itself: write its name and stop
  if (above.includes(node.type)) return node.id ?? '…'
  const below = (child: Node) => describe(child, [...above, node.type])

  return forAnnotatedType(node, {
    final: ({ type }) => (type.value === undefined ? type.designType : JSON.stringify(type.value)),
    phantom: () => 'no data',
    object: ({ type }) =>
      `{ ${[...type.props].map(([name, prop]) => `${name}: ${below(prop)}`).join(', ')} }`,
    array: ({ type }) => `list of ${below(type.of)}`,
    tuple: ({ type }) => `[${type.items.map(below).join(', ')}]`,
    union: ({ type }) => type.items.map(below).join(' or '),
    intersection: ({ type }) => type.items.map(below).join(' and '),
  })
}
```

```ts
// src/show.ts
import { describe } from './describe'
import { Order } from './order.as'

describe(Order.type.props.get('shipTo')!) // '{ street: string, city: string }'
describe(Order.type.props.get('status')!) // '"open" or "sent"'
describe(Order.type.props.get('lines')!) // 'list of { product: string, quantity: number }'
```

| Handler | For | What `type` holds |
|---|---|---|
| `final` | a primitive or a literal | `designType` (`'string'`, `'number'`, …), and `value` for a literal |
| `object` | an object | `props`, a `Map` from name to node, and `propsPatterns` for dynamic keys |
| `array` | a list | `of`, the node of the items |
| `union` | `A \| B`, also `string \| null` | `items`, one node for each member |
| `tuple` | `[A, B]` | `items`, one node for each position |
| `intersection` | `A & B` that could not be merged into one type | `items` |
| `phantom` (optional) | a `phantom` field | the same as `final`. Without this handler, `final` gets these fields |

- **All handlers except `phantom` are required**, so TypeScript reminds you of a kind that you forgot. All must return the same type.
- **A type may contain itself**, such as a category with a parent category. Your own walk must stop there, as `describe` does with `above`. Without this it never ends.
- **An intersection is rare.** Atscript merges `A & B` of two objects into one object when it compiles the model.

The fields of a node are listed in [Runtime Types](/packages/typescript/type-definitions).

## Next steps

- [Read Metadata](/packages/typescript/metadata-export): labels, rules and tags of a field
- [Default and Example Data](/packages/typescript/create-data): an object that fits a model
- [Runtime Types](/packages/typescript/type-definitions): every property of a node, and type guards
