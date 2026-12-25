# Set Up Your Bundler

With the plugin `unplugin-atscript` your bundler can import `.as` files directly, and you do not have to generate `.js` files yourself.

```bash
npm install @atscript/typescript
npm install -D @atscript/core unplugin-atscript
```

You also need a [configuration file](/packages/typescript/configuration), `atscript.config.js`.

## Vite

```js
// vite.config.js
import atscript from 'unplugin-atscript/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [atscript()],
})
```

Now you can import a model by its file name:

```ts
// src/main.ts
import { Order } from './order.as'

Order.validator().validate({ product: 'Tea' })
```

Add the plugin next to those of your framework, for example `plugins: [atscript(), vue()]`. Vitest uses the same configuration, so your tests can import models too.

::: warning TypeScript needs one more step
The plugin never writes `.d.ts` files. The types come from the [VS Code extension](/packages/vscode/), which writes them when you save a model, or from `npx asc -f dts`. In CI, run this command before `tsc`: see [Types in CI](/packages/typescript/installation#types-in-ci).
:::

### Vite for a library {#vite-library}

A library, or a server that you build with Vite, should not contain a copy of Atscript. Leave it out of the bundle, together with your other dependencies:

```js
// vite.config.js
import atscript from 'unplugin-atscript/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [atscript()],
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'] },
    rollupOptions: {
      external: [/^@atscript\//, 'express'], // names, as you write them in imports
    },
  },
})
```

Do not write `external: [/node_modules/]`. It puts the full path of a folder on your computer into the result, and the library then works nowhere else.

For the types of a library, see [Publish a Library](/packages/typescript/library-builds).

## Other bundlers

Each bundler has its own import. The rest is the same:

::: code-group

```js [Rollup]
// rollup.config.js
import atscript from 'unplugin-atscript/rollup'

export default {
  input: 'src/index.js',
  output: { dir: 'dist' },
  external: [/^@atscript\//],
  plugins: [atscript()],
}
```

```js [Rolldown]
// rolldown.config.js
import atscript from 'unplugin-atscript/rolldown'

export default {
  input: 'src/index.ts',
  output: { dir: 'dist' },
  external: [/^@atscript\//],
  plugins: [atscript()],
}
```

```js [esbuild]
// build.js
import { build } from 'esbuild'
import atscript from 'unplugin-atscript/esbuild'

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  format: 'esm',
  outdir: 'dist',
  external: ['@atscript/*'],
  plugins: [atscript()],
})
```

```js [webpack]
// webpack.config.js
import atscript from 'unplugin-atscript/webpack'

export default {
  entry: './src/index.js',
  plugins: [atscript()],
}
```

```js [Rspack]
// rspack.config.js
import atscript from 'unplugin-atscript/rspack'

export default {
  entry: './src/index.js',
  plugins: [atscript()],
}
```

```js [Farm]
// farm.config.js
import atscript from 'unplugin-atscript/farm'

export default {
  plugins: [atscript()],
}
```

:::

The `external` lines are for a server or a library. For an app in the browser, leave them out.

### Next.js

See [Next.js](/packages/typescript/nextjs), with webpack and with Turbopack.

## Options

The options are the same for every bundler: `atscript({ strict: false })`.

| Option | Default | Meaning |
|---|---|---|
| `strict` | `true` | a model with an error stops the build. With `false`, the error is only logged, and everything that this file exports is `undefined` |
| `root` | the `root` of Vite; elsewhere the folder where you run the bundler | where the plugin starts to look for `atscript.config.js`, going up. An absolute path, or one relative to the folder where you start the bundler. Set it if you start another bundler from a different folder |
| `compileValidators` | as in the configuration file | `true`, `false` or `'ssr'`: [compiled validators](/packages/typescript/compiled-validators#per-build-override-in-unplugin-atscript) for this build |
| `loadCheck` | on for one-time builds with Vite, Rollup and Rolldown, otherwise off | loads all generated code once, to be sure that it works. See [If the generated code fails to load](/packages/typescript/library-builds#if-the-generated-code-fails-to-load) |

Annotations, primitives and plugins are set in [`atscript.config.js`](/packages/typescript/configuration), not here. `include` and `exclude` of that file do not matter: the plugin compiles the models that your code imports.

## Keep one copy of the runtime {#one-copy}

The generated code, your own code and packages such as `@atscript/moost-validator` all import `@atscript/typescript/utils`. They must get the same copy. If one copy is inside your bundle and another one is loaded from `node_modules`:

- `error instanceof ValidatorError` is `false` for an error of the other copy. A server then answers with `500` where you expect `400`.
- [Compiled validators](/packages/typescript/compiled-validators) are not found, and checks are slower.

So decide for all of it at once:

| Build | Rule |
|---|---|
| server or library | leave all of `@atscript/*` out of the bundle: `external: [/^@atscript\//]`. Naming only `@atscript/typescript` is not enough, because the runtime is in `@atscript/typescript/utils` |
| browser | bundle everything |

A [Moost](https://moost.org/moost/what) app that is built together with its front end is the exception: its server bundle contains everything, and no copy is left outside. See [Bundling](https://moost.org/webapp/bundling#the-rule) in the Moost docs.

The same happens if one part of a program loads the package with `import` and another one with `require()`. Use one of the two everywhere. `npm ls @atscript/typescript` shows whether two versions are installed.

## While you develop

- **A change of a model works like a change of any other file.** Vite, webpack, Rspack and Farm update the page; Rollup and Rolldown build again in watch mode. Models that depend on the changed one are updated too.
- **A file with [`annotate` blocks](/packages/typescript/ad-hoc-annotations) reloads the whole page in Vite.** Such a block changes a type of another file, and this cannot be undone while the page is open.
- **A change of `atscript.config.js` needs a restart** of the dev server.

## If something goes wrong

| Message | Reason |
|---|---|
| `Unknown annotation "@db.table"`, although the plugin is in your configuration | the configuration file was not found. Set `root` |
| `Cannot find module './order.as'` from TypeScript | the `.d.ts` files are missing. Run `npx asc -f dts` |
| `the generated code fails to load …` | a mistake in Atscript: see [Publish a Library](/packages/typescript/library-builds#if-the-generated-code-fails-to-load) |

## Next steps

- [Configuration](/packages/typescript/configuration): folders, plugins, output
- [Publish a Library](/packages/typescript/library-builds): bundle code and types for others
- [Test with `.as` Files](/packages/typescript/testing-fixtures): models that only your tests use
