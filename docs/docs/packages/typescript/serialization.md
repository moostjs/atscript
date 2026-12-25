# Send Types to a Client

A server can send a model to the browser as JSON. The browser turns it back into a type, with validator, labels and rules, and does not need the `.as` file. This is how one general form or table can show any model that the server knows. Atscript DB does it for every table that it serves: see [its `/meta` answer](https://db.atscript.dev/http/meta).

```atscript
// src/order.as
export interface Customer {
    id: string

    @meta.label 'Name'
    name: string
}

@meta.label 'Order'
export interface Order {
    @meta.label 'Email'
    email: string.email

    @meta.label 'Quantity'
    @expect.min 1
    quantity: number.int

    @meta.sensitive
    margin?: number

    customerId: Customer.id
}
```

On the server, make the JSON once and send it as often as you need:

```ts
// src/server.ts
import { createServer } from 'node:http'
import { serializeAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

const orderType = JSON.stringify(serializeAnnotatedType(Order))

createServer((request, response) => {
  response.setHeader('content-type', 'application/json')
  response.end(orderType)
}).listen(3000)
```

In the browser, make a type of it again:

```ts
// src/client.ts
import { deserializeAnnotatedType } from '@atscript/typescript/utils'

const response = await fetch('/types/order')
const Order = deserializeAnnotatedType(await response.json())

const validator = Order.validator()
validator.validate({ email: 'ada', quantity: 1, customerId: 'c1' }, true) // false
validator.errors[0].message // 'Invalid email format.'
```

## What the client gets

The result works like the model: [validate](/packages/typescript/validation) with it, [read its metadata](/packages/typescript/metadata-export), [walk through it](/packages/typescript/walk-types), or make a [JSON Schema](/packages/typescript/json-schema). Four things are different:

- **TypeScript does not know the shape of the data.** The type arrives while the program runs.
- **The methods `toJsonSchema()` and `toExampleData()` are missing.** Use the functions `buildJsonSchema()` and `createDataFromAnnotatedType()`.
- **It is a copy.** A later change of the type on the server does not reach it.
- **Both sides need versions of `@atscript/typescript` that fit together.** If they do not, `deserializeAnnotatedType()` throws `Unsupported serialized type version`. So do not store the JSON for a long time. Make it again from the model.

## Choose what is sent

By default **every annotation is sent**, also those that are meant for the server only. The client can read them all, so leave out what it must not know:

```ts
// src/public-type.ts
import { serializeAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

const withoutSome = serializeAnnotatedType(Order, {
  ignoreAnnotations: ['meta.sensitive', 'db.table'],
})

const onlySome = serializeAnnotatedType(Order, {
  processAnnotation: ({ key, value }) => {
    if (key.startsWith('meta.') || key.startsWith('expect.')) return { key, value }
    return undefined // not sent
  },
})
```

This removes annotations, not fields: `margin` itself is still in the type. To hide a field, send a model that does not have it.

Without the `@expect.*` annotations, the validator of the client accepts more than the one of the server.

| Option | Default | Meaning |
|---|---|---|
| `ignoreAnnotations` | none | a list of names to leave out |
| `processAnnotation(context)` | none | runs for each annotation that is left. It returns `{ key, value }`, also with other contents, or `undefined` to leave it out |
| `annotationOverrides(type)` | none | [adds, replaces or removes](#change-annotations-for-one-answer) annotations of one node |
| `refDepth` | `0` | how much of the [types that a field refers to](#send-the-types-that-a-field-refers-to) is sent |

`processAnnotation` gets `key`, `value`, the `path` of the field as a list, such as `['address', 'city']`, and the [`kind`](/packages/typescript/type-definitions#kinds) of its type.

### Change annotations for one answer

`annotationOverrides` gets each [node](/packages/typescript/type-definitions#the-annotated-type) of the model: the model itself, its fields, and the types inside them. Return the annotations that are different, or `undefined`:

```ts
// src/override.ts
import { serializeAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

const email = Order.type.props.get('email')

const forGuests = serializeAnnotatedType(Order, {
  annotationOverrides: type => {
    if (type === email) return { 'meta.label': 'Your email', 'expect.pattern': undefined }
    return undefined
  },
})
```

A value of `undefined` removes the annotation. The model itself does not change. The other two options run after this one, so they can still leave out what you added. Return the same result each time for the same node: a type that is used in several places is sent only once.

## Send the types that a field refers to

`customerId: Customer.id` is a text, but the model also knows that it refers to `Customer`. A client can use this, for example to offer a list of customers, as the [pickers of Atscript UI](https://ui.atscript.dev/forms/references) do. It is not sent unless you set `refDepth`:

| `refDepth` | For `customerId`, the client gets |
|---|---|
| `0` | nothing about `Customer` |
| `0.5` | the name `Customer` and the annotations of the interface |
| `1` | the whole type `Customer`, with its fields |
| `1.5` | the same, and for the references inside `Customer` the names and annotations |
| `2` and so on | one level more each time |

```ts
// src/references.ts
import { deserializeAnnotatedType, serializeAnnotatedType } from '@atscript/typescript/utils'
import { Order } from './order.as'

const received = deserializeAnnotatedType(serializeAnnotatedType(Order, { refDepth: 0.5 }))

if (received.type.kind === 'object') {
  const ref = received.type.props.get('customerId')?.ref
  ref?.field // 'id'
  ref?.type().id // 'Customer'
}
```

`0.5` keeps the JSON small, and is enough if the client only needs to know which type is meant. This is about references. A field that contains another type, such as `address: Address`, always comes with the whole type.

If the argument of an annotation is a type, the client gets the name of that type: `{ id: 'Customer' }`. With `refDepth` above `0` it also gets its annotations.

## Next steps

- [Translate Texts](/packages/typescript/i18n): send labels in the language of the user
- [Atscript UI](https://ui.atscript.dev/guide/what): forms and tables that work with such types
- [Served Types Specification](/plugin-development/served-types-spec): the JSON format in detail, for clients in other languages
