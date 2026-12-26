# Primitives Reference

Every built-in primitive with its exact check. For which one to take, see [Primitives](/packages/typescript/primitives).

## Basic types {#basic-types}

| Type | In TypeScript | Accepts |
|---|---|---|
| `string` | `string` | every text, also `''` |
| `number` | `number` | every number except `NaN`, `Infinity` and `-Infinity` |
| `boolean` | `boolean` | `true` and `false` |
| `decimal` | `decimal`, a `string` | a text with a decimal number: digits, with an optional sign in front and an optional part after a dot |
| `long` | `long`, a `string` | a text with a whole number from `-9223372036854775808` to `9223372036854775807`, without `+` and without zeros in front |
| `null` | `null` | `null` |
| `undefined`, `void` | `undefined` | `undefined`. A field of this type may be missing |
| `unknown` | `unknown` | every value except `undefined`: a field must be there, and an item of a list too |
| `phantom` | the field is left out | the field holds no data and is not checked |

- [Exact Numbers](/packages/typescript/exact-numbers) explains `decimal` and `long`.
- For an optional field write `name?: string`, not `string | undefined`. JSON has no `undefined`.
- `never` appears in messages of the compiler and at runtime, where [two types do not fit together](/packages/typescript/merge-rules#never). You cannot write it in a model: `Invalid type`.

## Text {#text}

All of them are a `string` in TypeScript. The pattern has to match the whole text.

| Type | Pattern or rule | Message |
|---|---|---|
| `string.email` | `[^\s@]+@[^\s@][^\s@.]*\.[^\s@]+` | `Invalid email format.` |
| `string.url` | `https?://[^\s]+` | `Invalid URL format.` |
| `string.uuid` | 8, 4, 4, 4 and 12 hexadecimal digits with `-` between them, in small or capital letters. The version is not checked | `Invalid UUID format.` |
| `string.phone` | `\+?[0-9\s-]{10,15}` | `Invalid phone number format.` |
| `string.date` | one of `2026-03-01`, `03/01/2026`, `01-03-2026`, `1 March 2026`. Whether the day exists is not checked | `Invalid date format.` |
| `string.day` | `2026-03-01`: four digits for the year, two for the month and two for the day. The day must exist: `2024-02-29` passes, `2025-02-29` and `2026-02-31` do not | `Expected a real day such as 2026-12-31.` |
| `string.isoDate` | `2026-03-01T09:30:00`, optionally with a fraction of a second, then `Z` or an offset such as `+01:00` | `Invalid ISO date format.` |
| `string.ipv4` | four numbers from 0 to 255, without zeros in front | `Invalid IPv4 address.` |
| `string.ipv6` | an IPv6 address, also a short one (`::1`) or one that ends in an IPv4 address (`::ffff:127.0.0.1`). Not with a zone, such as `fe80::1%eth0` | `Invalid IPv6 address.` |
| `string.ip` | either of the two | `Invalid IP address.` |
| `string.char` | exactly one character. Its `length` in JavaScript is 1, so most emoji do not fit | the texts of `@expect.minLength` and `@expect.maxLength` |
| `string.required` | at least one character that is not white space, as [`@meta.required`](/packages/typescript/validation-rules#required-values) | the text of `@meta.required` |
| `string.trimmed` | every text. The white space around it is removed when you [clean the input](/packages/typescript/clean-input), as with `@normalize.trim` | |

## Numbers {#numbers}

All of them are a `number` in TypeScript.

| Type | Accepts |
|---|---|
| `number.positive` | 0 and more |
| `number.negative` | 0 and less |
| `number.single`, `number.double` | every number. The name is a hint for other tools, such as a database |
| `number.int` | whole numbers |
| `number.int.int8` | -128 to 127 |
| `number.int.int16` | -32,768 to 32,767 |
| `number.int.int32` | -2,147,483,648 to 2,147,483,647 |
| `number.int.int64` | -9,007,199,254,740,991 to 9,007,199,254,740,991 |
| `number.int.uint8`, `number.int.uint8.byte` | 0 to 255 |
| `number.int.uint16`, `number.int.uint16.port` | 0 to 65,535 |
| `number.int.uint32` | 0 to 4,294,967,295 |
| `number.int.uint64` | 0 to 9,007,199,254,740,991 |

`positive` and `negative` also exist below `single`, `double` and `int`: `number.int.positive`, `number.double.negative`.

`int64` and `uint64` end at 2^53 - 1, the last whole number up to which a JavaScript number is exact. For all 64 bits, use `long`.

## Timestamps {#timestamps}

| Type | Accepts | Brings along |
|---|---|---|
| `number.timestamp` | whole numbers | |
| `number.timestamp.created` | whole numbers | `@db.default.now` |
| `number.timestamp.updated` | whole numbers | `@db.default.now` and `@db.onUpdate.now` |

The validator does not know whether a timestamp counts seconds or milliseconds. Use milliseconds with [Atscript DB](https://db.atscript.dev/api/filter-values) and [Atscript UI](https://ui.atscript.dev/forms/field-types#single-values), which read it like that. The `@db.*` annotations are for a database layer such as [Atscript DB](https://db.atscript.dev/api/defaults), which fills these fields in. The validator does not use them.

## Booleans {#booleans}

| Type | Accepts |
|---|---|
| `boolean.required` | only `true` |
| `boolean.true`, `boolean.false` | `true` and `false`. The name is only a hint |

## Together with annotations {#annotations}

A primitive brings its rules along as annotations: `number.int.uint8` has `@expect.int`, `@expect.min 0` and `@expect.max 255`. What you write above the field is added:

- The same annotation replaces that of the primitive: with `@expect.max 100` above a `number.int.uint8`, the limit is 100.
- `@expect.pattern` does not replace the pattern of the primitive. The text has to match both.

To take a rule away, see [Remove an Annotation](/packages/typescript/remove-annotations).

## Names at runtime {#tags}

The names in a primitive are the `tags` of the type: a `number.int.uint16.port` has the tags `port`, `uint16`, `int` and `number`. `type.tags` is a `Set`, so `field.type.tags.has('port')` finds the field. [Read Metadata](/packages/typescript/metadata-export#ask-what-type-a-field-has) has an example.

## Next steps

- [Validation Rules](/packages/typescript/validation-rules): the annotations with rules
- [Custom Primitives](/packages/typescript/custom-primitives): add your own
- [JSON Schema Mapping](/packages/typescript/json-schema-reference): what each type becomes in a schema
