# Primitives

Primitives are the basic types of a model. Many of them have variants with a meaning, written with a dot. Such a semantic type checks more than the plain one, without an annotation:

```atscript
// src/customer.as
export interface Customer {
    id: string.uuid
    name: string.required
    email: string.email
    birthday?: string.day
    age: number.int.positive
    acceptedTerms: boolean.required
}
```

In TypeScript these fields are still `string`, `number` and `boolean`.

## The basic types

| Type | Value |
|---|---|
| `string` | a text, also an empty one |
| `number` | a number of JavaScript, but not `NaN` or `Infinity` |
| `boolean` | `true` or `false` |
| `decimal` | an exact decimal number, held as text: `'19.99'` ([Exact Numbers](/packages/typescript/exact-numbers)) |
| `long` | an exact whole number of 64 bits, held as text: `'9007199254740993'` ([Exact Numbers](/packages/typescript/exact-numbers)) |
| `null` | `null`, mostly in a union: `string \| null` |
| `unknown` | anything ([below](#unknown)) |

A few more, for rare cases, are in the [Primitives Reference](/packages/typescript/primitives-reference).

## Text

| Type | Accepts |
|---|---|
| `string.required` | a text that is not empty and not only spaces |
| `string.email` | an email address |
| `string.url` | an address that starts with `http://` or `https://` |
| `string.uuid` | a UUID |
| `string.phone` | 10 to 15 characters, only digits, spaces and hyphens, with or without `+` in front |
| `string.char` | exactly one character |
| `string.ip`, `string.ipv4`, `string.ipv6` | an IP address |
| `string.trimmed` | any text; the spaces around it are removed when you [clean the input](/packages/typescript/clean-input) |

::: warning These types check the form, not the truth
`string.email` accepts an address that nobody has. `string.date` accepts `99/99/9999`; for a day that exists, use [`string.day`](#dates-and-times). If it matters, check it in your code.
:::

## Numbers

| Type | Accepts |
|---|---|
| `number.int` | whole numbers |
| `number.positive` | `0` and more |
| `number.negative` | `0` and less |
| `number.int.uint8`, `number.int.int32` … | whole numbers of a certain size |

`0` is allowed in both `number.positive` and `number.negative`. To refuse it, add an annotation:

```atscript
export interface Payment {
    @expect.exclusiveMin 0
    amount: number
}
```

You can put the parts together: `number.int.positive` is a whole number from `0` up. The sizes go from `int8` to `int64` and from `uint8` to `uint64`; `number.int.uint16.port` is a network port. `int64` and `uint64` end at 2^53, because a JavaScript number is not exact beyond it. For larger numbers use [`long`](/packages/typescript/exact-numbers). All limits are in the [Primitives Reference](/packages/typescript/primitives-reference).

`number.single` and `number.double` check nothing. They only tell other tools, such as a database, which kind of number you mean.

## Yes and no

`boolean.required` must be `true`: use it for a checkbox that has to be ticked. A plain `boolean` accepts both values.

`boolean.true` and `boolean.false` check nothing. For a field that must be `true`, use `boolean.required`.

## Dates and times

JSON has no dates, so a model holds them as text or as a number:

| Type | Value |
|---|---|
| `string.isoDate` | date, time and time zone: `2026-03-01T09:30:00Z` or `…+01:00` |
| `string.day` | a day without time, always as `2026-03-01`. The day must exist: `2026-02-31` is refused |
| `string.date` | a date without time in one of four forms: `2026-03-01`, `03/01/2026`, `01-03-2026` or `1 March 2026`. Whether the day exists is not checked |
| `number.timestamp` | a whole number. Count milliseconds, as `Date.now()` does: Atscript DB and Atscript UI read it like that. The validator does not check it |

Take `string.day` for a birthday or the date of an invoice. All its values have the same form, so you can compare and sort them as texts. `string.date` is for texts that you get in one of the other forms.

`number.timestamp.created` and `number.timestamp.updated` are timestamps too. [Atscript DB](https://db.atscript.dev/api/defaults) fills them in when a row is created or changed. It does so only for a field that is typed with them directly or through a named `type`, not through [the field of another type](/packages/typescript/type-paths).

## `unknown`

Use `unknown` for data that you do not want to describe, such as the raw answer of another service:

```atscript
export interface Webhook {
    provider: string
    payload: unknown
}
```

Every value passes, also `null`, and nothing inside it is checked. Only a missing value is refused, unless you write `payload?: unknown`.

## `phantom`

A field of type `phantom` holds no data. It is not in the TypeScript type, and it is neither checked nor part of a JSON Schema. Tools that walk through a model can see it: Atscript UI uses [such fields](https://ui.atscript.dev/forms/field-types#fields-without-data) for buttons and texts in a form. You will hardly need it otherwise.

## Common mistakes

- **`@expect.minLength 1` for a required text** lets `'   '` pass. Use `string.required`.
- **A second pattern to allow more.** A text must match every pattern, so `@expect.pattern` on a `string.email` can only refuse more. For another format, use a plain `string` with one pattern of your own, or define a [custom primitive](/packages/typescript/custom-primitives).

## Next steps

- [Exact Numbers](/packages/typescript/exact-numbers): prices and large ids
- [Annotations](/packages/typescript/annotations): more rules, and labels
- [Custom Primitives](/packages/typescript/custom-primitives): a type such as `string.iban`
- [Primitives Reference](/packages/typescript/primitives-reference): every primitive with its exact check
