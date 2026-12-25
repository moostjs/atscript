# Errors and Messages

A failed check gives a list of errors, one for each value that is wrong. This page shows what an error contains, how to write your own texts, and how to show errors in a form.

## What an error contains

```json
{
  "path": "address.zip",
  "message": "Value is expected to match pattern \"^[0-9]{5}$\"",
  "code": "PATTERN",
  "params": { "pattern": "^[0-9]{5}$" }
}
```

| Field | Meaning |
|---|---|
| `path` | where the value is, with dots: `address.zip`, `items.0.name`. `''` for the value itself |
| `message` | the default English text, or your own text from the model |
| `code` | the kind of error, for example `MIN_LENGTH`. It never depends on the text or the language |
| `params` | the values of the message: limits, expected type, pattern, allowed values. Text taken from the data is cut after 100 characters |
| `custom` | `true` if `message` is your own text; otherwise missing |
| `details` | the errors of each alternative, for a [union](#errors-of-a-union); otherwise missing |

The list is in `validator.errors` after `validate(data, true)`, and in `error.errors` of the thrown `ValidatorError`. The `message` of a `ValidatorError` is its first error as `path: message`.

A value reports only the first rule that it breaks: a name that is too short and has wrong characters gives one error, not two. A tuple reports only its first wrong item. The list ends after 10 errors, unless you set a higher [`errorLimit`](/packages/typescript/validation-reference#options).

::: tip Test the code, not the text
`message` changes when somebody edits the model or translates the app. In your code, compare `code` and read `params`. All codes are in the [Validator Reference](/packages/typescript/validation-reference#error-codes).
:::

## Write your own message

Most rules take a text as their last argument. `@expect.message` is the text for a value of the wrong type:

```atscript
// src/signup.as
export interface Signup {
    @meta.required 'Please enter your name'
    @expect.minLength 3, 'At least 3 characters'
    name: string

    @expect.pattern '^[0-9]{5}$', '', 'Five digits, please'
    zip: string

    @expect.message 'Choose a plan'
    plan: 'free' | 'team'

    @expect.message 'Enter your age as a number'
    @expect.min 18, 'You must be 18 or older'
    age?: number.int
}
```

`@expect.pattern` has the flags of the expression as its second argument, so the text comes third. Use `''` for no flags.

Which text is used depends on what is wrong:

| The value | Text of | In the example |
|---|---|---|
| is missing, or an empty string | `@meta.required` | no `name` → `Please enter your name` |
| breaks a rule | that rule | `name: 'Al'` → `At least 3 characters` |
| has the wrong type, or is not one of the allowed values | `@expect.message` | `plan: 'gold'` → `Choose a plan` |
| is missing, and there is no `@meta.required` | `@expect.message` | no `plan` → `Choose a plan` |

A bare `@meta.required`, without a text, uses the text of `@expect.message` for a missing value or `null`, and the default text for an empty string.

An error with your text keeps its `code` and `params`. Without `@expect.message`, a missing `zip` says `Expected string, got undefined`, so give every required field of a form one of the two annotations.

::: tip Lists of allowed values
Write an `@expect.message` for a field like `plan`. The default text names the values, but it is not friendly: `Value does not match any of the allowed types: "free", "pro"`.
:::

`@expect.message` covers the codes that start with `TYPE`, `UNION` and `LITERAL`, and also `NOT_FINITE`, `DECIMAL_FORMAT`, `LONG_FORMAT` and `TUPLE_LENGTH`. On a field that holds an object or a list, it does not replace the texts of the errors inside.

## Show errors in a form

The forms of Atscript UI put each error at its field by themselves, also [those of your server](https://ui.atscript.dev/forms/errors). In a form of your own, turn the list into one text per field:

```ts
// src/field-errors.ts
import type { TError } from '@atscript/typescript/utils'
import { Signup } from './signup.as'

const validator = Signup.validator({ errorLimit: 100 })

function byField(errors: TError[]) {
  const texts: Record<string, string> = {}
  for (const error of errors) {
    texts[error.path] ??= error.message
  }
  return texts
}

export function check(form: unknown) {
  return validator.validate(form, true) ? {} : byField(validator.errors)
}

check({ name: '', zip: '10115', plan: 'gold' })
// { name: 'Please enter your name', plan: 'Choose a plan' }
```

An empty input should be missing from the data, or `undefined`, if the field is optional. An empty string is a value: it breaks rules such as `@expect.minLength`.

## Errors of a union

For a value like `Card | Transfer` it is not always clear what was meant. The validator reports the most exact error it can find:

| Union | Value | Error |
|---|---|---|
| every type has a fixed value under the same name, such as `kind: 'card'` | an object with a known `kind` | the errors of that type, for example at `payment.number` |
| the same | an object with an unknown `kind`, or without it | `UNION_DISCRIMINATOR` at `payment.kind`; `params.allowed` lists the values |
| one object type or list, or `null`: `Address \| null` | an object or a list | the errors of that type, for example at `address.zip` |
| any other union, or a value of another kind | | `UNION` at the field; `details` has the errors of all alternatives |

The text of a `UNION` error names what is allowed, or the one rule that the value broke: for `codes: Code | Code[]`, where `Code` is a `string` with `@expect.maxLength 3`, the value `'long'` gives `Expected maximum length of 3 characters, got 4 characters`.

So give the types of a union such a field, and your users get errors they can act on:

```atscript
// src/payment.as
interface Card {
    kind: 'card'
    number: string
}

interface Transfer {
    kind: 'transfer'
    iban: string
}

export interface Checkout {
    payment: Card | Transfer
}
```

| `payment` | Error |
|---|---|
| `{ kind: 'card' }` | `payment.number`: `Expected string, got undefined` |
| `{ kind: 'cash' }` | `payment.kind`: `Expected one of card, transfer, got cash` |

The field must be required, its values must differ from type to type, and there must be only one such field. In a [partial check](/packages/typescript/validation-reference#partial) that allows it to be missing, an object without it gives a `UNION` error.

## Next steps

- [Validation Rules](/packages/typescript/validation-rules): which rules take a text
- [Translate Texts](/packages/typescript/i18n): messages in the language of the user
- [Validator Plugins](/packages/typescript/validator-plugins): your own rules, with your own codes
