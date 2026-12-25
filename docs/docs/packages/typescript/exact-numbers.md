# Exact Numbers

A JavaScript `number` is not exact for every value: `0.1 + 0.2` gives `0.30000000000000004`, and `9007199254740993` becomes `9007199254740992`. For prices and for large ids, use `decimal` and `long`. Both hold the number as text, so no digit gets lost.

```atscript
// src/order.as
export interface Order {
    id: long
    total: decimal
}
```

```ts
import { Order } from './order.as'

const order: Order = { id: '9007199254740993', total: '19.99' }
```

## Which type to use

| Type | Value in JavaScript | Exact for | Use it for |
|---|---|---|---|
| `number` | `19.99` | whole numbers up to 2^53 | measurements, scores, counts |
| `number.int` | `42` | whole numbers up to 2^53 | most ids and counters |
| `decimal` | `'19.99'` | every decimal number | money, rates |
| `long` | `'9007199254740993'` | every whole number of 64 bits | ids and counters from systems with 64-bit numbers, such as `BIGINT` in SQL or `long` in Java |

## What the validator accepts

| Type | Valid | Not valid |
|---|---|---|
| `decimal` | `'12.50'`, `'-3'`, `'+1.5'` | `12.5`, `'.5'`, `'1e3'` |
| `long` | `'42'`, `'-7'`, `'0'` | `42`, `'007'`, `'+1'`, `'-0'`, `'1.0'` |

A `long` goes from `-9223372036854775808` to `9223372036854775807`.

A JavaScript number is always refused, even a small one. A large number in JSON has already lost its last digits when `JSON.parse()` returns it, so the sender must send a string.

`@expect.min` and `@expect.max` do not work on these types: the compiler reports `Expected type is (number), got "decimal"`.

## In TypeScript

The generated types call the fields `decimal` and `long`. Both are strings: you can assign any `string` to them, and read them as a `string`. A number is an error:

```ts
const wrong: Order = { id: 1, total: 19.99 } // Type 'number' is not assignable to type 'long'
```

[Atscript DB](https://db.atscript.dev/api/exact-numbers#totals) can tell them from a plain `string`: its typed queries let you sum a `decimal` or a `long`, but not a `string`.

You need no import for the two names. Every generated `.d.ts` file brings them along as global types.

- Do not declare a global type `decimal` or `long` yourself. TypeScript reports `Duplicate identifier`.
- Keep a single version of `@atscript/typescript` in `node_modules`. Two versions declare the names twice.

To test a text yourself, for example an id from a URL, use `isLongText()`:

```ts
import { isLongText } from '@atscript/typescript/utils'

isLongText('9223372036854775807') // true
isLongText('9223372036854775808') // false: too large
isLongText('007') // false: zeros in front
```

## Calculate and compare

The values are strings, so `+` joins them, and `<` compares them letter by letter: `'9' < '10'` is `false`. Convert them first:

```ts
const next = BigInt(order.id) + 1n
const isNewer = BigInt(order.id) > BigInt('9007199254740000')
```

For a `decimal`, use a library for decimal numbers. Do not use `Number(order.id)`: it rounds. If you only compare, and have Atscript DB in your project, its [`compareExact()`](https://db.atscript.dev/api/exact-numbers#exact-helpers) takes both types.

## Together with `number`

If a field accepts both, name the exact type first:

```atscript
export interface Reading {
    counter: long | number
}
```

This matters when [text is converted](/packages/typescript/clean-input), for example from the query of a URL: the first type that fits wins. With `number | long`, the text `'9007199254740993'` would become a rounded number.

## Defaults and other values in annotations

An annotation that holds a value of the field, such as `@db.default` of [Atscript DB](https://db.atscript.dev/api/defaults), is checked by the compiler:

| Field | Valid | Not valid |
|---|---|---|
| `decimal` | `@db.default 0.5`, `@db.default '0.5'` | `@db.default .5` |
| `long` | `@db.default 0`, `@db.default '9223372036854775807'` | a number beyond 2^53 without quotes, `'01'`, `'-0'` |

`@meta.default` and `@meta.example` take any text. The compiler does not check them, and a text that is not valid gives no default.

## Next steps

- [Convert and Clean Input](/packages/typescript/clean-input): from the text of a URL or a form to the right type
- [Primitives](/packages/typescript/primitives): the other types
