# Validation Rules

Every rule that a model can contain, and what exactly it accepts. How to run a check is in [Validate Data](/packages/typescript/validation).

## Annotations

Each of them takes your own error text as its last argument. A field can have several rules; the value must pass them all.

| Annotation | For | The value must | Code |
|---|---|---|---|
| `@meta.required` | string, boolean | not be empty; a boolean must be `true`. See [Required values](#required-values) | `REQUIRED`, `REQUIRED_CHECKED` |
| `@expect.minLength 2` | string, array | have at least this length | `MIN_LENGTH`, `MIN_ITEMS` |
| `@expect.maxLength 20` | string, array | have at most this length | `MAX_LENGTH`, `MAX_ITEMS` |
| `@expect.pattern '^[A-Z]', 'i'` | string | match the regular expression. The second argument is its flags, the third your text | `PATTERN` |
| `@expect.min 0` | number | be this number or more | `MIN` |
| `@expect.max 100` | number | be this number or less | `MAX` |
| `@expect.exclusiveMin 0` | number | be more than this number | `EXCLUSIVE_MIN` |
| `@expect.exclusiveMax 1` | number | be less than this number | `EXCLUSIVE_MAX` |
| `@expect.int` | number | be a whole number | `INT` |
| `@expect.array.uniqueItems` | array | not contain an item twice. See [Unique items](#unique-items) | `UNIQUE_ITEMS` |
| `@expect.minKeys 1` | object | have at least this many keys. See [Number of keys](#number-of-keys) | `MIN_KEYS` |
| `@expect.maxKeys 20` | object | have at most this many keys | `MAX_KEYS` |

- The length of a string is its `length` in JavaScript: most emoji count as 2.
- `@expect.pattern` can stand several times on one field. The text must match every pattern.
- The flag `g` has no effect, and `y` lets a pattern match only at the start of the text. The compiler warns about both.
- `@expect.min` and `@expect.max` do not work on `decimal` and `long`, which are strings at runtime.

Three more annotations belong to validation, but are no rules themselves: `@expect.unknownProps` says what happens to [fields that an object does not have](#unknown-fields), `@expect.message` is the [text for a wrong type](/packages/typescript/validation-errors#write-your-own-message), and `@expect.array.key` names the fields that identify [an item of a list](#unique-items).

Semantic types such as `string.email` or `number.int.uint8` carry rules of their own, also inside a union, a list or a tuple (`string.email[]`). They are listed in the [Primitives Reference](/packages/typescript/primitives-reference).

## Fields that accept `null`

A rule also works on a field that may be `null` or missing. `null` passes, and every other value is checked:

```atscript
export interface Settings {
    @expect.min 0
    @expect.max 100
    discount: number | null

    @expect.maxLength 64
    slug?: string | null

    @expect.maxLength 5
    tags: string[] | null
}
```

A union of two real types, such as `number | string`, cannot have such a rule: the compiler reports `Expected type is (number), got union (number | string)`. Put the rule on a named type and use that type in the union:

```atscript
@expect.min 0
type Amount = number

export interface Fee {
    value: Amount | string
}
```

## Missing values and `null`

| Field | missing or `undefined` | `null` |
|---|---|---|
| `name: string` | error | error |
| `name?: string` | passes | passes |
| `name: string \| null` | error | passes |
| `name?: string \| null` | passes | passes |
| `data: unknown` | error | passes |

With the option [`partial`](/packages/typescript/validation-reference#partial), a missing field passes in every row.

`unknown` accepts every value except `undefined`, also as an item of a list, and checks nothing inside it.

## Required values

A plain `string` accepts the empty text. For a field that somebody must fill in, use `string.required`, or `@meta.required` if you want your own error text. For a checkbox that must be ticked, use `boolean.required`.

```atscript
export interface Signup {
    @meta.required 'Please enter your name'
    name: string

    city: string.required

    acceptTerms: boolean.required
}
```

| Value | on a string | on a boolean |
|---|---|---|
| `''`, or only spaces | error `REQUIRED` | |
| `false` | | error `REQUIRED_CHECKED` |
| missing or `null` | error `REQUIRED` | error `REQUIRED_CHECKED` |
| of another type | error `TYPE` | error `TYPE` |

If the field may be missing:

| Field with `@meta.required` | missing | `null` | `''` |
|---|---|---|---|
| `name?: string` | passes | **error** | error |
| `name: string \| null` | error | passes | error |
| `name?: string \| null` | passes | passes | error |

The first row matters for forms: if a form sends `null` for an input that was cleared, leave the field out instead, or allow `null` in the model. The forms of Atscript UI [refuse to clear such a field](https://ui.atscript.dev/forms/optional-fields#optional-and-required).

::: warning `@meta.required` stays where you write it
On a named type (`@meta.required` above `type Name = string`) it does not reach the fields that use the type. Make the type a `string.required` instead, or put the annotation on the field. A field that takes its type from another field (`ownerName: User.name`) does not get it either. See [Annotations](/packages/typescript/annotations#not-passed-on).
:::

## Numbers

- `NaN`, `Infinity` and `-Infinity` are never valid: error `NOT_FINITE`. For "no limit", use `null`, or accept the value in a [plugin](/packages/typescript/validator-plugins).
- `0` is a real limit: `@expect.min 0` refuses `-1`.

## `decimal` and `long`

Both are strings at runtime, so that no digit gets lost. A JavaScript number is refused with `TYPE_DECIMAL` or `TYPE_LONG`, and a text in the wrong form with `DECIMAL_FORMAT` or `LONG_FORMAT`.

| Type | Valid | Not valid |
|---|---|---|
| `decimal` | `'12.50'`, `'-3'`, `'+1.5'`, `'007'` | `'1e3'`, `'.5'`, `'1.'`, `' 1'` |
| `long` | `'0'`, `'-42'`, `'9007199254740993'` | `'+1'`, `'01'`, `'-0'`, `'1.0'` |

A `long` is between `-9223372036854775808` and `9223372036854775807`. To run the same test yourself, use `isLongText(text)` from `@atscript/typescript/utils`.

## Unique items

```atscript
export interface Order {
    @expect.array.uniqueItems 'This product is already in the list'
    lines: OrderLine[]

    @expect.array.uniqueItems
    tags: string[]
}

interface OrderLine {
    @expect.array.key
    product: string

    quantity: number.int
}
```

Two items are the same if

- all their `@expect.array.key` fields are equal, whatever the other fields hold;
- or, without such a field, if their whole content is equal. The order of the keys of an object does not matter, the order of a nested list does.

The error is at the second of the two: `lines.1`. Only the first repeated item is reported.

`@expect.array.key` alone checks nothing. Atscript DB also uses these fields to find [the item that a patch changes](https://db.atscript.dev/api/array-patches#keyed-object-arrays).

## Number of keys

`@expect.minKeys` and `@expect.maxKeys` are useful for an object with free keys, or with only optional fields:

```atscript
@expect.minKeys 1, 'Change at least one field'
export interface OrderChanges {
    customer?: string
    note?: string
}
```

| `unknownProps` ([option](/packages/typescript/validation-reference#unknownprops) or [annotation](#unknown-fields)) | Which keys count |
|---|---|
| `'error'`, `'strip'` | those that the model has |
| `'ignore'` | all keys of the object |

A key counts even if its value is `undefined`. The fields of the object are checked too, so their errors come in the same list.

## Unknown fields of one object {#unknown-fields}

A field that the model does not have is an error. Sometimes one object comes from another program that adds fields as it likes, while the rest should stay strict. `@expect.unknownProps` decides it for this object:

```atscript
export interface Payment {
    id: string
    amount: number

    // the provider adds fields to it at any time
    @expect.unknownProps 'strip'
    details: {
        method: string
        address: { city: string }
    }
}
```

| Value | A field that the object does not have |
|---|---|
| `'error'` | is an `UNEXPECTED_PROPERTY` error |
| `'strip'` | is removed, once the whole value has passed |
| `'ignore'` | stays, without an error |

- It wins over the [option `unknownProps`](/packages/typescript/validation-reference#unknownprops) of the validator, but only for this object. For the objects inside it, such as `address`, the option decides again.
- It can stand above an `interface`, or above a field whose type is an object. The field wins over the type.
- Like other annotations above an interface, it is taken over by `A & B`, but not by an interface that `extends` it: write it there again.
- For the objects of a list, or for an object that may be `null`, write it above the `interface` and use that type: `details: Details | null`, `lines: Line[]`.
- In a union, the first type that accepts the value wins, and with `'strip'` or `'ignore'` a type accepts extra fields. So write such a type last, or give all types a field that tells them apart (`kind: 'card'`).
- Like the option, `'strip'` changes your object, also when you give the validator no option. [`toStandardSchema()`](/packages/typescript/standard-schema) returns a copy instead, and a [`CheckOnlyValidator`](/packages/typescript/validation#check-only) only checks.
- In a table of [Atscript DB](https://db.atscript.dev), `'ignore'` belongs on an object with `@db.json`: there the extra fields are stored with the object. Do not write it above the table: a table has only the columns of its model. There, use `'strip'`.

## Rules about several fields

An annotation is about one field. There is none for "the end is not before the start" or "a reason is needed when the state is `rejected`": such a rule is code of your app. Write it where the data arrives:

| Where | Write it in |
|---|---|
| a table, over HTTP | `checkWrite` of the controller: [A rule about several fields](https://db.atscript.dev/http/write-rules#cross-field-rule). It sees the whole row, also after a change of one field |
| a form | `@ui.form.validate`: [Compare two fields](https://ui.atscript.dev/forms/validation#compare-two-fields). It runs in the browser only |
| anywhere else | a plugin of the validator: [Compare two fields](/packages/typescript/validator-plugins#compare-two-fields) |

When some fields belong to one value only, a [union](/packages/typescript/validation-errors#errors-of-a-union) says it without code: `{ state: 'approved' } | { state: 'rejected', reason: string }`.

## Order of the checks

A value first needs the right type. Then its rules run, and the first one it breaks is reported. A list that breaks a rule of its own, such as `@expect.maxLength`, is not checked any further: errors inside its items appear only after that is repaired. For a list that may be `null` (`string[] | null`) it is the other way round: first the items, then the rules of the list. The full order, for tools that must give the same result, is in the [Validation Specification](/plugin-development/validation-spec#constraint-annotations).

## Next steps

- [Errors and Messages](/packages/typescript/validation-errors): your own text for a rule
- [Convert and Clean Input](/packages/typescript/clean-input): trim and convert before the check
- [Validator Plugins](/packages/typescript/validator-plugins): rules that no annotation offers
