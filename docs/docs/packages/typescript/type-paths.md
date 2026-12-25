# Reuse a Field

A field can take its type from a field of another type. You name the type, a dot, and the field:

```atscript
// src/order.as
import { Customer } from './customer'

export interface Order {
    customerId: Customer.id
    shipTo: Customer.address
    city?: Customer.address.city
}
```

```atscript
// src/customer.as
export interface Customer {
    @meta.label 'Customer number'
    id: string.uuid

    address: {
        @meta.label 'City'
        @expect.minLength 2
        city: string
    }
}
```

`customerId` is a UUID with the label `Customer number`. If `Customer.id` changes one day, `customerId` changes with it. In TypeScript you would write `Customer['id']`. In a model you need this form only for a name with other characters: `Customer['first-name']`.

## What comes along

- **The type and the annotations** of the field. An annotation that you write above the new field wins over the same one from the other type.
- **Not the `?`.** Whether a field may be missing is decided where you write it: `bio: Customer.bio` is required, also if `bio?` is optional in `Customer`.
- **Not these four annotations:** `@meta.id`, `@meta.required`, `@meta.default` and `@meta.readonly`. They describe the field in its own type.

::: warning A required text is no longer required
`string.required` is a `string` with `@meta.required`. So `name: Customer.name` accepts an empty text, even if `Customer.name` is a `string.required`. Write `@meta.required` above the new field as well: the compiler warns if it is missing.
:::

## Through a union

A path can go through a union. It takes the types that have the field, and skips the others, such as `null`:

```atscript
export interface EmailContact {
    info: {
        label: string.email
    }
}

export interface PhoneContact {
    info: {
        label: string.phone
        extension: string
    }
}

export type Contact = EmailContact | PhoneContact | null

export interface Message {
    to: Contact.info.label
    extension: Contact.info.extension
}
```

- `to` is an email address or a phone number, because two types have this field.
- `extension` is the `string` of `PhoneContact`, the only type that has it.

If no type has the field, the compiler reports `Unknown member "…"`.

## What a path cannot do

- **Go into a list.** For `items: { sku: string }[]`, the path `Order.items` works, but `Order.items.sku` does not. Give the item a name (`interface OrderItem`), and use `OrderItem.sku`.
- **Lead back to itself.** The compiler reports `Circular chain reference`. Write the type of the field directly.

What happens when annotations from other files meet a path through a union is in the [Merge Rules](/packages/typescript/merge-rules#type-paths).

## Next steps

- [Extend and Combine Types](/packages/typescript/combine-types): take over all fields of a type
- [Imports and Exports](/packages/typescript/imports-exports)
