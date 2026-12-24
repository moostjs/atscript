# What an Annotation Passes On

A model reuses its types: `billing: Address` has the type `Address`, and `email: User.email` is the field of `User` once more. This page explains whether your [annotation](./annotation-system) goes along, and which value counts when both places have one.

```atscript
export interface User {
    @shop.hint 'We never show it to others'
    @shop.unique
    email: string
}

export interface Order {
    email: User.email
}
```

The hint is as true for the order as for the user. But it would be wrong to pass on `@shop.unique`: a user may order twice. You decide this in the declaration:

```ts
// plugins/shop.ts
import { AnnotationSpec, createAtscriptPlugin } from '@atscript/core'

export const shopPlugin = () =>
  createAtscriptPlugin({
    name: 'shop',
    config: () => ({
      annotations: {
        shop: {
          hint: new AnnotationSpec({
            description: 'A hint below the field',
            argument: { name: 'text', type: 'string', userText: true },
          }),
          unique: new AnnotationSpec({
            description: 'No two records have the same value',
            nodeType: ['prop'],
            passedWhenReferred: false,
          }),
          tag: new AnnotationSpec({
            description: 'A word to find the field by',
            multiple: true,
            mergeStrategy: 'append',
            argument: { name: 'word', type: 'string' },
          }),
        },
      },
    }),
  })
```

Now `Order.email` has the hint, and it is not unique.

## Is it passed on? `passedWhenReferred` {#passedwhenreferred}

By default, an annotation is passed on. Ask what it is about:

| It describes | For example | `passedWhenReferred` |
| --- | --- | --- |
| the value, wherever it appears | a label, a hint, a rule for the data | `true`, the default |
| this one place | a key, an index, a default value, "is required" | `false` |

`false` stops the annotation where one type or field is used for another one:

| In the model | Annotations with `false` |
| --- | --- |
| a field with a type of its own name, `owner: User`: the annotations above `User` | not passed on |
| a field that names another field, `email: User.email` | not passed on |
| `type Both = User & Contact`: the annotations above `User` and `Contact` | not passed on |
| an alias with an annotation of its own, `@meta.label 'x'` above `type Member = User`: the annotations above `User` | not passed on |

They stay where the model means the same thing, not another use of it:

| In the model | Annotations with `false` |
| --- | --- |
| an alias without annotations, `type Member = User` | stay: `Member` is `User` |
| a copy, `annotate User as Member { … }` | stay |
| the fields that an interface gets with `extends`, and the fields of `User & Contact` | stay |

Four built-in annotations are declared this way: `@meta.id`, `@meta.required`, `@meta.default` and `@meta.readonly`. A field that points to the id of a user is not an id itself.

::: tip Annotations of a primitive
What a [primitive](./primitives-type-tags#annotations) brings along belongs to the type, so it reaches every field of that type, also through an alias and also with `passedWhenReferred: false`. For example, `string.required` stays required in `type Name = string.required`. Only a field that names another field, `name: User.name`, loses it.
:::

## Which value counts? `mergeStrategy` {#mergestrategy}

Often both places have the annotation: the type, and the field that uses it. With `'replace'`, the default, the one written nearer to the field counts:

```atscript
@shop.hint 'As on the envelope'
export type Name = string

export interface Order {
    customer: Name

    @shop.hint 'Who gets the parcel'
    receiver: Name
}
```

`customer` has the hint "As on the envelope", `receiver` has "Who gets the parcel".

With `'append'` both count. It works only together with `multiple: true`:

```atscript
@shop.tag 'person'
export type ContactName = string

export interface Parcel {
    @shop.tag 'delivery'
    receiver: ContactName
}
```

The value for `receiver` is `['person', 'delivery']`: first what comes from the type, then what the field adds. This is right for lists that grow, such as tags, indexes, or rules that all have to hold. The built-in `@expect.pattern` is one.

The same strategy applies when a field of `A & B` stands on both sides, and when an [`annotate` block](/packages/typescript/ad-hoc-annotations) changes a field. The whole order is in [Merge Rules](/packages/typescript/merge-rules#annotations). To take a value away, a block uses [`@annotate.reset`](/packages/typescript/remove-annotations).

## In your own code

- At runtime, `field.metadata.get('shop.hint')` gives the value that counts. You do nothing for it. [Runtime Metadata](./runtime-metadata) explains how a map finds it.
- In a plugin, `doc.fieldAnnotations(field)` follows the same rules. See [The Parsed Document](./document-api#doc-fieldannotations-node).
- The declaration decides also for values that code writes with `metadata.set()`: one with `passedWhenReferred: false` is not passed on.

A user may expect that a copied field keeps your annotation, and miss that it does not. You can [warn about it](./annotation-checks#diagnostics).

## Next steps

- [Check Where an Annotation Is Used](./annotation-checks)
- [Annotations in models](/packages/typescript/annotations)
