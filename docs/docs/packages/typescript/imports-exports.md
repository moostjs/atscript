# Imports and Exports

A model can use types from other `.as` files, and your TypeScript code can import every type that a file exports.

## Between `.as` files

```atscript
// src/customer.as
export interface Customer {
    name: string
    address: Address
}

interface Address {
    street: string
    city: string
}
```

```atscript
// src/order.as
import { Customer } from './customer'

export interface Order {
    customer: Customer
    quantity: number.int
}
```

- Without `export`, a type can be used only in its own file, as `Address` here.
- The order in a file does not matter: a type can be used above the line that declares it.
- `'./customer'` and `'./customer.as'` are the same file.
- Two files may import each other.

## From TypeScript

In a `.ts` file, write the extension:

```ts
// src/app.ts
import { Order } from './order.as'

const order: Order = {
  customer: { name: 'Ada', address: { street: 'Main St 1', city: 'Leiden' } },
  quantity: 2,
}

Order.validator().validate(order)
```

Import it as here, not with `import type`: the validator and the metadata belong to the object, and `import type` brings only the type.

This import needs two things:

| Who reads it | What it needs | Where it comes from |
|---|---|---|
| TypeScript and your editor | `order.as.d.ts` | the VS Code extension when you save, or `asc -f dts` |
| the running code | the code for `order.as` | the [plugin of your bundler](/packages/typescript/build-setup) |

A bundler plugin does not write `.d.ts` files. If TypeScript does not find `./order.as`, run `npx asc -f dts`, and check the [TypeScript settings](/packages/typescript/installation#typescript-settings).

**Without a bundler**, generate the `.js` files with `asc -f dts,js` and import them by their name: `import { Order } from './order.as.js'`. If your models import each other, also set [`moduleExtension: '.as.js'`](/packages/typescript/plugin-options#moduleextension). Without it, Node.js stops with `Unknown file extension ".as"`.

## From a package

A package can contain `.as` files. Import them by the name of the package and the path, without `./`:

```atscript
import { Customer } from '@my-org/models/customer'

export interface Order {
    customer: Customer
}
```

In TypeScript, add the extension again:

```ts
import { Customer } from '@my-org/models/customer.as'
```

Atscript looks for the package in `node_modules`, first in the folder of the importing file and then in the folders above. To make such a package yourself, see [Publish Models](/packages/typescript/publish-models).

For an alias such as `@models/customer`, a [config plugin](/plugin-development/plugin-hooks#resolve) tells Atscript which file it means. Your bundler and TypeScript need the same alias.

## What is not supported

These lines are errors in an `.as` file:

| Line | Instead |
|---|---|
| `export default interface User { … }` | `export interface User { … }` |
| `import User from './user'` | `import { User } from './user'` |
| `import * as models from './models'` | name the types you need |
| `import { User as Person } from './user'` | `import { User } …` and then `type Person = User` |
| `export { User } from './user'`, `export * from './user'` | import the type from its own file |
| `import { helper } from './helper.ts'` | an `.as` file can import only `.as` files |

There is one way to pass a type on: a file that adds annotations to an imported type [can export it again](/packages/typescript/ad-hoc-annotations#export-rules).

## Next steps

- [Set Up Your Bundler](/packages/typescript/build-setup)
- [Publish Models](/packages/typescript/publish-models)
- [Generated Files](/packages/typescript/code-generation): what is in the `.d.ts` and `.js` files
