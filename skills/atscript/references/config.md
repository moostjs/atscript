# Config

`atscript.config.{ts,mts,cts,js,mjs,cjs}` at project root. Discovered by walking up from any `.as` file. Several in one folder: the first of `.js`, `.mjs`, `.cjs`, `.ts`, `.mts`, `.cts` wins, one warning names the ignored ones — keep one.

## `defineConfig`

Identity function: types the shape, changes nothing.

```js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: './src',
  include: ['**/*.as'],
  exclude: ['**/node_modules/**'],
  plugins: [ts()],
})
```

TS configs (`.ts` / `.mts` / `.cts`) are bundled with rolldown before each load (packages stay external) — imports, `__dirname`, and top-level await all work, and an edit of the file or a local module it imports is seen by the next load. The bundled copy is written to `node_modules/.atscript-temp/` (the nearest `node_modules`; beside the config when there is none) and removed after the load. JS configs (`.js` / `.mjs` / `.cjs`) load as Node loads them, the file itself fresh on each load; the modules they import stay cached by Node (a local one is read once per process).

## Fields

| Field               | Type                                | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rootDir`           | `string`                            | Base dir; `include`/`exclude`/`entries`/`outDir` resolve against it. Relative = relative to the config file's dir (CLI from any subfolder, bundler, editor alike). Default: the config file's dir; no config file → CLI cwd / bundler `root`.                                                                                                                                                                                                                                                                                                                                                             |
| `include`           | `string[]`                          | Globs of `.as` files that `asc` compiles (folders a glob matches are skipped). Default: `['**/*.as']`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `exclude`           | `string[]`                          | Globs to skip. Default: `['**/node_modules/**']`; your list replaces it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `generated`         | `string[]`                          | Globs (relative to `rootDir`, or absolute) of `.as` files a tool/plugin writes. Their own uses of a type don't count for the unreachable-`annotate` warning (they can't import the app's block file); read from the block file's config (build = editor). App files using the type directly still warn; files reaching it only via generated types aren't checked → import the block file at startup. Entry = files (dir → `/**`); `**` skips dot files; never a negation (`!`/`#` literal). Plugins add entries via `config()` → `{ generated: [...] }` (concatenated with the user's, same resolution). |
| `entries`           | `string[]`                          | Explicit entry files (relative to `rootDir`) — replaces glob discovery. Used by `prepareFixtures()`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `outDir`            | `string`                            | Where generated outputs go (folders below `rootDir` kept). Default: next to sources. `atscript.d.ts` always stays in `rootDir`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `format`            | `string`                            | What `asc` writes: `'dts'`, `'js'`, `'dts,js'`, a plugin's format. CLI `-f` wins; the editor and bundlers ignore it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `plugins`           | `TAtscriptPlugin[]`                 | Ordered. A config without plugins: `asc` writes nothing (warns, exit `0`); the bundler plugin falls back to `ts()`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `unknownAnnotation` | `'error' \| 'warn' \| 'allow'`      | Annotations nobody defined. Default `'error'`. See [annotations.md](annotations.md#backtick-argument-types).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `primitives`        | nested object                       | Extend built-in primitives. See [primitives.md](primitives.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `annotations`       | nested object                       | Register custom annotations. See [annotations.md](annotations.md).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `models`            | `() => unknown \| Promise<unknown>` | Extra models for `asc db sync` only. See below.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

## `models` (packaged models for `db sync`)

`asc db sync` compiles the project's `.as` files; models shipped inside packages are invisible to it and would be proposed for dropping. Declare them top-level (works with both the declarative and the function form of `db`):

```js
export default defineConfig({
  plugins: [ts()],
  models: () => import('some-package/models'), // or [Model, ...], or any nesting
})
```

Returns an array, a module namespace object, or a nested combination. Every export that is an annotated type with `@db.table` / `@db.view` is added, deduped by identity. A throwing callback aborts the sync with exit `1`. No effect on codegen.

## Plugins

`config()` contributions merge key by key, at any depth. Same key set twice → the user's config file wins, then the plugin EARLIER in the list, then the defaults; arrays (`generated`, …) are joined. Plugin `name`s must be unique: a second plugin with the same name does not get its `config()` called.

With the DB layer (separate repo):

```js
import { dbPlugin } from '@atscript/db/plugin'
import ts from '@atscript/typescript'

export default defineConfig({
  plugins: [ts(), dbPlugin()],
})
```

## Inline primitives/annotations

Small extensions live in the config without a dedicated plugin.

- Custom primitives → `primitives.<base>.extensions`. See [primitives.md](primitives.md#extending-via-config).
- Custom annotations → `AnnotationSpec` under `annotations`. See [annotations.md](annotations.md#custom-annotations).

## Discovery

Walks up from: `asc` → CWD (`-c <path>` names the file instead); bundler plugin → its `root`; editor → the `.as` file's folder.

`include` / `exclude` / `entries` / `format` are for `asc`; a bundler compiles the `.as` files your code imports.

- VSCode reloads LSP on `atscript.config.*` changes.
- Unloadable config → `asc` and the bundler stop with an error; the VSCode server falls back to defaults (plugins contribute nothing).

## Defaults (no config found)

- Built-in primitives (`string`, `number`, `boolean`, …) with standard extensions.
- Built-in annotation specs (`@meta.*`, `@expect.*`, `@normalize.*`, `@emit.*`).
- `asc` and the bundler plugin use `ts()`; `asc` compiles the folder it runs in. The editor uses no plugin (nothing written on save).

## See also

- [asc-cli.md](asc-cli.md) — how `asc` consumes the config.
- [unplugin.md](unplugin.md) — auto-discovery in bundlers.
- [plugin-development.md](plugin-development.md) — plugin-contributed config.
