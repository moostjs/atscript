# Generated Files

Atscript makes two files from each `.as` file. You never edit them, but it helps to know what is inside when an error message or your editor leads you there.

| File | For | Made by |
|---|---|---|
| `product.as.d.ts` | TypeScript and your editor | `asc -f dts`, or the VS Code extension when you save |
| `product.as.js` | the running code | `asc -f js`. With a bundler there is no such file: its [plugin](/packages/typescript/build-setup) makes the same code in memory |

`asc -f dts` also writes one [`atscript.d.ts`](/packages/typescript/configuration#the-atscript-d-ts-file) for the whole project, with the names of all annotations.

## `.as.d.ts` {#dts}

```atscript
// src/product.as
import { Customer } from './customer'

export interface Product {
    @meta.label 'Product name'
    name: string
    price: decimal
    stock?: number.int
    seller: Customer.address
}

export type Tags = string[]
```

becomes, without comments:

```ts
import type { TAtscriptField, TAtscriptTypeArray, TAtscriptTypeObject, TMetadataMap, TValidatorOptions, Validator } from '@atscript/typescript/utils'
import { Customer } from './customer.as'

export declare class Product {
  name: string
  price: decimal
  stock?: number /* int */
  seller: TAtscriptField<Customer, "address">
  static __is_atscript_annotated_type: true
  static type: TAtscriptTypeObject<keyof Product & string, Product>
  static metadata: TMetadataMap<AtscriptMetadata>
  static validator: (opts?: Partial<TValidatorOptions>) => Validator<typeof Product>
  static toJsonSchema: () => any
  static toExampleData?: () => any
}

export type Tags = string[]
declare namespace Tags {
  const type: TAtscriptTypeArray<Tags>
  // … and the same members as above
}
```

An `interface` becomes a class, so that `Product` is a type and an object at once. A `type` becomes a type, and a namespace with the same name for the object.

| Member | What it gives |
|---|---|
| `type` | the [structure](/packages/typescript/type-definitions) with all fields |
| `metadata` | the [annotations](/packages/typescript/metadata-export) above the type |
| `validator()` | a [validator](/packages/typescript/validation) |
| `toJsonSchema()` | the [JSON Schema](/packages/typescript/json-schema#a-method-on-the-type). It throws an error unless you turn it on, for the project or with `@emit.jsonSchema` for one type. Until then your editor strikes it out |
| `toExampleData?.()` | [example data](/packages/typescript/create-data). It exists only with the option [`exampleData`](/packages/typescript/plugin-options#exampledata) |

### How fields are written {#fields}

| In the model | In the `.d.ts` |
|---|---|
| `string.email`, `number.int` | `string /* email */`, `number /* int */` |
| `decimal`, `long` | `decimal`, `long`: both are [a `string`](/packages/typescript/exact-numbers#in-typescript) |
| `unknown` | `unknown` |
| `phantom` | only a comment. The field is not part of the data |
| `[*]: string` | `[key: string]: …` with the types of all fields |
| `Customer.id`, a single value | the type of the field: `string /* id */` |
| `Customer.address`, anything else | `TAtscriptField<Customer, "address">`. This is `Customer['address']`, but it also works through `null` and [unions](/packages/typescript/merge-rules#type-paths) |
| a type that your file does not import, but gets through a parent | `import("./tables.as").Status` |

With [Atscript DB](https://db.atscript.dev), a table gets more members, such as `__flat` and `__pk`. They exist only for TypeScript: see [What the Generated Class Tells TypeScript](https://db.atscript.dev/api/tables#generated-class).

::: warning TypeScript also finds types without `export`
If a model file does not export a type, TypeScript may still let you import it: in a `.d.ts` file, it counts every declaration as exported. When the program runs, the import is missing. So if an import from an `.as` file is `undefined`, or your bundler does not find it, look for a missing `export` in the model.
:::

## `.as.js` {#js}

This file contains the same names as real classes, with the structure, the annotations and the validator. It is made of calls to internal functions of `@atscript/typescript`, which can change at any time. Import the file, but do not copy or edit it.

The [options of `ts()`](/packages/typescript/plugin-options) decide what else is in it: JSON Schemas, example data, compiled validators, and how one model imports another.

The code uses `import` and `export`. If a tool turns it into CommonJS (`require`), it still works, except for models that import each other in a circle.

## Next steps

- [CLI](/packages/typescript/cli): make the files
- [Runtime Types](/packages/typescript/type-definitions): what is in `type` and `metadata`
- [Write a Code Generator](/plugin-development/code-generation): make files of another kind
