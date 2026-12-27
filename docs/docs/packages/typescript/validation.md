# Validate Data

Every type of an `.as` file can check data at runtime. You need it wherever data comes from outside your code: a request, a form, a file, a message from a queue.

```atscript
// src/order.as
export interface Address {
    city: string

    @expect.pattern '^[0-9]{5}$'
    zip: string
}

export interface Order {
    @expect.minLength 2
    customer: string

    email: string.email

    @expect.min 1
    quantity: number.int

    address: Address

    note?: string
}
```

```ts
// src/save-order.ts
import { Order } from './order.as'

const validator = Order.validator()

export function saveOrder(data: unknown) {
  if (!validator.validate(data, true)) {
    return { errors: validator.errors }
  }
  return { saved: data.customer } // TypeScript knows that data is an Order
}
```

With `{ customer: 'A', email: 'ann@example.com', quantity: 0, address: { city: 'Berlin', zip: '10115' } }` the function returns two errors:

```json
[
  {
    "path": "customer",
    "message": "Expected minimum length of 2 characters, got 1 characters",
    "code": "MIN_LENGTH",
    "params": { "min": 2, "actual": 1 }
  },
  {
    "path": "quantity",
    "message": "Expected minimum 1, got 0",
    "code": "MIN",
    "params": { "min": 1, "actual": 0 }
  }
]
```

The rules come from the model: the types, types with a built-in rule such as `string.email`, and `@expect.*` annotations. All of them are in [Validation Rules](/packages/typescript/validation-rules). The fields of an error are explained in [Errors and Messages](/packages/typescript/validation-errors).

## Return `false` or throw

| Call | When the data is wrong |
|---|---|
| `validator.validate(data, true)` | returns `false`; the errors are in `validator.errors` |
| `validator.validate(data)` | throws a `ValidatorError`; the errors are in `error.errors` |

Both return `true` when the data is right. Throw when one place in your app turns errors into an answer:

```ts
// src/parse-order.ts
import { ValidatorError } from '@atscript/typescript/utils'
import { Order } from './order.as'

const validator = Order.validator()

export function parseOrder(data: unknown): Order {
  validator.validate(data)
  return data as Order
}

try {
  parseOrder({ customer: 'A' })
} catch (error) {
  if (error instanceof ValidatorError) {
    console.log(error.message) // customer: Expected minimum length of 2 characters, got 1 characters
    console.log(error.errors.length) // 4
  }
}
```

TypeScript narrows `data` only where the result is used, as in `if (validator.validate(data, true))`. After a call on a line of its own you need `as Order`.

## What passes without options

| Data | Result |
|---|---|
| a field that the model does not have | error `UNEXPECTED_PROPERTY` |
| a required field is missing | error |
| an optional field is missing, `undefined` or `null` | passes |
| `'2'` where a number belongs | error: the validator never converts a value |
| `NaN` or `Infinity` where a number belongs | error |

Two of these surprise many people:

- **Extra fields are refused.** The next section shows how to allow or remove them.
- **`null` passes for an optional field**, although the TypeScript type says `note?: string`. So test with `if (order.note)` or `order.note == null`, not with `order.note === undefined`. The only exception is an optional field with [`@meta.required`](/packages/typescript/validation-rules#required-values): it refuses `null`.

To turn `'2'` into `2`, or to trim a string before the check, see [Convert and Clean Input](/packages/typescript/clean-input).

## Allow or remove extra fields

```ts
const validator = Order.validator({ unknownProps: 'strip' })
```

`'strip'` deletes the extra fields, `'ignore'` leaves them in the data without an error, and `'error'` is the default.

::: warning `'strip'` changes your object
It deletes the fields from the object you pass, at every level. It does so only when all of the data is valid: after a failed check the object is as before. Pass a copy (`structuredClone(data)`) if you still need the original.
:::

The option is for the whole model. When only one object may have extra fields, for example the data of another program, write it in the model: [`@expect.unknownProps`](/packages/typescript/validation-rules#unknown-fields).

## Check without changing the object {#check-only}

A model with `@expect.unknownProps 'strip'` removes fields even if you give no option. If you only want to know whether the data is valid, for example while a user still edits it, use a `CheckOnlyValidator`:

```ts
import { CheckOnlyValidator } from '@atscript/typescript/utils'
import { Order } from './order.as'

const validator = new CheckOnlyValidator(Order, { unknownProps: 'ignore' })
```

It has the same methods, options and errors, but never changes your object: fields to remove just pass. If you give it `unknownProps`, your option also wins over `@expect.unknownProps` in the model, at every level. So with `'ignore'`, an extra field is never an error.

## Check a partial update

A request that changes one field has no other fields. With `partial`, a missing field is not an error:

```ts
const validator = Order.validator({ partial: true })

validator.validate({ quantity: 3 }, true) // true
validator.validate({ quantity: 0 }, true) // false: the rules still apply
validator.validate({ address: { city: 'Rome' } }, true) // false: address.zip is missing
```

`true` is only for the fields of the object itself. With `partial: 'deep'`, fields of nested objects may be missing too, so the last example passes. A [function](/packages/typescript/validation-reference#partial) can decide for each object.

In a Moost handler, [`@ValidateWith({ partial: true })`](/packages/moost-validator/#validate-with) does this for one argument.

TypeScript still narrows the data to a full `Order`. Give it the right type yourself: `validator.validate<Partial<Order>>(data, true)`.

## Check a list or a single value

A `type` has a validator as well:

```atscript
// src/values.as
import { Order } from './order'

export type Orders = Order[]
export type Email = string.email
```

```ts
import { Email, Orders } from './values.as'

Email.validator().validate('ann@example.com', true) // true
Orders.validator().validate([], true) // true
```

For an item of a list, the path of the error starts with its position: `1.quantity`.

## Good to know

- **Create the validator once**, outside the function that uses it. You can use it again and again: each call starts with an empty list of errors.
- **The list ends after 10 errors.** For a long form, raise the limit: `Order.validator({ errorLimit: 100 })`.
- **A server that checks a lot of data** gets faster with [compiled validators](/packages/typescript/compiled-validators). The results stay the same.
- **In a Moost app** you do not call the validator yourself: [`@atscript/moost-validator`](/packages/moost-validator/) checks the arguments of your handlers.
- **NestJS, tRPC, TanStack Form** and other libraries take a [Standard Schema](/packages/typescript/standard-schema). `toStandardSchema(Order)` makes one.

## Next steps

- [Errors and Messages](/packages/typescript/validation-errors): write your own texts, show them in a form
- [Validation Rules](/packages/typescript/validation-rules): every rule you can put into a model
- [Validator Reference](/packages/typescript/validation-reference): all options and error codes
