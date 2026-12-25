# Convert and Clean Input

The validator never changes a value. Two functions prepare the data before the check:

- `coerceForType()` turns texts into numbers and booleans. You need it for data that is always text: a query string, a path, a form, a CSV file.
- `normalizeForType()` trims texts and changes their case, where the model asks for it.

```atscript
// src/search.as
export interface Search {
    @normalize.trim
    @normalize.lowercase
    email?: string.email

    @expect.min 1
    page?: number.int

    inStock?: boolean
}
```

```ts
// src/read-search.ts
import { coerceForType, normalizeForType } from '@atscript/typescript/utils'
import { Search } from './search.as'

const validator = Search.validator()

export function readSearch(url: URL) {
  const raw = Object.fromEntries(url.searchParams)
  const data = normalizeForType(Search, coerceForType(Search, raw))
  if (!validator.validate(data, true)) {
    return { errors: validator.errors }
  }
  return data
}

readSearch(new URL('http://localhost/?email=%20Ann@Example.com&page=2&inStock=true'))
// { email: 'ann@example.com', page: 2, inStock: true }
```

The order is always: convert, clean, check. In a Moost app, the [pipes of `@atscript/moost-validator`](/packages/moost-validator/) do all three for you.

Both functions return the result and leave your data as it is. They report no errors: what they cannot convert stays unchanged, and the validator then says what is wrong with it.

## What `coerceForType()` converts

| Type in the model | Text | Result |
|---|---|---|
| `number` | `'42'`, `' 42 '`, `'1e3'`, `'0x10'` | `42`, `42`, `1000`, `16` |
| `number` | `''`, `'abc'`, `'4,2'`, `'Infinity'` | unchanged, so the check fails |
| `boolean` | `'true'`, `'1'` | `true` |
| `boolean` | `'false'`, `'0'` | `false` |
| `boolean` | `''`, `'yes'`, `'TRUE'` | unchanged, so the check fails |
| `1 \| 2` | `'2'` | `2` |
| `string`, `decimal`, `long` | any text | unchanged |

- Objects, lists and tuples are converted field by field and item by item. Fields that the model does not have stay as they are.
- A single text does not become a list: `'1'` for `number[]` is an error.
- A number does not become a `decimal` or `long`.
- Rules such as `@expect.min` are not looked at here. They are the job of the validator.

Do not convert JSON bodies unless you have to. JSON has real numbers and booleans, and accepting `'42'` for `42` hides mistakes of the client.

### Which type of a union is taken

A simple value takes the first type that can hold it: `'42'` for `number | string` becomes `42`, and stays `'42'` for `string | number`.

For an object, the types of the union are compared with these questions, the most important first:

| | Question | Example |
|---|---|---|
| 1 | Does a fixed field such as `kind: 'range'` hold another value? Then the type is out. | `{ kind: 'range', from: '1' }` is never `{ kind: 'exact'; … }` |
| 2 | Can every field become what the type wants? | `{ radius: '5' }` fits `radius: number`, not `radius: boolean` |
| 3 | Does the type know all fields of the object? | `{ open: 'true' }` fits `{ open: boolean }` better than `{ city?: string }` |
| 4 | Are all required fields there? | `{ a: '1', b: 'x' }` fits `{ a: number; b: string }` |

If two types fit equally well, the first one in the model is taken. If none can take the value, it stays unchanged. A union whose types have a fixed field like `kind` never leaves a doubt, so prefer that.

## What `normalizeForType()` changes

| Annotation | `'  Ann@Example.COM '` becomes |
|---|---|
| `@normalize.trim`, or the type `string.trimmed` | `'Ann@Example.COM'` |
| `@normalize.lowercase` | `'  ann@example.com '` |
| `@normalize.uppercase` | `'  ANN@EXAMPLE.COM '` |

- With several of them, the text is trimmed first, then changed to lower case, then to upper case.
- Only texts change, also in a field that may be `null`. Other values, unknown fields, and objects such as `Date` or `Buffer` stay as they are.
- If nothing changes, you get the same object back, not a copy.
- `typeHasNormalizers(Search)` tells you whether a model has such annotations at all.

A model that you [send to a client](/packages/typescript/serialization) keeps these annotations, so a form can clean its input in the same way. The forms of Atscript UI [do this before they check](https://ui.atscript.dev/forms/validation#normalized-before-validation).

### Partial updates and unions

If your validator has options, pass the same ones as the third argument:

```ts
const options = { partial: true }
const patch = normalizeForType(Search, data, options)
Search.validator(options).validate(patch)
```

They matter only for a union. Its types may clean a text differently, and the function then takes the result that passes the check:

| `contact: Email \| Phone`, where only `Email` has `@normalize.lowercase` | |
|---|---|
| the results of all types are the same | that result |
| the results differ, one of them is valid | the valid one |
| the results differ, several are valid | the text stays unchanged |

For objects with a fixed field such as `kind`, the type with that value is used.

## Next steps

- [Validate Data](/packages/typescript/validation): the check itself
- [Annotations Reference](/packages/typescript/annotations-reference): all `@normalize.*` annotations
- [Coercion Pipe](/packages/moost-validator/coercion-pipe): path and query in a Moost app
