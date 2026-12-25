# Default and Example Data

`createDataFromAnnotatedType()` makes an object that has all the fields of a model: an empty one for a new form, one with your default values, or an example for a document or a test.

```atscript
// src/order.as
export interface Order {
    @meta.example 'ada@example.com'
    customer: string.email

    @meta.default '1'
    @meta.example '3'
    quantity: number.int

    @meta.default 'open'
    status: 'open' | 'sent'

    @meta.example '["gift", "fragile"]'
    tags: string[]

    @meta.default 'Leave it at the door'
    note?: string

    coupon?: string
}
```

```ts
// src/new-order.ts
import { createDataFromAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

const empty = createDataFromAnnotatedType(Order)
// { customer: '', quantity: 0, status: 'open', tags: [] }

const fresh = createDataFromAnnotatedType(Order, { mode: 'default' }) as Order
// { customer: '', quantity: 1, status: 'open', tags: [], note: 'Leave it at the door' }

const example = createDataFromAnnotatedType(Order, { mode: 'example' }) as Order
// { customer: 'ada@example.com', quantity: 3, status: 'open', tags: ['gift', 'fragile'], note: '', coupon: '' }
```

The result has the type `unknown`, because it has the shape of the model but not always valid values: an empty `customer` is not an email address. Cast it, and validate it before you save it.

## Modes

| `mode` | Values come from | Optional fields |
|---|---|---|
| `'empty'` (default) | the empty values below | left out |
| `'default'` | `@meta.default` | only those with a default |
| `'example'` | `@meta.example` | all |
| `'db'` | `@db.default` and its relatives, from [Atscript DB](https://db.atscript.dev/api/defaults). For a value that the database makes itself, you get its name: `'increment'`, `'uuid'` or `'now'` | only those with a default |
| a function | [your function](#your-own-values) | only those for which it returns a value |

A field without a value in the chosen mode gets its empty value:

| Type | Empty value |
|---|---|
| `string`, `number`, `boolean` | `''`, `0`, `false` |
| an object | an object with the empty values of its fields |
| a list | `[]`. With `'example'` a list with one item |
| a tuple | one empty value for each position |
| a literal such as `'card'` | the literal |
| a union | the empty value of its first type: `''` for `string \| null`, `null` for `null \| string` |
| `unknown` | `null` |
| `decimal`, `long` | `undefined`, because there is no empty number. Give them a default such as `'0'` |
| `phantom` | the field is left out |

A model that contains itself does not go on forever. Where it would start again, an optional field is left out and a list stays empty.

## Write defaults and examples

`@meta.default` and `@meta.example` take a text. For a `string` field, this text is the value. For every other type it is read as JSON. If the result does not fit the field, the text itself is taken, so `'0.00'` works for a `decimal`:

```atscript
// src/settings.as
export interface Size {
    width: number
    height: number
}

export interface Settings {
    @meta.default 'My shop'
    title: string

    @meta.default 'true'
    public: boolean

    @meta.default '0.00'
    fee: decimal

    @meta.default '{ "width": 800, "height": 600 }'
    window: Size
}
```

- **A value for a whole object or list is taken as it is.** Defaults of the fields inside it are then not used.
- **A value that breaks a rule of the field is ignored without a message**, and the field gets its empty value; an object is then made from the defaults of its fields. So `@meta.default 'x'` on a field with `@expect.minLength 3` has no effect. If a default does not arrive, check this first.
- **A default is never filled in during validation.** It is only used by this function, and by tools that call it, such as the [forms of Atscript UI](https://ui.atscript.dev/forms/hello-world#start-values).

## Your own values

Pass a function to set values by yourself. It gets each field with its path. Return `undefined` for the empty value:

```ts
// src/fill-order.ts
import { createDataFromAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

const draft = createDataFromAnnotatedType(Order, {
  mode: (field, path) => {
    if (path === 'customer') return 'ada@example.com'
    if (field.type.kind === 'array') return ['new']
    return undefined
  },
})
// { customer: 'ada@example.com', quantity: 0, status: 'open', tags: ['new'] }
```

A value that does not fit the field is ignored here too. The function is also called for the model itself, with the path `''`.

## `toExampleData()`

With the plugin option [`exampleData`](/packages/typescript/plugin-options#exampledata), every generated type has this method. `Order.toExampleData?.()` gives the same as `mode: 'example'`.

## Next steps

- [Validate Data](/packages/typescript/validation): check the finished object
- [Walk a Type](/packages/typescript/walk-types): read the fields of any model
- [Annotations Reference](/packages/typescript/annotations-reference): all `@meta.*` annotations
