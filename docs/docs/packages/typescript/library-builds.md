# Publish a Library

This page is for a package whose TypeScript code uses models or exports them. If your package contains nothing but models, see [Publish Models](/packages/typescript/publish-models).

Three things decide whether the package works for others: the types of the models must be in its `.d.ts` files, `@atscript/typescript` must stay outside its bundle, and its version must fit the app.

## Build with tsdown

[tsdown](https://tsdown.dev) builds the code and the types in one run. Add the Atscript plugin, and it handles the models in both:

```ts
// tsdown.config.ts
import { defineConfig } from 'tsdown'
import atscript from 'unplugin-atscript/rolldown'

export default defineConfig({
  entry: ['src/index.ts'],
  dts: true,
  plugins: [atscript()],
})
```

```json
{
  "name": "@my-org/shop",
  "version": "1.0.0",
  "type": "module",
  "files": ["dist"],
  "exports": {
    ".": {
      "types": "./dist/index.d.mts",
      "import": "./dist/index.mjs"
    }
  },
  "scripts": {
    "build": "tsdown"
  },
  "dependencies": {
    "@atscript/typescript": "^0.2.0"
  }
}
```

The dependency belongs in `dependencies`, not in `devDependencies`: the finished code needs it, and tsdown leaves everything that is listed there out of the bundle.

Now the library can export a model like anything else:

```ts
// src/index.ts
import { Order } from './order.as'

export { Order }

export function isOrder(data: unknown): data is Order {
  return Order.validator().validate(data, true)
}
```

An app that imports `Order` gets the type with all fields, and the object with the validator and the labels.

## Build with another tool

| Tool | What to do |
|---|---|
| Vite in library mode | leave the package out of the bundle yourself: `rollupOptions: { external: [/^@atscript\//] }`. [Set Up Your Bundler](/packages/typescript/build-setup#vite-library) has the whole config |
| `rollup-plugin-dts` for the types | make it a build of its own without the Atscript plugin, and run `asc -f dts` before it. It then finds the `.as.d.ts` files next to the models |
| `tsc` for the types | run `asc -f dts` first. `tsc` does not copy the `.as.d.ts` files into its output, so copy them yourself |

If an app can use an exported model as a value, but its type has no fields, the declarations were built without the types of the model.

## Keep one version

Generated code works with the version of `@atscript/typescript` that generated it.

- After you update `@atscript/typescript`, build and publish the library again.
- The app should use the same version as the library. Accept a range such as `^0.2.0`, so that npm installs one copy for both. `npm ls @atscript/typescript` shows whether it did.
- With two copies, errors of the library are not recognized in the app. See [Keep one copy of the runtime](/packages/typescript/build-setup#one-copy).

## Models that import each other

Models may import each other in a circle: `order.as` imports `customer.as`, and `customer.as` imports `order.as`. This is supported in ES modules only. If a tool turns the generated code into CommonJS (`require`), avoid such circles or keep the generated modules as ES modules.

## If the generated code fails to load

A production build loads every generated module once, to be sure that it works. If one does not, the build stops with this message:

```text
the generated code fails to load … — an internal code generation error, please report it
```

This is a mistake in Atscript and not in your model. Please [report it](https://github.com/moostjs/atscript/issues) with the `.as` files.

`asc -f js` and one-time builds with Vite, Rollup and Rolldown (so also tsdown) make this check. For esbuild, webpack, Rspack and Farm, turn it on with the plugin option [`loadCheck: true`](/packages/typescript/build-setup#options).

If you generate code with your own script, wrap the call in `withLoadCheck()`:

```ts
// scripts/generate.ts
import { build } from '@atscript/core'
import { tsPlugin, withLoadCheck } from '@atscript/typescript'

const project = await build({ rootDir: 'src', plugins: [tsPlugin()] })
await withLoadCheck(() => project.write({ format: 'js' }))
```

## Next steps

- [Publish Models](/packages/typescript/publish-models): a package with models only
- [Set Up Your Bundler](/packages/typescript/build-setup): the options of the plugin
- [Compiled Validators](/packages/typescript/compiled-validators): faster checks in the published code
