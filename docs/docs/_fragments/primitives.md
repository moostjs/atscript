Primitives are the building blocks of every `.as` model. In day-to-day app code, the main thing to learn is that Atscript lets you refine primitives with semantic extensions like `string.email` and `number.int`.

## Basic Primitive Types

Atscript supports the following primitive types:

- **`string`** - Text values
- **`number`** - Numeric values (a JS number)
- **`decimal`** - Decimal number stored as string to preserve precision
- **`long`** - Signed 64-bit integer stored as string to preserve precision
- **`boolean`** - True/false values
- **`null`** - Null value
- **`undefined`** - Undefined value
- **`void`** - No value
- **`unknown`** - Any value (see [`unknown`](#unknown) below)

```atscript
export interface BasicTypes {
    text: string
    count: number
    price: decimal
    views: long
    isEnabled: boolean
    empty: null
    nothing: void
}
```

## Semantic Types

Primitives can be extended with dot notation:

```atscript
export interface User {
    email: string.email
    name: string.required
    age: number.int.positive
}
```

These semantic types do two useful things:

1. they make the model easier to read
2. they attach validation behavior automatically

### String Extensions

The most common string extensions are:

```atscript
export interface User {
    id: string.uuid
    email: string.email
    phone: string.phone
    name: string.required
    birthDate: string.date
    createdAt: string.isoDate
    website: string.url
    serverIp: string.ip
    initial: string.char
}
```

Use them when the field has a real meaning that is stronger than plain `string`.

Other string extensions include `string.ipv4` and `string.ipv6` for protocol-specific IP address validation (an IPv6 address may end in an IPv4 one, as in `::ffff:127.0.0.1`; a zone id, as in `fe80::1%eth0`, is refused), and `string.trimmed`: a string whose surrounding whitespace is removed before validation (the [`@normalize.trim`](/packages/typescript/annotations-reference#normalize-annotations-normalize) normalizer).

### Number Extensions

The most common number extensions are:

```atscript
export interface Product {
    quantity: number.int
    price: number.positive
    discount: number.negative
    weight: number.double
}
```

Useful built-ins:

- `number.int` — integer only
- `number.positive` — minimum `0` (inclusive: `0` passes; add `@expect.exclusiveMin 0` to reject it)
- `number.negative` — maximum `0` (inclusive: `0` passes; add `@expect.exclusiveMax 0` to reject it)
- `number.single` / `number.double` — numeric intent tags

#### Sized Integer Types

For fields that need a specific bit width, `number.int` provides sized extensions:

```atscript
export interface SensorData {
    reading: number.int.int16
    flags: number.int.uint8
    port: number.int.uint16.port
    offset: number.int.int32
}
```

Signed: `int8`, `int16`, `int32`, `int64`. Unsigned: `uint8`, `uint16`, `uint32`, `uint64`. Aliases: `uint8.byte` (byte value), `uint16.port` (network port).

`int64` and `uint64` are JS numbers, so they are limited to the range a JS number holds exactly (±2^53, `Number.MAX_SAFE_INTEGER`). For the full 64-bit range use [`long`](#long-type).

### Boolean Extensions

Boolean extensions are mostly useful for required checkboxes and flags:

```atscript
export interface Settings {
    agreed: boolean.required
    alwaysOn: boolean.true
    disabled: boolean.false
}
```

`boolean.required` is the one most application code needs. It means the value must be `true`.

## Combining Extensions

You can combine extensions when the field needs more than one rule:

```atscript
export interface Metrics {
    retries: number.int.positive
    loss: number.double.negative
}
```

Prefer semantic types over separate `@expect.*` annotations when a built-in semantic type already says what you mean.

### Decimal Type

Use `decimal` for fields that need exact decimal precision — prices, financial amounts, measurements:

```atscript
export interface Product {
    @db.column.precision 10, 2
    price: decimal

    @db.column.precision 8, 4
    exchangeRate: decimal
}
```

At runtime, `decimal` values are strings (e.g., `"19.99"`). This preserves precision and survives JSON transport without any loss — unlike floating-point `number`, which can introduce rounding errors for decimal fractions.

In SQL databases, `decimal` maps to the native `DECIMAL` type (with precision/scale from `@db.column.precision`). Use `number` for general-purpose numerics and `decimal` when exact decimal representation matters.

A `decimal` value is checked against `^[+-]?\d+(\.\d+)?$`: a JS number is refused, write `"19.99"`. `@expect.min` / `@expect.max` do not apply to `decimal` (a compile error).

### Long Type

Use `long` for 64-bit integers that must stay exact beyond 2^53: ids and counters shared with systems that use a 64-bit integer type (a Java `long`, a SQL `BIGINT`), sequence numbers, snowflake ids.

```atscript
export interface Event {
    @meta.id
    id: long
    sequence: long
}
```

At runtime, `long` values are strings holding the integer's digits (`"9223372036854775807"`), the same way `decimal` keeps its text. The validator accepts only the canonical text of a signed 64-bit integer:

- `0`, or digits without leading zeros, optionally after `-` (`"42"`, `"-7"`);
- from `-9223372036854775808` to `9223372036854775807`;
- no `+`, no leading zeros (`"007"`), no `"-0"`, no fraction or exponent;
- a JS number is refused, even a small one (`42`): write `"42"`. A JSON number above 2^53 is already rounded when it is parsed, so it can never be trusted.

`@expect.min` / `@expect.max` do not apply to `long` (a compile error), as for `decimal`.

On a `decimal` or `long` field, a value argument such as `@db.default` is written as the field's text, digit for digit (`@db.default 0` gives `"0"`), so it must already be valid text or it is a compile error: `0.5`, not `.5` or `1e3`, on a `decimal`; an integer within ±2^53 (`Number.MAX_SAFE_INTEGER`) on a `long`, with a larger long written as a string literal (`@db.default '9223372036854775807'`) and `'01'` or `'-0'` refused. `@meta.default` / `@meta.example` take plain strings that are not checked at compile time: an invalid one gives no default at runtime.

`long` is a reserved name like every primitive: `type long = …` or `interface long` is a compile error (`Reserved keyword "long"`). A property named `long` (a longitude, `long: number`) is not affected.

### Numbers in JS: which type to use

| Type               | JS value                         | Exact for                                                              | Use for                             |
| ------------------ | -------------------------------- | ---------------------------------------------------------------------- | ----------------------------------- |
| `number`           | number                           | integers up to 2^53; fractions are binary, so `0.1 + 0.2` is not `0.3` | measurements, scores, general math  |
| `number.int.int64` | number                           | integers within ±2^53 (clamped to `Number.MAX_SAFE_INTEGER`)           | ids and counters a JS number holds  |
| `decimal`          | string (`"19.99"`)               | any base-10 value                                                      | money, rates, financial data        |
| `long`             | string (`"9223372036854775807"`) | every signed 64-bit integer                                            | 64-bit ids and counters beyond 2^53 |

`decimal` and `long` values are text in JS, so do not do arithmetic on them with `+` / `*`: parse them with a decimal library or `BigInt` when you need to compute.

In a union with `number`, declare `long` / `decimal` first (`long | number`). Coercion of text input (`@Query` values, `coerceForType`) takes the first member that takes the value, so `number | long` turns `"9007199254740993"` into a rounded number. With `long | number`, text stays text, and the `number` member takes only real numbers (a JSON body).

## Advanced Primitives

### Timestamp Variants

Atscript provides timestamp-oriented numeric tags: `number.timestamp`, `number.timestamp.created`, and `number.timestamp.updated`.

`number.timestamp.created` also carries `@db.default.now`, so a database layer fills it with the insert time. `number.timestamp.updated` carries `@db.default.now` and `@db.onUpdate.now`, so a database layer fills it with the insert time and sets it to the current time on every update. Both apply to fields typed with them directly or through a type alias, not to a field that references another one (`createdAt: Order.createdAt`). With `@atscript/db`, `number.timestamp.updated` is set on every write.

Timestamps are stored as `number` and constrained to integers — the unit (seconds, milliseconds, microseconds) is project-decided. The primitive itself does not enforce a unit. Storing timestamps as numbers is a deliberate choice — numbers are JSON-native, so timestamps pass through HTTP boundaries (client ↔ server) without any serialization or hydration step. Using `Date` objects would require walking every response to convert strings back to `Date` instances on both sides of the transport layer.

These are advanced because they matter more for DB integrations than for basic TypeScript usage.

### `unknown`

`unknown` is a field that holds any value: JSON data of any shape you don't model (a settings blob, a provider's raw payload).

```atscript
export interface Event {
    name: string
    payload: unknown
    meta?: unknown
}
```

- **TypeScript:** `unknown`.
- **Validation:** any value passes, `null` and nested objects included; nothing inside it is checked. `undefined` is never a value: a required `unknown` field must be present, and an `unknown[]` element can't be `undefined`. An optional `unknown` field may be omitted.
- **Default data:** `createDataFromAnnotatedType` gives a required `unknown` field `null`.
- **JSON Schema:** `{}`.

`unknown` merges with a scalar like any scalar: `{ v: unknown } & { v: string }` gives `v: string`. Merging it with an object, an array or `null` (`unknown & { x: string }`) is a compile error: write the other type alone.

`unknown` is data. `phantom`, below, is the opposite: it is not part of the data at all.

### `phantom`

`phantom` is a special non-data type for runtime-discoverable elements that should not appear in TypeScript data, validation, or JSON Schema.

It is useful for advanced UI tooling and type traversal, but most application code can ignore it until needed.

## Best Practices

1. Use semantic types when the field has real meaning beyond a plain primitive.
2. Let built-in semantic types carry validation instead of duplicating the same rule by hand.
3. Reach for `string.required`, `string.email`, and `number.int` early — they cover many common cases.
4. Use `decimal` instead of `number` when exact decimal precision matters (prices, financial data).
5. Use `long` instead of `number.int.int64` when a 64-bit integer can exceed 2^53.
6. Save advanced primitives like `phantom` and timestamp variants for pages or features that really need them.

::: tip Combining Extensions

- `number.int.positive` — positive integers only
- `number.double.negative` — negative double-precision numbers
- `number.single.positive` — positive single-precision numbers
- `number.int.uint16.port` — network port number
  :::
