# Validation Specification

This page says exactly how data is checked against an Atscript type. It is for somebody who writes a validator in another language, so that a value valid on the server is valid in every client, with the same errors.

The reference is the `Validator` of `@atscript/typescript/utils`. The types and their metadata reach your validator in the form of the [served types specification](/plugin-development/served-types-spec). A **node** on this page is one type with its metadata and its `optional` mark, as [defined there](/plugin-development/served-types-spec#nodes). If you use TypeScript, read [Validate Data](/packages/typescript/validation) instead.

"MUST" marks what has to be the same everywhere. Error codes stand in capitals; their texts and parameters are in the [table of error codes](/packages/typescript/validation-reference#error-codes).

## JavaScript rules that decide a result {#javascript-rules}

The reference runs in JavaScript. Where another language counts or compares differently, follow JavaScript:

| Topic | Rule |
| --- | --- |
| Length of a string | The number of UTF-16 code units. An emoji such as 😀 counts 2 |
| White space | What `trim()` removes: tab, line feed, vertical tab, form feed, carriage return, space, U+00A0, U+1680, U+2000 to U+200A, U+2028, U+2029, U+202F, U+205F, U+3000 and U+FEFF |
| Regular expressions | ECMAScript syntax. A match anywhere in the value is enough. Without the flag `m`, `$` matches only at the very end, not before a final line break. `\d` is `0` to `9` only |
| Numbers in messages and parameters | As JavaScript writes them: `5` for `5.0`, `1e+21` |
| Names of types in messages and parameters | `string`, `number`, `boolean`, `undefined`, `array` for an array, and `object` for any other object and for `null` |
| Input copied into parameters | Cut after 100 characters, followed by `…` |

## One value, step by step {#algorithm}

Do this for every value: the root, a property, an array element, a branch of a union.

1. **Missing and optional.** If the node is `optional` and the value is `undefined` or `null`, it passes, and nothing else is checked. One exception: with `@meta.required`, a `null` on a type that [does not accept `null`](#accepts-null) fails with the [required error](#required-error).
2. **Plugins**, if your validator has them: run them in order. The first one that answers `true` or `false` decides. See [Validator plugins](#validator-plugins).
3. **Missing and required.** If the value is `undefined` or `null` and the node has `@meta.required`, run step 4 and drop its errors. If it failed, report the [required error](#required-error) instead. This holds for `@meta.required` on a union too: `REQUIRED`, not `UNION`.
4. **The type.** Check the value by the `kind` of the type, as described under [Types](#types), and then the [constraints](#constraint-annotations).

`undefined` means that the property is not there. In a language without `undefined`, a missing key is `undefined` and a key with a null value is `null`.

A plugin that validates a value itself through its context starts at step 4: it gets the error of the type for a missing value (`TYPE`), not `REQUIRED`.

### Optional and required are two things {#presence}

`?` says whether a field may be missing. `@meta.required` says what counts as a value: a string with at least one character that is not white space, or `true`.

| In the `.as` file | missing | `null` | `""` | `"Ann"` |
| --- | --- | --- | --- | --- |
| `name: string` | `TYPE` | `TYPE` | pass | pass |
| `name: string.required` | `REQUIRED` | `REQUIRED` | `REQUIRED` | pass |
| `name?: string` | pass | pass | pass | pass |
| `name?: string.required` | pass | `REQUIRED` | `REQUIRED` | pass |

`string.required` and `boolean.required` are the type plus `@meta.required`. The compiler allows the annotation only on strings and booleans, and on unions that hold them. A validator needs no check of its own for that.

### The required error {#required-error}

Its code is `REQUIRED_CHECKED` when the type of the node is `boolean`, else `REQUIRED`. Its text is the message of the `@meta.required` annotation; without one, the `@expect.message` of the node; without that, the default text.

### Which types accept `null` {#accepts-null}

`null`, `any`, and a union with a branch that is optional or accepts `null` itself.

## Types {#types}

### Primitives {#primitives}

| `designType` | Passes when | Else |
| --- | --- | --- |
| `string` | the value is a string | `TYPE` |
| `number` | the value is a number. `NaN` and the infinities fail with `NOT_FINITE` | `TYPE` |
| `boolean` | the value is a boolean | `TYPE` |
| `decimal` | the value is a string in the [decimal format](#decimal-format-check), else `DECIMAL_FORMAT` | `TYPE_DECIMAL` when it is no string |
| `long` | the value is a string in the [long format](#long-format-check), else `LONG_FORMAT` | `TYPE_LONG` when it is no string |
| `null` | the value is `null` | `TYPE` |
| `undefined` | the value is `undefined` | `TYPE` |
| `any` | the value is anything but `undefined` | `TYPE`, `expected` is `unknown` |
| `never` | never | `NEVER` |
| `phantom` | always, see [Phantom types](#phantom-types) | |

- An array is not an object: `designType` and `kind` never match across the two.
- When the type matches, check the [constraints](#constraint-annotations) of strings, numbers and booleans.
- A `designType` that you do not know cannot be validated. MUST fail loudly, as the reference does: `Unknown type "<designType>"`.

#### The `decimal` format {#decimal-format-check}

A decimal is text, so that no digit is lost. It MUST match `^[+-]?\d+(\.\d+)?$`:

| Value | Result | Why |
| --- | --- | --- |
| `"0"`, `"0.000"`, `"-12.34"`, `"+5"` | pass | |
| `""` | `DECIMAL_FORMAT` | at least one digit |
| `".5"`, `"5."` | `DECIMAL_FORMAT` | digits on both sides of the point |
| `"1.2.3"`, `"1,000"`, `" 1.5 "` | `DECIMAL_FORMAT` | one point, no separators, no white space |
| `"1e3"` | `DECIMAL_FORMAT` | no exponent |
| `"NaN"`, `"-Infinity"` | `DECIMAL_FORMAT` | no database column can hold them |
| `123` (a number) | `TYPE_DECIMAL` | not text |

#### The `long` format {#long-format-check}

A long is a signed 64-bit integer as text, in one canonical form: equal text means an equal value.

- It MUST match `^(?:0|-?[1-9]\d{0,18})$`: no `+`, no `-0`, no leading zeros, fraction, exponent or white space.
- It MUST be between -9223372036854775808 and 9223372036854775807. Parse it with a 64-bit integer type, or compare a value of 19 digits with the bound as text.
- A number is refused, a small one too. Many JSON parsers round numbers above 2<sup>53</sup> before the validator sees them.

| Value | Result |
| --- | --- |
| `"0"`, `"-1"`, `"9223372036854775807"`, `"-9223372036854775808"` | pass |
| `"9223372036854775808"`, `"-9223372036854775809"` | `LONG_FORMAT` |
| `"+5"`, `"007"`, `"-0"`, `"1.5"`, `""` | `LONG_FORMAT` |
| `5` (a number) | `TYPE_LONG` |

`@expect.min`, `@expect.max` and `@expect.int` never apply to `long`: the compiler refuses them.

### Literals {#literals}

A type with a `value` (`'active'`, `42`, `true`) passes only for exactly that value, of the same type. Else `LITERAL`. A literal has no further constraints.

### Phantom types {#phantom-types}

A [phantom type](/plugin-development/primitives-type-tags#phantom-primitives) is not data. On its own it always passes. Inside an object it MUST be skipped as if it were not declared: a key of its name in the data is an [unknown property](#unknown-properties-policy).

### Objects {#objects}

1. The value MUST be an object, not `null` and not an array. Else `TYPE_OBJECT`, and nothing below is checked.
2. Check [the number of keys](#object-constraints). A wrong number is reported, and the properties are still checked.
3. Check each declared property in the order of `props`, with its name added to the path. Skip phantom properties. Skip a property whose value is `undefined` where [partial validation](#partial-validation) allows it.
4. Check each key of the data that is not declared: first against the [pattern properties](#pattern-properties), then by the [policy for unknown properties](#unknown-properties-policy).

After an error the next property is still checked, up to the [error limit](#error-limit).

### Arrays {#arrays}

1. The value MUST be an array. Else `TYPE_ARRAY`.
2. Check the [constraints of the array](#array-constraints). When one fails, stop: the elements are not checked.
3. Check each element against `of`, with its index added to the path. After an error the next element is still checked, up to the error limit.

### Tuples {#tuples}

1. The value MUST be an array with exactly as many elements as the tuple has items. Else `TUPLE_LENGTH`, also when the value is no array at all.
2. Check each element against the item at its position, with its index added to the path. Stop at the first position that fails.

### Unions {#unions}

Try the branches in order. The first one that passes decides, and the later ones are not tried. Then check the [constraints of the union itself](#union-constraints).

The errors of a branch are kept apart. They do not count for the error limit and are dropped when a later branch passes. When no branch passes, report the first of these that applies:

1. **By the discriminator.** The value is an object (not an array) and the union has a [discriminator](#discriminator):
   - a branch has the literal that the value holds: report the errors of that branch, each at its own path, without a union error;
   - no branch has it: report one `UNION_DISCRIMINATOR` at the discriminator property;
   - the property is missing, and [partial validation](#partial-validation) applies at this depth or `partial` is a function: go on with point 2.
2. **The one branch besides `null`.** Every branch but one is `null`, and the value has the kind of that branch: an object for an object, an array for an array or a tuple. Report the errors of that branch, each at its own path.
3. **The union error.** Report one `UNION` with the errors of all branches in `details`, in the order of the branches.

When the branch chosen by point 1 or 2 failed without an error of its own (a plugin said no), go on to point 3.

`expected` of the `UNION` error lists the branches as `[<kind>(<index>)]`, joined with `, `. For a primitive or a literal, `<kind>` is its `designType`: `[string(0)], [object(1)]`.

#### The discriminator {#discriminator}

A union has a discriminator when all of these hold:

- it has at least two object branches, and every other branch is an array, a tuple, a literal or a primitive that cannot hold an object. `any`, a phantom type, and a branch that is itself a union or an intersection rule it out;
- exactly one property has a literal type in every object branch, with a different literal in each. Two such properties rule it out;
- that property is optional in none of them.

#### A union that contains itself {#recursive-unions}

A union can be reached again from its own branches. One value at one path can then be checked, and its errors written out, once for each way that leads there, which grows exponentially with the depth.

The result MUST be the same as if every branch had been checked: the same verdict, and the same error in every branch that reaches the union. An implementation MAY decide such a union once per value and path within one validation, and then give the `details` of its error at the first place only. When it starts to do so is its own matter; the reference starts after 16 branches were checked in vain. A client MUST accept a `UNION` error without `details`.

### Intersections {#intersections}

Most intersections never reach a validator. The compiler [merges](/packages/typescript/combine-types) object types into one object, whose properties have the annotations of all sides, and an intersection with a union into a union of such objects. Check those as [objects](#objects) and [unions](#unions). A key is unknown only when the merged object does not declare it.

A node of `kind: "intersection"` is left where two sides check something that cannot be merged (`'x' & S3`, `1 & number.int`, `string.email & string.uuid`), and in types built by hand. It passes when every item passes. Check the items in order and stop at the first that fails.

Each item is checked on its own, like `allOf` in JSON Schema: an object item treats a key that only another item declares as unknown.

## Constraints {#constraint-annotations}

Constraints are checked after the type matched, in the order of the tables. **One value reports one constraint error, the first.**

The "Value" column shows what stands in the [metadata](/plugin-development/served-types-spec#metadata). In a type that was built by hand it may also be the plain number, or `true` for an annotation without a bound.

### Strings {#string-constraints}

| Annotation | Value | Fails when | Code |
| --- | --- | --- | --- |
| `@meta.required` | `{ message? }` | nothing is left without the white space at both ends | `REQUIRED` |
| `@expect.minLength` | `{ length, message? }` | the length is below | `MIN_LENGTH` |
| `@expect.maxLength` | `{ length, message? }` | the length is above | `MAX_LENGTH` |
| `@expect.pattern` | `[{ pattern, flags?, message? }]` | the value does not match | `PATTERN` |

- **Several patterns:** all must match. The first that does not gives the error.
- **Flags `g` and `y`** MUST NOT keep a state between two values. `g` changes nothing. `y` lets the pattern match only at the start of the value, also together with `m`. The same holds for [pattern properties](#pattern-properties). The compiler warns about both flags.
- **Formats:** `string.email`, `.phone`, `.date`, `.day`, `.isoDate`, `.uuid`, `.url`, `.ipv4`, `.ipv6` and `.ip` are patterns with a built-in message. When the message of the failed pattern is that built-in text, the code is `EMAIL`, `PHONE`, `DATE`, `DAY`, `ISO_DATE`, `UUID`, `URL`, `IPV4`, `IPV6` or `IP` instead of `PATTERN`, and there are no parameters.

### Numbers {#number-constraints}

| Annotation | Value | Fails when | Code |
| --- | --- | --- | --- |
| `@expect.int` | `{ message? }` | the value has a fraction | `INT` |
| `@expect.min` | `{ minValue, message? }` | value < bound | `MIN` |
| `@expect.max` | `{ maxValue, message? }` | value > bound | `MAX` |
| `@expect.exclusiveMin` | `{ exclusiveMinValue, message? }` | value ≤ bound | `EXCLUSIVE_MIN` |
| `@expect.exclusiveMax` | `{ exclusiveMaxValue, message? }` | value ≥ bound | `EXCLUSIVE_MAX` |

### Booleans {#boolean-constraints}

| Annotation | Fails when | Code |
| --- | --- | --- |
| `@meta.required` | the value is not `true` | `REQUIRED_CHECKED` |

### Objects {#object-constraints}

| Annotation | Value | Fails when | Code |
| --- | --- | --- | --- |
| `@expect.minKeys` | `{ count, message? }` | the object has fewer keys | `MIN_KEYS` |
| `@expect.maxKeys` | `{ count, message? }` | the object has more keys | `MAX_KEYS` |

Count the keys that the result keeps. With the [policy](#unknown-properties-policy) `'ignore'` for the object (in a union: for the branch that matched) that is every key. With `'strip'` and `'error'` it is the declared properties, without phantom ones, and the keys that match a pattern property.

### Arrays {#array-constraints}

| Annotation | Value | Fails when | Code |
| --- | --- | --- | --- |
| `@expect.minLength` | `{ length, message? }` | there are fewer elements | `MIN_ITEMS` |
| `@expect.maxLength` | `{ length, message? }` | there are more elements | `MAX_ITEMS` |
| `@expect.array.uniqueItems` | `{ message? }` | two elements are equal | `UNIQUE_ITEMS` |

A repeated element gives one error, at the index of the second of the two. Further repetitions are not reported.

#### When two elements are equal {#unique-items}

- **The element type has `@expect.array.key` properties:** the elements are equal when the values of all key properties are equal. Several key properties form one key together. An element that is not an object, or lacks a key property, is left out of the comparison; its own check reports it.
- **Else** the elements are compared by value, at any depth. The order of the keys of an object does not matter, the order of an array does.

`@expect.array.key` alone does not make elements unique; it only names their identity. The compiler allows it on a `string`, `number` or `long` property that is not optional.

```atscript
export interface Order {
    @expect.array.uniqueItems
    tags: string[]

    @expect.array.uniqueItems
    lines: {
        @expect.array.key
        sku: string

        @expect.array.key
        region: string

        quantity: number
    }[]
}
```

### Constraints on a union {#union-constraints}

`@expect.min 0` on `number | null` stands on the union, not on a branch. After a branch passed, check the constraints of the union too, by the kind of the value: those of strings, numbers, booleans, arrays or objects. `null` has none. A value that matched a literal branch is exempt.

For the keys of an object and for `@expect.array.key`, use the branch that passed.

### The text of an error {#custom-messages}

- A constraint with a message uses it instead of the default text: `@expect.minLength 3, 'Name is too short'`.
- `@expect.message 'text'` on a node replaces the text when the value is of the wrong type: `TYPE`, `TYPE_OBJECT`, `TYPE_ARRAY`, `TYPE_DECIMAL`, `TYPE_LONG`, `NOT_FINITE`, `DECIMAL_FORMAT`, `LONG_FORMAT`, `LITERAL`, `TUPLE_LENGTH`, `UNION` and `UNION_DISCRIMINATOR`. A constraint keeps its own text. `NEVER` ignores the annotation.
- In both cases the code and the parameters stay, and `custom` is `true`.

## Errors {#error-reporting}

### What an error holds {#error-structure}

```
{
  path: string        // "items.0.name"
  message: string     // the text for people
  code: string        // "MIN_LENGTH"
  params: object      // { "min": 3, "actual": 1 }
  custom?: true       // the text comes from the model or a plugin
  details?: Error[]   // the errors of the branches of a union
}
```

Codes, parameters and default texts MUST be those of the [table](/packages/typescript/validation-reference#error-codes): translations and clients rely on them. A default text is the template of its code, filled with the parameters. A list is joined with `, `. Two default texts show something else than the parameters:

- **`null`.** The `actual` of a `TYPE`, `TYPE_DECIMAL` or `TYPE_LONG` error is `object`, and the text says `null`: `Expected string, got null`.
- **`UNION`.** If `details` has exactly one error that is not a type mismatch of the value itself, the text is the text of that error. A type mismatch is a `TYPE`, `TYPE_ARRAY`, `TYPE_OBJECT`, `TYPE_DECIMAL`, `TYPE_LONG` or `LITERAL` at the path of the union. The one error MUST be at that path too, without `custom`, and not a `UNION`. Otherwise the text is the template with the list of the branches: a literal string in double quotes, any other literal and `null` as they are, and the other branches as in `expected`. A branch that is a union of literals and `null` only adds each of its values. After ten entries the list ends with `, …`: `"free", "pro", [number(2)]`.

### The path {#path-tracking}

The path MUST be the names of the properties and the plain indexes of the elements, joined with dots: `address.city`, `items.0.name`. The path of the root is `''`. Clients use it to place an error on a form field.

- A branch of a union adds nothing. The errors in `details` have paths from the root too.
- An unknown property has its own name at the end of the path. A `UNION_DISCRIMINATOR` error has the name of the discriminator.

### The limit {#error-limit}

A validator stops when it has collected a number of errors, 10 by default. The result then has exactly that many. The errors of union branches, and of pattern properties that are tried, do not count until they are reported.

## Partial validation {#partial-validation}

For an update that names only some fields. It concerns only properties that are `undefined`; a property that is there is checked as always.

| `partial` | Properties that may be missing |
| --- | --- |
| `false` (default) | optional ones only |
| `true` | all properties of the root object |
| `'deep'` | all properties at every depth |
| a function `(type, path) → boolean` | all properties of the objects for which it returns `true`. It is called once per object |

With `partial: true` and `name: string.required`, `{}` passes, `{ name: "" }` fails with `REQUIRED`, and so does `{ name: null }`.

## Unknown properties {#unknown-properties-policy}

What happens to a key that the type does not declare and no pattern matches:

| `unknownProps` | Result |
| --- | --- |
| `'error'` (default) | `UNEXPECTED_PROPERTY` |
| `'strip'` | the key is removed from the data |
| `'ignore'` | the key stays and is not checked |

`@expect.unknownProps` (`'error'`, `'strip'` or `'ignore'`) on the node of an object replaces the option for this object: also for the count of its keys, and in every state of the option. The objects below it use the option of the call again, not the value of the object that holds them. A value of the annotation on any other node has no effect. In a union, the branches are tried in their order as always, each object branch with its own annotation.

`'strip'` MUST remove keys only when the whole value passed:

- While checking, read the data as it was given and note the unknown keys of every object that passes.
- What a rejected union branch noted is dropped; so is what a failed try of a pattern property or a failed check by a plugin noted.
- When the whole value passes, remove the noted keys: object by object in the order in which the objects were finished, inside an object in the order of its keys. When it fails, remove nothing. The error limit never changes what is removed.

### Pattern properties {#pattern-properties}

`[/^x-/]: string` gives a type to every key that matches. It is asked before the policy for unknown properties. A declared property is never compared with the patterns.

- When a key matches one or more patterns, check its value against their types in order, until one passes.
- When none passes, report the errors of the first matching pattern.

## Validator plugins {#validator-plugins}

Plugins are optional: they let an app decide about a value itself. If you offer them:

- A plugin gets a context, the type and the value. It answers `true` (accept), `false` (refuse) or nothing (check as always).
- It runs at [step 2](#algorithm), for every node. Plugins run in the order in which they were given; the first answer counts.
- The context offers a function to report an error, the current path, the root type, a function that checks a value against a type, and a value from the caller, such as the current user.
- A check through that function that fails MUST NOT remove keys, as for a rejected union branch.
- When a validation fails and nobody reported an error, add one at the root with the code `CUSTOM`. A failure always has an error.

An error that a plugin reports without a code has the code `CUSTOM` and `custom: true`.

## Next steps

- [Served types specification](/plugin-development/served-types-spec): how the types look on the wire
- [Error codes](/packages/typescript/validation-reference#error-codes): the texts and parameters
- [Validation rules](/packages/typescript/validation-rules): the rules from the point of view of an app
