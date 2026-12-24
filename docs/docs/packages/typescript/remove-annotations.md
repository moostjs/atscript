# Remove an Annotation

An [`annotate` block](/packages/typescript/ad-hoc-annotations) can replace a label, but it cannot take one away, and a second `@expect.pattern` is added to the first. With `@annotate.reset` you remove an annotation that a field already has. The argument is its name without the `@`:

```atscript
// src/account.as
export interface Account {
    @expect.pattern '^[A-Z]'
    name: string

    login: string.email

    @meta.sensitive
    token: string
}

annotate Account {
    @annotate.reset 'expect.pattern'
    @expect.pattern '^[a-z]'
    name

    @annotate.reset 'expect.pattern'
    login
}

export annotate Account as PublicAccount {
    @annotate.reset 'meta.sensitive'
    token
}
```

- `name` has only the new pattern. What the same block sets counts after the reset, wherever the line stands.
- `login` accepts any text: the reset also removes what comes from the type of the field, here `string.email`.
- In the copy, `token` is not sensitive. In `Account` it still is.

## What it removes

It removes the annotation from this one field, wherever it comes from:

- the line above the field, and the type or primitive of the field
- the original, if the block makes a copy
- other blocks that [come before this one](/packages/typescript/merge-rules#order-of-blocks). A block that comes later can set the annotation again.

Nothing else changes: `annotate Client { … home.city }` removes it from the city of this address, not from `Address`. A rule that you remove is no longer checked, and it is not in the JSON Schema either.

To remove it from the type itself, write the reset above the word `annotate`. For several annotations, write one line for each.

## What goes wrong

| What you see | Reason |
|---|---|
| `@annotate.reset is allowed only in annotate blocks` | it stands above a normal field. Delete the annotation there instead |
| `Unknown annotation "@expect.patern"` | the name is misspelled |
| nothing happens on a field such as `Email \| null` or `Email[]` | the annotation is not on the field, but on `Email` inside the union or the list. Write the reset above `annotate Email {}`, or above a copy of `Email` |

## Next steps

- [Annotate a Type from Another File](/packages/typescript/ad-hoc-annotations)
- [Merge Rules](/packages/typescript/merge-rules#annotations): which value counts
