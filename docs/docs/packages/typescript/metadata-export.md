# Read Metadata

Every annotation in an `.as` file is still there while your program runs. So your code can build a form, a table heading or an export from the model, and the label stands in one place only.

```atscript
// src/order.as
export interface Address {
    @meta.label 'City'
    city: string
}

@meta.description 'An order from the web shop'
export interface Order {
    @meta.label 'Email'
    customer: string.email

    @meta.label 'Quantity'
    @expect.min 1
    @expect.max 100, 'Please call us for larger orders'
    quantity: number.int

    @meta.label 'Ship to'
    shipTo?: Address

    @meta.sensitive
    cardNumber: string

    tags: string[]
}
```

```ts
// src/read-labels.ts
import { Order } from './order.as'

Order.metadata.get('meta.description') // 'An order from the web shop'

const customer = Order.type.props.get('customer')
customer?.metadata.get('meta.label') // 'Email'
```

`Order.metadata` has the annotations of the interface itself. `Order.type.props` is a `Map` with all its fields, and each field has its own `metadata`, again a `Map`. The key is the name of the annotation without `@`.

If a field refers to a type with annotations, you get those too, for example `@meta.label` of a named type. What the field says itself wins. [Annotations](/packages/typescript/annotations#not-passed-on) lists the few that are not passed on.

## What `get()` returns

| Annotation | Value |
|---|---|
| without arguments: `@meta.sensitive` | `true` |
| with one argument: `@meta.label 'Email'` | the argument: `'Email'` |
| with several possible arguments: `@expect.max 100, 'Please call us …'` | an object: `{ maxValue: 100, message: 'Please call us …' }`. An argument that is not written is missing |
| one that may be repeated: `@expect.pattern`, `@meta.documentation` | a list, also if it is written once |
| not written | `undefined` |

Rules with an optional message, such as `@meta.required`, give an object too, `{}` if there is no message. So ask `metadata.has('meta.required')`, not for `true`.

TypeScript knows the names and values of all annotations in your project. It reads them from [`atscript.d.ts`](/packages/typescript/configuration#the-atscript-d-ts-file), which `asc -f dts` writes.

## List the fields of a model

```ts
// src/fields.ts
import { Order } from './order.as'

export const fields = [...Order.type.props].map(([name, field]) => ({
  name,
  label: field.metadata.get('meta.label') ?? name,
  required: !field.optional,
  secret: field.metadata.has('meta.sensitive'),
  max: field.metadata.get('expect.max')?.maxValue,
}))

fields[1] // { name: 'quantity', label: 'Quantity', required: true, secret: false, max: 100 }
```

## Ask what type a field has

A type such as `string.email` leaves its name in the `tags` of the field, so you can choose the right input:

```ts
// src/input-type.ts
import type { TAtscriptAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

export function inputType(field: TAtscriptAnnotatedType) {
  if (field.type.tags.has('email')) return 'email'
  if (field.type.tags.has('number')) return 'number'
  return 'text'
}

inputType(Order.type.props.get('customer')!) // 'email'
```

`customer` is a `string.email`, so its tags are `'string'` and `'email'`. For a field with several types, such as `string | null`, look at the tags of each type in `field.type.items`.

For whole forms and tables you do not have to do this yourself: [Atscript UI](https://ui.atscript.dev/guide/what) makes them from the model, with [an input for each type](https://ui.atscript.dev/forms/field-types).

## Read nested types

Go down through the type of the field. The property depends on its [kind](/packages/typescript/type-definitions#kinds):

```ts
// src/city-label.ts
import { Order } from './order.as'

const shipTo = Order.type.props.get('shipTo')
if (shipTo?.type.kind === 'object') {
  shipTo.type.props.get('city')?.metadata.get('meta.label') // 'City'
}
```

To visit all fields at any depth, use [`flattenAnnotatedType()`](/packages/typescript/walk-types#flattenannotatedtype).

## Do not change metadata

Several fields can share the same annotations, so a change with `metadata.set()` may show up in places that you did not expect. Write an [`annotate` block](/packages/typescript/ad-hoc-annotations) in an `.as` file instead. If you must change a type at runtime, read [Runtime Metadata](/plugin-development/runtime-metadata) first.

## Next steps

- [Walk a Type](/packages/typescript/walk-types): all fields of any model, at any depth
- [Send Types to a Client](/packages/typescript/serialization): use the metadata in the browser without the `.as` files
- [Translate Texts](/packages/typescript/i18n): labels in the language of the user
