# Core Concepts

These are the words the rest of the documentation uses. Each has its own page with the details.

## Model

A model is a type in an `.as` file: an `interface`, or a `type` for a single value, a list or a choice. It describes data and contains no code. An `.as` file can hold several models and [import others](/packages/typescript/imports-exports).

```atscript
// src/customer.as
@expect.minLength 3
@expect.maxLength 20
export type Username = string

export interface Customer {
    @meta.label 'User name'
    username: Username

    email: string.email
}
```

See [Interfaces and Types](/packages/typescript/interfaces-types).

## Primitive and semantic type

A primitive is a basic type, such as `string`, `number` or `boolean`. A semantic type is a primitive with a meaning, written with a dot: `string.email`, `number.int`. For TypeScript it is still a `string` or a `number`. The validator also checks the meaning. See [Primitives](/packages/typescript/primitives).

## Annotation

An annotation is a line that starts with `@` and adds a fact to the field or type below it. The first part of its name says what it is about:

| Annotations | What they are for |
|---|---|
| `@meta.*` | labels, descriptions and other facts for people and tools |
| `@expect.*` | rules for the validator |
| `@normalize.*` | cleaning a text before the check |
| `@emit.*` | what the compiler adds to the generated code |
| `@db.*`, `@ui.*` | database and forms; they come with [Atscript DB](https://db.atscript.dev/guide/what) and [Atscript UI](https://ui.atscript.dev/guide/what) |

You can [define your own](/packages/typescript/custom-annotations). See [Annotations](/packages/typescript/annotations).

## Metadata

Metadata is what the annotations have become at runtime: names and values that your code can read.

```ts
import { Customer } from './customer.as'

Customer.type.props.get('username')?.metadata.get('meta.label') // 'User name'
```

See [Read Metadata](/packages/typescript/metadata-export).

## Validator

`Customer.validator()` returns an object that checks data against the model and lists what is wrong. It only answers: a text such as `'2'` stays a text, and is refused where a number belongs. See [Validate Data](/packages/typescript/validation).

## Generated files

Neither TypeScript nor Node.js can read `.as` files. So Atscript generates two files from each of them:

- **`customer.as.d.ts`** is for TypeScript. The compiler `asc` writes it, or the VS Code extension when you save the model.
- **`customer.as.js`** is for the running code. `asc` writes this one too. If you use a bundler, its [Atscript plugin](/packages/typescript/build-setup) makes the same code while it builds, and there is no such file.

That is why `Customer` is a type and an object at once: the type comes from the first file, the object from the second. See [Generated Files](/packages/typescript/code-generation).

## Configuration and plugins

`atscript.config.js` says where the models are and which plugins read them. A plugin adds annotations, primitives, or another kind of output. The TypeScript output is itself a plugin:

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
})
```

See [Configuration](/packages/typescript/configuration), and [Plugin Development](/plugin-development/) for a plugin of your own.
