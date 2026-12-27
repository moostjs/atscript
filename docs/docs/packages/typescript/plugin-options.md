# TypeScript Plugin Options

`ts()` in your [configuration file](/packages/typescript/configuration) decides what the generated code contains. Without options you get types, metadata and validators.

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts({ jsonSchema: 'lazy', exampleData: true })],
})
```

| Option | Values | Default | What it does |
|---|---|---|---|
| [`jsonSchema`](#jsonschema) | `false`, `'lazy'`, `'bundle'` | `false` | `Product.toJsonSchema()` |
| [`jsonSchemaOptions`](#jsonschemaoptions) | `{ closed, annotations, enums, optionalNull }` | `{}` | the form of that schema |
| [`exampleData`](#exampledata) | `true`, `false` | `false` | `Product.toExampleData()` |
| [`compileValidators`](#compilevalidators) | `true`, `false` | `false` | faster validation of valid data |
| [`moduleExtension`](#moduleextension) | `'.as'`, `'.as.js'`, `'.as.mjs'` | `'.as'` | how generated files import each other |

After a change, generate the files again. The options change the `.d.ts` files too: your editor strikes out a method that is turned off, and says how to turn it on.

## `jsonSchema`

Controls the method `toJsonSchema()` of the generated types.

| Value | `Product.toJsonSchema()` |
|---|---|
| `false` | throws an error that says how to turn it on |
| `'lazy'` | makes the schema at the first call and keeps it. After a change of the metadata, it makes the schema again |
| `'bundle'` | returns a schema that was made during the build |

- Take `'lazy'` on a server. Take `'bundle'` if the first call must be fast too.
- Leave it off for code that goes to a browser and does not need schemas: both values add the code that builds a schema.
- With `'bundle'`, a label or rule that your program changes while it runs is not in the schema. Blocks with [`annotate`](/packages/typescript/ad-hoc-annotations) in your `.as` files always are.

To turn it on for a single type, write [`@emit.jsonSchema`](/packages/typescript/json-schema#one-type) above it. This works like `'bundle'`.

You never need the option for [`buildJsonSchema(Product)`](/packages/typescript/json-schema). This function always works.

## `jsonSchemaOptions`

The options that `toJsonSchema()` uses, in all modes:

```js
ts({ jsonSchema: 'bundle', jsonSchemaOptions: { closed: true } })
```

They are the [options of `buildJsonSchema()`](/packages/typescript/json-schema#options), without `strict` and `describe`: [schemas for language models](/packages/typescript/json-schema-llm) are always made with the function.

## `exampleData`

With `true`, every generated type gets the method `toExampleData()`. It makes a new object at each call, from the `@meta.example` annotations of the model:

```ts
import { Product } from './product.as'

const example = Product.toExampleData?.()
```

The method is optional in the generated types, so call it with `?.()`. Without the option it does not exist. The function behind it always works: [`createDataFromAnnotatedType(Product, { mode: 'example' })`](/packages/typescript/create-data).

## `compileValidators`

With `true`, the generated code contains a ready-made check for each type, and valid data passes validation much faster. The code gets larger, so leave it off for browsers. [Compiled Validators](/packages/typescript/compiled-validators) explains when it helps, how to turn it on for single types, and how a bundler can set it for each build.

## `moduleExtension`

One model may import another. This option sets how the generated `.js` files write such an import:

| Value | `import { Address } from './address'` becomes | For |
|---|---|---|
| `'.as'` | `from "./address.as"` | bundlers |
| `'.as.js'` | `from "./address.as.js"` | Node.js without a bundler |
| `'.as.mjs'` | `from "./address.as.mjs"` | tools that rename the generated files to `.as.mjs` |

`asc` writes `address.as.js`. So if Node.js loads the files that `asc` wrote, take `'.as.js'`, in a package with `"type": "module"`:

```js
ts({ moduleExtension: '.as.js' })
```

Without it, Node.js stops at the first model that imports another one: `Unknown file extension ".as"`.

- Imports from packages always keep `.as`, because the [`exports` of the package](/packages/typescript/publish-models) lead to the right file.
- With `'.as.js'` and with `'.as.mjs'`, the `.d.ts` files import `./address.as.js`. TypeScript finds the types under this name with every `moduleResolution`, also with `nodenext`.

## Next steps

- [Configuration](/packages/typescript/configuration): all other settings
- [CLI](/packages/typescript/cli): generate the files
- [Generated Files](/packages/typescript/code-generation): what is in them
