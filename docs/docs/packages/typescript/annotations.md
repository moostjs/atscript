# Annotations

An annotation adds a fact to a field or a type: a label, a rule, an example. It starts with `@` and stands on the line above. The validator reads the rules, and your code and other tools can read everything else.

```atscript
// src/order.as
@meta.description 'An order from the web shop'
export interface Order {
    @meta.label 'Email'
    customer: string.email

    @meta.label 'Quantity'
    @expect.min 1
    @expect.max 100, 'Please call us for larger orders'
    quantity: number.int

    @meta.sensitive
    cardNumber: string
}
```

The validator now refuses a quantity of 0, and your code can show the label:

```ts
import { Order } from './order.as'

Order.type.props.get('quantity')?.metadata.get('meta.label') // 'Quantity'
```

## The most used ones

| Annotation | What it says |
|---|---|
| `@meta.label 'Email'` | the name of the field for people |
| `@meta.description '…'` | a longer explanation |
| `@meta.required` | a text must not be empty, a checkbox must be ticked |
| `@meta.default '1'`, `@meta.example '3'` | values for [new and example data](/packages/typescript/create-data) |
| `@meta.sensitive` | do not show the value in logs |
| `@expect.minLength 2`, `@expect.maxLength 40` | the length of a text or a list |
| `@expect.min 1`, `@expect.max 100` | the limits of a number |
| `@expect.pattern '^[A-Z]{3}$'` | a regular expression that a text must match |
| `@normalize.trim` | removes spaces around a text when you [clean the input](/packages/typescript/clean-input) |

All others are in the [Annotations Reference](/packages/typescript/annotations-reference), and what each rule accepts is in [Validation Rules](/packages/typescript/validation-rules). Annotations with `@db.` come with [Atscript DB](https://db.atscript.dev/adapters/annotations), those with `@ui.` with Atscript UI, for [forms](https://ui.atscript.dev/forms/annotations) and [tables](https://ui.atscript.dev/tables/annotations).

Many rules need no annotation, because a [semantic type](/packages/typescript/primitives) has them already: `string.email`, `number.int.positive`.

## How to write one

- **One annotation per line.** Several arguments are separated by commas: `@expect.max 100, 'Too many'`.
- **An argument that may be missing can only be left out at the end.** If you want a message but no flags for a pattern, write an empty text for the flags: `@expect.pattern '^[A-Z]', '', 'Start with a capital letter'`.
- **Texts stand in single or double quotes and are taken as they are.** A backslash stays a backslash, so you write a pattern as in JavaScript: `'^\d+$'`, not `'^\\d+$'`.
- **For a quote inside a text, use the other kind outside:** `"Don't panic"`.

An annotation fits only where it makes sense. Otherwise the compiler reports an error, for example for `@expect.min 1` above a `string`: `Expected type is (number), got "string"`.

## Use annotations again

Annotations above a `type` go to every field that uses this type:

```atscript
// src/customer.as
@meta.label 'User name'
@expect.minLength 3
@expect.maxLength 20
export type Username = string

export interface Customer {
    username: Username

    @meta.label 'Invited by'
    @expect.maxLength 40
    invitedBy?: Username
}
```

- `username` has the label and both rules.
- `invitedBy` has its own label and allows 40 characters. It still needs at least 3, because this rule comes from `Username`.

So **the annotation on the field wins** over the same one on the type. `@expect.pattern` is the exception: it is added, and the text must match both patterns.

The same goes for a field that takes over [the field of another type](/packages/typescript/type-paths): `invitedBy: Customer.username`.

## What is not passed on {#not-passed-on}

Four annotations describe one field in its own place. They do not go to the fields that use the type:

| Annotation | Why it stays |
|---|---|
| `@meta.required` | another field may be empty |
| `@meta.default` | another field starts with another value |
| `@meta.readonly` | another field may be changed |
| `@meta.id` | a field that holds the id of a customer is not itself an id |

::: warning A required type does not make a field required
```atscript
@meta.required
export type Title = string

export interface Article {
    title: Title
}
```

`title` accepts an empty text, and there is no message about it. Use the semantic type instead, which is passed on: `type Title = string.required`. Or write `@meta.required` above the field.

A field that you take from another type, `title: Article.title`, always needs its own `@meta.required`, even if the original is a `string.required`. For that case the compiler has a warning.
:::

[Merge Rules](/packages/typescript/merge-rules#annotations) has the full order for types that are combined or annotated in several files.

## Next steps

- [Annotate a Type from Another File](/packages/typescript/ad-hoc-annotations): add labels to a model that you cannot change
- [Custom Annotations](/packages/typescript/custom-annotations): define your own
- [Read Metadata](/packages/typescript/metadata-export): use the annotations in your code
- [Validate Data](/packages/typescript/validation)
