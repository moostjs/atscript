# Annotate a Type from Another File

With an `annotate` block you add annotations to a type without touching the file that declares it. You need this for models that a tool generates, for models from a package, or if a model should have other labels in one place.

```atscript
// src/customer.as
export interface Address {
    street: string
    city: string
}

export interface Customer {
    name: string
    email: string.email
    address: Address
}
```

```atscript
// src/customer.labels.as
import { Customer } from './customer'

export annotate Customer {
    @meta.label 'Full name'
    name

    @meta.label 'Email address'
    @expect.maxLength 100
    email

    @meta.label 'City'
    address.city
}
```

In the block you write the annotations as usual, and below them the name of the field: no type, no `?`.

There are two forms:

| You write | What happens |
|---|---|
| `annotate Customer { … }` | changes `Customer` itself, everywhere it is used |
| `annotate Customer as CustomerForm { … }` | makes a copy with the name `CustomerForm`. `Customer` stays as it is |

## Change the type {#when-blocks-apply}

The block works as if its annotations stood in `customer.as`. But it only works if its file is loaded. So import the type from the file with the block:

```atscript
// src/order.as
import { Customer } from './customer.labels'

export interface Order {
    customer: Customer
}
```

`export annotate Customer` passes `Customer` on. It is the same type, not a second one, so you can use it together with a `Customer` from `./customer`.

If a file uses `Customer` and does not reach the block, the compiler warns: `"Customer" (declared in ./customer.as) is used by ./invoice.as without importing this file (directly or not): this annotate applies only in builds including this file …`. To make the warning go away, change the import in that file.

In TypeScript you can also load the block once, in the first file of your program:

```ts
// src/main.ts
import './customer.labels.as'
```

Load all blocks at the start. One that comes later, through `import()`, can be too late for types that are already in use.

## Make a copy

A copy is a type of its own, with a validator and a TypeScript type:

```atscript
// src/customer-form.as
import { Customer } from './customer.labels'

@meta.description 'The form for a new customer'
export annotate Customer as CustomerForm {
    @meta.label 'Your name'
    @expect.minLength 2
    name
}
```

What the copy does not set, it still takes from `Customer`, together with what other blocks add there: `email` has the label `Email address` in the form too. A block for `CustomerForm` changes only the copy. A copy has the same fields as the original; to add fields, [combine types](/packages/typescript/combine-types).

## Name the field

| In the block | Field |
|---|---|
| `address.city` | a field inside a field |
| `lines.price` | the `price` of every item in the list `lines` |
| `payment.amount`, if `payment` is a union | the `amount` of every type in the union that has it |
| `'first-name'`, `address['zip-code']` | a name with other characters |

- **`address.city` changes the city only for the address of a customer.** Other models that use `Address` keep their city as it is. To change it for all, write `annotate Address { … city }`.
- A field that does not exist is an error: `Unknown property "nickname" in "Customer"`.
- Each field can stand only once in a block.

Special cases, such as a type that contains itself, are in the [Merge Rules](/packages/typescript/merge-rules#block-paths).

## Annotate the type itself

Annotations above the word `annotate` go to the type, as `@meta.description` in the copy above. The compiler checks them as if they stood above the type: `@expect.min 2` on a text is an error. For a type without fields, the block is empty:

```atscript
// src/username.labels.as
import { Username } from './username'

@meta.label 'User name'
export annotate Username {}
```

## Which value counts

A block wins over the annotation in the original file. `@expect.pattern` is added instead, so the text must then match both patterns. To replace a pattern or to take an annotation away, see [Remove an Annotation](/packages/typescript/remove-annotations).

Set each annotation in one file only. If two blocks set the same one, a [fixed order](/packages/typescript/merge-rules#order-of-blocks) decides, and it is easy to misread.

## Generated types {#enriching-generated-types}

A generated `.as` file is written again each time, such as the models that [Atscript OData](https://odata.atscript.dev/guide/generating-models#enrich-the-generated-types) makes from a service. So your labels belong in a file of your own:

```atscript
// src/catalog.labels.as
import { Books } from './generated/catalog'

export annotate Books {
    @meta.label 'Title'
    title
}
```

Your other models import `Books` from `./catalog.labels`. The generated files cannot do that, so tell Atscript which files are generated, and it will not warn about them:

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
  generated: ['generated/**'], // from rootDir on
})
```

::: warning A gap in the warnings
If your file uses `Books` only through another generated type, such as `Authors` with a field `books: Books[]`, there is no warning, and the block may be missing. To be safe, import `./catalog.labels.as` at the start of your program.
:::

## Export a block {#export-rules}

`export annotate Customer { … }` exports `Customer` from this file too. This is the only way to pass on an imported type.

- The type can also stand in the same file. If it is not exported there, the block exports it.
- A file can export each name only once: `Duplicate export "Customer"`. So leave out `export` if the type is already exported there, or for a second block.
- Several files can export the same type. Import it from one of them, or you get `Duplicate identifier "Customer"`.
- Files cannot pass a type on in a circle: `Circular import of "Customer" … never reaches its declaration`.

## Types from a package {#packages}

Your block can change a type from a package, but the files of the package cannot import your block. If they use the type themselves, the compiler warns and names the package. Load your block before you use the package, or leave its type alone and annotate a copy: `export annotate User as AppUser { … }`.

## Good to know

- A bundler keeps a file that changes a type, even if you import nothing from it by name. A file that only makes copies can be left out if you use nothing of it.
- Vite reloads the whole page when you change a file with blocks.

## Next steps

- [Remove an Annotation](/packages/typescript/remove-annotations)
- [Merge Rules](/packages/typescript/merge-rules): blocks in several files, paths through unions
- [Configuration](/packages/typescript/configuration#generated): the option `generated`
