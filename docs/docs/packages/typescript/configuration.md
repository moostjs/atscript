# Configuration

`atscript.config.js` tells Atscript where your models are, which files it generates, and which plugins add annotations or output. The compiler `asc`, the bundler plugin and the VS Code extension all read this file.

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
})
```

`defineConfig()` gives you completion and checks in the editor. It changes nothing.

## Options

All paths and patterns are relative to `rootDir`. `rootDir` itself is relative to the configuration file, wherever you start the tool.

| Option | Default | Meaning |
|---|---|---|
| `rootDir` | the folder of the configuration file | the folder with your models |
| `plugins` | none | what reads the models. For TypeScript you need `ts()`, with its [own options](/packages/typescript/plugin-options). Without a plugin `asc` writes nothing |
| `include` | `['**/*.as']` | patterns for the files that `asc` compiles. They must match files, not folders: `shop/**/*.as` |
| `exclude` | `['**/node_modules/**']` | patterns for files to skip |
| `entries` | none | a list of files, without patterns. If you set it, `include` and `exclude` are not used |
| `outDir` | next to each `.as` file | the folder for the generated files. The folders below `rootDir` are kept |
| `format` | `'dts'` | what `asc` writes: `'dts'`, `'js'` or `'dts,js'`. The option [`-f`](/packages/typescript/cli) wins over it |
| `unknownAnnotation` | `'error'` | what happens with an annotation that nobody defined: `'error'`, `'warn'` or `'allow'` |
| `annotations` | none | [annotations of your own](/packages/typescript/custom-annotations) |
| `primitives` | none | [primitives of your own](/packages/typescript/custom-primitives) |
| `generated` | none | patterns for [`.as` files that a tool writes](#generated) |
| `db`, `models` | none | the database connection and the models of packages, for [`asc db sync`](https://db.atscript.dev/sync/configuration) |

::: warning
Your `exclude` replaces the default. Keep `'**/node_modules/**'` in the list, or `asc` also compiles the models in installed packages:

```js
exclude: ['**/node_modules/**', '**/*.draft.as']
```
:::

- **`include`, `exclude`, `entries`, `outDir` and `format` are for `asc`.** A bundler compiles the models that your code imports, and writes no files. The VS Code extension uses `outDir`, and always writes the `.d.ts` file.
- **A pattern in `include` or `exclude` cannot start with `!`.** To skip files, list them in `exclude`.
- **With `'warn'` or `'allow'`, only the first argument of an unknown annotation is kept.** [Define the annotation](/packages/typescript/custom-annotations#unknown) to keep them all.
- **An example with everything in another folder:** `rootDir: 'models'` with `outDir: '../generated'` writes `models/shop/order.as` to `generated/shop/order.as.d.ts`.

## Names and formats of the file

These names are possible. If a folder has more than one, the first one of this list is used, and a warning names the others:

1. `atscript.config.js`
2. `atscript.config.mjs`
3. `atscript.config.cjs`
4. `atscript.config.ts`
5. `atscript.config.mts`
6. `atscript.config.cts`

A `.js` file is loaded the way Node.js does it: with `import` and `export` your `package.json` needs `"type": "module"`. Otherwise name the file `atscript.config.mjs`. A TypeScript file works without any preparation, and may import other local files.

If the file cannot be loaded, for example because a package is missing, `asc` and the bundler stop with an error. The VS Code extension goes on with the default settings until you change the file.

## Where the file is found

Each tool starts in one folder and goes up, folder by folder, until it finds a configuration file:

| Tool | Starts in |
|---|---|
| `asc` | the folder where you run it. `asc -c <path>` names the file instead |
| bundler plugin | the `root` of Vite. With other bundlers the folder where you run them, or the [`root` option](/packages/typescript/build-setup#options) of the plugin |
| VS Code extension | the folder of the `.as` file. It goes up to the workspace folder |

So in a monorepo each package can have its own file, or all share one at the top.

Without a configuration file, `asc` and the bundler plugin work with the default settings and the TypeScript plugin. `asc` then compiles the folder in which you run it.

## `generated`

Some tools and plugins write `.as` files, for example from an OpenAPI or [OData](https://odata.atscript.dev/guide/generating-models) description. Name them here, so that Atscript knows that nobody edits them:

```js
generated: ['generated/**', 'orders.gen.as']
```

This matters if you [annotate a generated type](/packages/typescript/ad-hoc-annotations#enriching-generated-types) from a file of your own. Normally the compiler warns when a file uses the type without importing yours. A generated file cannot do that, so it is left out of the warning.

- A folder needs `/**`: `generated/**`, not `generated`.
- `**` does not match names that start with a dot. Write them out: `.cache/**`.
- A `!` at the start has no special meaning.
- Absolute paths are possible.
- A plugin can add its files to the list by itself, in its [`config()` hook](/plugin-development/plugin-hooks#config).

## The `atscript.d.ts` file

`asc -f dts` also writes `atscript.d.ts` into `rootDir`. It contains the names and value types of all annotations in your project, so that `metadata.get('meta.label')` is typed in your code. They are global types: `AtscriptMetadata` for the annotations, `AtscriptPrimitiveTags` for the tags of the primitives. Your `tsconfig.json` must cover it, for example with `"include": ["src"]`.

Run `asc -f dts` again after each change of the configuration. Otherwise the editor does not know new annotations and primitives.

## Options of the TypeScript plugin

They have their [own page](/packages/typescript/plugin-options).

### `jsonSchema`

See [`jsonSchema`](/packages/typescript/plugin-options#jsonschema): turns on `toJsonSchema()`.

### `exampleData`

See [`exampleData`](/packages/typescript/plugin-options#exampledata): turns on `toExampleData()`.

## Next steps

- [CLI](/packages/typescript/cli): the options of `asc`
- [Set Up Your Bundler](/packages/typescript/build-setup): Vite, webpack and others
- [Plugin Development](/plugin-development/): write a plugin of your own
