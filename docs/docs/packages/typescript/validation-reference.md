# Validator Reference

All options, methods and error codes of the validator. To learn how to use it, start with [Validate Data](/packages/typescript/validation).

## Create a validator

```ts
import { Order } from './order.as'

const validator = Order.validator({ unknownProps: 'strip' })
```

A type that you build or receive at runtime works the same way. `new Validator(type, options)` does the same as `type.validator(options)`:

```ts
import { deserializeAnnotatedType, Validator } from '@atscript/typescript/utils'
import type { TSerializedAnnotatedType } from '@atscript/typescript/utils'

export async function loadValidator(url: string) {
  const json = (await (await fetch(url)).json()) as TSerializedAnnotatedType
  return new Validator(deserializeAnnotatedType(json))
}
```

A validator keeps no state between two calls except `errors`, so one instance is enough for the whole app.

## `validate()`

```ts
validate<T = Order>(value: any, safe?: boolean, context?: unknown): value is T
```

| Argument | Meaning |
|---|---|
| `value` | the data to check. It is changed only by `unknownProps: 'strip'`, as an option or [in the model](/packages/typescript/validation-rules#unknown-fields) |
| `safe` | `true`: return `false` for wrong data. Otherwise throw a `ValidatorError` |
| `context` | any value for your [plugins](/packages/typescript/validator-plugins#pass-a-context), for example the current user |

It returns `true` for valid data, and TypeScript then knows the type of `value`: that of the model, here `Order`, or the one you name, as in `validate<Partial<Order>>(…)`. The errors of the last call are in `validator.errors`; [Errors and Messages](/packages/typescript/validation-errors#what-an-error-contains) explains their fields.

`ValidatorError` extends `Error`. Its `errors` is the list, its `message` the first error as `path: message`, and its `name` is `Validation Error`. Import it from `@atscript/typescript/utils`.

Data that contains itself cannot be checked: a cycle ends with `Maximum call stack size exceeded`. Data from JSON never has one.

## Options

| Option | Default | Meaning |
|---|---|---|
| [`partial`](#partial) | `false` | which required fields may be missing |
| [`unknownProps`](#unknownprops) | `'error'` | what happens to fields that the model does not have |
| `errorLimit` | `10` | stop after this many errors |
| [`skipList`](#skiplist) | none | paths that are not checked |
| [`replace`](#replace) | none | check a field against another type |
| [`plugins`](/packages/typescript/validator-plugins) | `[]` | your own rules |
| `translate` | none | translates the messages, see [Translate Texts](/packages/typescript/i18n) |

### `partial`

| Value | A missing field is allowed |
|---|---|
| `false` | nowhere |
| `true` | in the object itself, not in nested ones |
| `'deep'` | at every level |
| `(type, path) => boolean` | in each object for which the function returns `true` |

The function gets the type of an object and its path, `''` for the outermost one. Here only the fields of the address may be missing:

```ts
const validator = Order.validator({ partial: (type, path) => path === 'address' })
```

### `unknownProps`

| Value | A field that the model does not have |
|---|---|
| `'error'` | is an `UNEXPECTED_PROPERTY` error |
| `'ignore'` | stays, without an error |
| `'strip'` | is deleted from your object, once the whole value has passed |

In a union, `'strip'` deletes the fields that are unknown to the type that matched.

An object with [`@expect.unknownProps`](/packages/typescript/validation-rules#unknown-fields) in the model does not follow the option. Only in a [`CheckOnlyValidator`](/packages/typescript/validation#check-only) does the option win.

In a type made by [`fromJsonSchema()`](/packages/typescript/json-schema-import) from an `allOf`, each part is checked on its own. A field that only another part has is unknown to it, so `'error'` refuses it and `'strip'` deletes it. Use `'ignore'` for such types. An intersection in an `.as` file does not have this problem.

### `skipList`

A `Set` of paths. These fields are not checked, whatever they contain, and `'strip'` does not delete them:

```ts
const validator = Order.validator({ skipList: new Set(['email', 'address.zip']) })
```

In a list, the path has the position of the item (`lines.0.quantity`). To skip a field in all items, use a [plugin](/packages/typescript/validator-plugins).

### `replace`

A function that can give another type for a field. Use it when a model leaves a field open and only your code knows its type:

```atscript
// src/event.as
export interface Event {
    name: string
    payload: unknown
}

export interface OrderPlaced {
    orderId: string.uuid
}
```

```ts
import { Event, OrderPlaced } from './event.as'

const validator = Event.validator({
  replace: (type, path) => (path === 'payload' ? OrderPlaced : type),
})
```

Return `type` for everything that stays as it is.

::: warning One answer for each type
The function is called once for each type of the model, and the validator keeps the answer. If two fields have the same named type, the second one gets the answer of the first, and your function never sees its path.
:::

## Error codes

Every built-in error has one of these codes. `{…}` in the text is filled from `params`.

| Code | Default text | `params` |
|---|---|---|
| `REQUIRED` | `Must not be empty` | |
| `REQUIRED_CHECKED` | `Must be checked` | |
| `TYPE` | `Expected {expected}, got {actual}` | `expected`, `actual`: names of types |
| `TYPE_ARRAY` | `Expected array` | `actual` |
| `TYPE_OBJECT` | `Expected object` | `actual` |
| `TYPE_DECIMAL` | `Expected string (decimal), got {actual}` | `actual` |
| `TYPE_LONG` | `Expected string (long), got {actual}` | `actual` |
| `NOT_FINITE` | `Expected finite number, got {actual}` | `actual`: `'NaN'`, `'Infinity'` or `'-Infinity'` |
| `DECIMAL_FORMAT` | `Invalid decimal format: "{value}"` | `value` |
| `LONG_FORMAT` | `Invalid long: "{value}" (an integer from -9223372036854775808 to 9223372036854775807, no "+" or leading zeros)` | `value` |
| `LITERAL` | `Expected {expected}, got {actual}` | `expected`: the fixed value, `actual` |
| `UNION` | `Value does not match any of the allowed types: {expected}` | `expected` |
| `UNION_DISCRIMINATOR` | `Expected one of {allowed}, got {actual}` | `property`, `allowed`: a list, `actual` |
| `UNEXPECTED_PROPERTY` | `Unexpected property` | `property` |
| `TUPLE_LENGTH` | `Expected array of length {length}` | `length` |
| `MIN_LENGTH` | `Expected minimum length of {min} characters, got {actual} characters` | `min`, `actual` |
| `MAX_LENGTH` | `Expected maximum length of {max} characters, got {actual} characters` | `max`, `actual` |
| `MIN_ITEMS` | `Expected minimum length of {min} items, got {actual} items` | `min`, `actual` |
| `MAX_ITEMS` | `Expected maximum length of {max} items, got {actual} items` | `max`, `actual` |
| `UNIQUE_ITEMS` | `Duplicate items are not allowed` | |
| `MIN_KEYS` | `Expected at least {min} properties, got {actual}` | `min`, `actual` |
| `MAX_KEYS` | `Expected at most {max} properties, got {actual}` | `max`, `actual` |
| `PATTERN` | `Value is expected to match pattern "{pattern}"` | `pattern`, and `flags` if there are any |
| `INT` | `Expected integer, got {actual}` | `actual` |
| `MIN` | `Expected minimum {min}, got {actual}` | `min`, `actual` |
| `MAX` | `Expected maximum {max}, got {actual}` | `max`, `actual` |
| `EXCLUSIVE_MIN` | `Expected greater than {min}, got {actual}` | `min`, `actual` |
| `EXCLUSIVE_MAX` | `Expected less than {max}, got {actual}` | `max`, `actual` |
| `EMAIL` | `Invalid email format.` | |
| `PHONE` | `Invalid phone number format.` | |
| `DATE` | `Invalid date format.` | |
| `DAY` | `Expected a real day such as 2026-12-31.` | |
| `ISO_DATE` | `Invalid ISO date format.` | |
| `UUID` | `Invalid UUID format.` | |
| `URL` | `Invalid URL format.` | |
| `IPV4` | `Invalid IPv4 address.` | |
| `IPV6` | `Invalid IPv6 address.` | |
| `IP` | `Invalid IP address.` | |
| `NEVER` | `No value is allowed here` | |
| `CUSTOM` | the text of your [plugin](/packages/typescript/validator-plugins#report-your-own-error) | |

For `null`, the `actual` of the codes that start with `TYPE` is `'object'`, but the text says `got null`.

In the text of `UNION`, fixed values and `null` stand as they are, at most ten: `… allowed types: "free", "pro"`. In `params.expected` they are `[string(0)], [string(1)]`. If the value fits one type of the union and breaks one rule there, the text is that of the rule. See [Errors of a union](/packages/typescript/validation-errors#errors-of-a-union).

`NEVER` comes from a field of type `never`: the model combines two types that no value can match.

From `@atscript/typescript/utils` you can import the table as `VALIDATOR_MESSAGES` (code → English text), the codes as `VALIDATOR_ERROR_CODES`, and the type `TValidatorErrorCode`.

### Custom message for a wrong type

`@expect.message` sets it. See [Write your own message](/packages/typescript/validation-errors#write-your-own-message).

### Translating errors

`localizeErrors()` and the option `translate` do it. See [Translate Texts](/packages/typescript/i18n).

## Next steps

- [Validation Rules](/packages/typescript/validation-rules): the annotations behind the codes
- [Convert and Clean Input](/packages/typescript/clean-input): `coerceForType()` and `normalizeForType()`
- [Validation Specification](/plugin-development/validation-spec): for authors of a validator in another language
