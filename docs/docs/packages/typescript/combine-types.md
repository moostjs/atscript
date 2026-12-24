# Extend and Combine Types

Fields that several models share belong in a type of their own. Other models take them over with `extends`, or with `&`.

```atscript
// src/article.as
export interface Entity {
    @meta.label 'Id'
    id: string.uuid
}

export interface Dated {
    @meta.label 'Created'
    createdAt: number.timestamp
}

export interface Article extends Entity, Dated {
    @meta.label 'Title'
    title: string.required
}
```

`Article` has the fields `id`, `createdAt` and `title`. The inherited fields keep their rules and labels.

## Extend an interface

- You can extend one or several interfaces.
- Only the fields are inherited. An annotation above the parent interface itself, such as `@meta.description`, is not.
- A field that the parent has cannot be declared again: `Property "id" already exists in parent "Entity" — override in extends is not allowed`.

To give an inherited field another label or one more rule, add an `annotate` block to the file of `Article`:

```atscript
annotate Article {
    @meta.label 'Article number'
    id
}
```

This changes the `id` of `Article` only, not of `Entity`. The block can also stand in another file: see [Annotate a Type from Another File](/packages/typescript/ad-hoc-annotations).

## Combine types with `&`

`A & B` has the fields of both. Use it with `type`, where you do not need a new interface, or where a field should become stricter:

```atscript
// src/public-article.as
import { Article, Dated } from './article'

export type PublicArticle = Article & {
    @expect.maxLength 80
    title: string
}

export type Comment = Dated & { text: string }
```

A `title` of `PublicArticle` must satisfy both sides: it is required, as in `Article`, and has at most 80 characters.

If both sides have the same field, its types are combined too:

| Left | Right | Result |
|---|---|---|
| `string` | `string.email` | `string.email` |
| `'open' \| 'shipped'` | `'open'` | `'open'` |
| `note?: string` | `note: string` | `note: string`, required |
| `address: { city: string }` | `address: { zip: string }` | an address with both fields |
| `string` | `number` | nothing fits: see [below](#when-nothing-fits) |

An interface cannot end with `& Other`. Write `type`.

## Which annotation wins

When several types give the same field an annotation, all different annotations are kept. For the same annotation:

1. An annotation on a field that you write in place, as `title` above, wins over a named type.
2. Between named types, the last one wins. This goes for `A & B` and for `extends A, B`.
3. `@expect.pattern` is collected instead: the text must match the patterns of all types.

```atscript
export interface Person {
    @meta.label 'Name'
    @expect.maxLength 40
    name: string
}

export interface Company {
    @meta.label 'Company name'
    @expect.minLength 2
    name: string
}

export type Customer = Person & Company
```

`Customer.name` has the label `Company name`, at least 2 characters and at most 40.

## Combine with a union

`&` reaches each type of a union:

```atscript
export interface Card {
    kind: 'card'
    last4: string
}

export interface Invoice {
    kind: 'invoice'
    dueInDays: number.int
}

export type Payment = { amount: decimal } & (Card | Invoice)
```

A `Payment` is an amount with the fields of a card, or an amount with the fields of an invoice.

An interface cannot extend a union: `An interface can't extend a union; use a merge`. Only `| null` is allowed, and is ignored: extending a `type MaybeCard = Card | null` is extending `Card`.

## When nothing fits

Sometimes no value can satisfy both sides, as with `string & number`. The type of the field is then `never`, and the compiler warns: `… cannot be merged at "X.field"; the type resolves to never`. The code is still generated, but the validator refuses every value of this field. So take the warning seriously.

The same happens to some combinations that the compiler cannot work out, mostly when both sides have a field with several objects to choose from:

```atscript
type A = { payment: Card | Invoice }
type B = { payment: { amount: decimal } }

export type Order = A & B // Warning: payment resolves to never
```

Write the combination directly on the field: `payment: (Card | Invoice) & { amount: decimal }`.

## Errors and what to do

| Message | What to do |
|---|---|
| `override in extends is not allowed` | combine with `&`, or annotate the inherited field |
| `An interface can't extend a union` | write a `type` with `&` |
| `Circular extends: A → B → A` | two interfaces extend each other: put the shared fields into a third one |
| `a type cannot be an operand of its own merge` | refer to the type from a field: `interface X extends A { next?: X }` |
| `union members are not supported in recursive merges` | give the parts names, see [Merge Rules](/packages/typescript/merge-rules#errors) |
| `merge too complex: split it with named types` | give the parts names: `type AB = A & B` |

## Next steps

- [Merge Rules](/packages/typescript/merge-rules): the result of `&` for every kind of type
- [Reuse a Field](/packages/typescript/type-paths): take over a single field instead of all of them
- [Annotate a Type from Another File](/packages/typescript/ad-hoc-annotations)
