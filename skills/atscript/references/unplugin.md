# Build integration — `unplugin-atscript`

Hooks `.as` compilation into the build so no separate CLI step is needed; live regeneration during dev.

## Bundler entries

One package, per-bundler entry:

- `unplugin-atscript/vite`
- `unplugin-atscript/rollup`
- `unplugin-atscript/rolldown`
- `unplugin-atscript/webpack`
- `unplugin-atscript/esbuild`
- `unplugin-atscript/rspack`
- `unplugin-atscript/farm`

Same options shape across all.

## Install

```bash
npm install @atscript/typescript          # runtime of the generated code
npm install -D unplugin-atscript @atscript/core
```

## Usage

**Vite:**

```ts
import atscript from 'unplugin-atscript/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [atscript({ strict: true })],
})
```

**Webpack:**

```js
const atscript = require('unplugin-atscript/webpack')

module.exports = {
  plugins: [atscript({ strict: true })],
}
```

**Next.js:** push the webpack entry's plugin in `next.config.mjs` → `webpack(config) { config.plugins.push(atscript()); return config }`, and run `next dev --webpack` / `next build --webpack`. Not in Turbopack: there set `outDir` in `atscript.config` to a folder without the `.as` sources (e.g. `rootDir: 'models', outDir: '../generated'`), run `asc -f dts,js` first, and import `../generated/user.as`. With the outputs next to the sources Turbopack resolves `./b.as` to the source → `Unknown module type`.

**Rollup / Rolldown / esbuild / Rspack / Farm:** identical — import the matching entry, add to `plugins`.

## Options

| Option              | Type               | Default                           | Effect                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | ------------------ | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `strict`            | `boolean`          | `true`                            | Fail build on parse/diagnostic errors. `false` = log only; a failing file exports `undefined`.                                                                                                                                                                                                                                                                                                                                                                                               |
| `root`              | `string`           | bundler root or cwd               | Directory `atscript.config.*` is discovered from. Absolute, or relative to the cwd.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `compileValidators` | `boolean \| 'ssr'` | unset = `atscript.config` decides | Overrides `ts({ compileValidators })` for modules this plugin renders. `true` = compile every type; `false` = compile nothing, `@emit.compiledValidator` included. `'ssr'` = `true` for Vite's server/SSR build or environment, `false` for the client (one Vite config for SSR apps, e.g. Moost + Vite). Non-Vite bundlers never report a server build → `'ssr'` = interpreted there; use `true` for their server builds. Rules: [validation.md](validation.md#compiled-validators-opt-in). |
| `loadCheck`         | `boolean`          | auto                              | Build's load check (generated modules loaded, each import cycle from each module; any load error fails: a codegen bug to report). `true` = every build, `false` = never. Unset: one-shot Vite / Rollup / Rolldown builds check; watch builds (`vite build --watch`, `rollup -w`, `rolldown --watch`), dev server, HMR never; esbuild / webpack / Rspack / Farm only with `true`.                                                                                                             |

That is the entire surface. Atscript config (primitives, annotations, plugins) lives in `atscript.config.*`, auto-discovered by walking up from the root. The unplugin is a thin bridge between the bundler and the atscript pipeline; the config's `include`/`exclude` don't apply: every `.as` your code imports is compiled.

**Root:** Vite sets it itself (`configResolved` → `config.root`); an explicit `root` option always wins. Other bundlers fall back to `process.cwd()` — pass `root` when the working directory is not the project root (monorepo `pnpm -C`, editor-launched builds, a root that sits next to rather than above the config). `root` only decides where the config is discovered from: the config's `rootDir` is relative to the config file (missing = its dir), never to `root`. No config file → `root` is the project root.

## Vite: automatic `optimizeDeps` prebundling

The Vite entry adds `@atscript/typescript/utils` to `optimizeDeps.include` (client only; skipped when already listed or not resolvable from the root).

Without it, the first `.as`-backed route in dev logs `optimized dependencies changed. reloading` — a full reload in the middle of a client-side navigation (Vite's scanner never sees the import inside generated modules). No manual entry is needed.

## Behavior

Per matching `.as`:

1. `resolveId` — resolves `.as` imports (incl. relative without extension).
2. `load` / `transform` — parses, runs configured plugins, returns generated JS (= `asc -f js` output).
3. Tags the module `moduleSideEffects: false` where appropriate for tree-shaking.
4. **Declaration bundling**: when the importer is a declaration module (`.d.ts`/`.d.mts`/`.d.cts` — the dts graph of `rolldown-plugin-dts`/`tsdown`), serves the type declaration (= `asc -f dts` output, rendered fresh) instead of JS, so `.as` symbols re-exported through TS entries stay typed in bundled declarations.

`.as.d.ts` files and the project-level `atscript.d.ts` are **not written to disk** by the unplugin. Run `asc -f dts` (manually or in a pre-dev / pre-build script) to keep IDE/typecheck types in sync. VSCode extension regenerates `.d.ts` on save.

## Library builds that re-export `.as` symbols

| #   | Rule                                                                                                                                                                                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A TS entry doing `export { Model } from './model.as'` + declaration bundling (tsdown / rolldown-plugin-dts) requires `atscript()` in the **declaration build's** plugin list — same plugin, no extra option. `rollup-plugin-dts` reads declarations from disk only: run `asc -f dts` first and leave `atscript()` out of that build. |
| 2   | Symptom of a missing plugin: emitted `.d.mts` imports the symbol from a JS chunk (`import { t as Model } from './chunk-XYZ.mjs'`) — value works, type position collapses to no properties.                                                                                                                                           |
| 3   | Bare `.as` specifiers from other packages (`my-lib/model.as`) are left to package `exports` resolution — the dependency must ship a `types` condition on its `.as` subpath.                                                                                                                                                          |

## HMR

- **Vite / Webpack / Rspack** — native HMR. Editing a `.as` reloads dependents; the pipeline re-runs for just that file.
- **Rollup / Rolldown** — no HMR in pure Rollup; watch mode (`-w`) picks up changes.
- **Farm** — HMR works.

HMR respects `@atscript/core`'s `AtscriptRepo` dependency graph — editing a type propagates to all referrers. An `atscript.config.*` change needs a dev-server restart.

**Vite: dependants are re-generated.** Editing an `.as` file renders again the `.as` modules importing it (directly or not) whose generated code can depend on it (inlined, extended, annotated-through definitions); those that changed are invalidated in all environments (client, SSR), with or without HMR (`server.hmr: false`, `ssrLoadModule`), and join the hot update. Modules that only reference the edited types keep their transform. **A change to a module with mutating `annotate` blocks (before or after the edit), or one whose re-evaluation would re-run blocks on types it does not re-evaluate, sends a FULL PAGE RELOAD** (blocks write into their targets with no undo). Modules with mutating `annotate` blocks or in an import cycle are never marked side-effect free, so a production bundle keeps them even when their exports are unused. `.as` import cycles need native ESM (no CommonJS rewrite of cyclic generated modules).

**Watch invalidation** — a changed file and everything importing it (transitively, also when the import leaves no JS import behind) is re-checked against the new definition.

**esbuild caveat** — unplugin has no `watchChange` for esbuild, so under esbuild watch a changed `.as` import still needs a restart.

## Strict vs non-strict

- `strict: true` (default) — parse/diagnostic **errors** fail the build; warnings still log.
- `strict: false` — errors log red but build proceeds. Every name a failing `.as` exports is `undefined`; another `.as` type using such a type fails when it is loaded. Use for refactors only.

## Combining with the CLI

```json
{
  "scripts": {
    "postinstall": "asc -f dts",
    "dev": "vite",
    "build": "asc -f dts && vite build",
    "check": "asc --noEmit",
    "gen:types": "asc -f dts"
  }
}
```

- `dev` — unplugin handles runtime JS on demand; VSCode extension handles `.d.ts`.
- `build` — `asc -f dts` first (materializes types + `atscript.d.ts`), then bundler.

## Bundling for production

`@atscript/typescript` ships two entries:

- main: build-time only (`tsPlugin()` factory = default export, `withLoadCheck()`; contains the compiler).
- `/utils`: runtime helpers (`Validator`, `ValidatorError`, `isAnnotatedType`, `forAnnotatedType`, `defineAnnotatedType`, …).

A browser bundle inlines everything, no externals. When bundling a server or library (Rolldown, Rollup, esbuild, Rspack, …) and externalizing `@atscript/typescript` to keep build-time code out of the bundle, you **must also** externalize `@atscript/typescript/utils`. Otherwise the runtime helpers get inlined while downstream consumers (`@atscript/moost-validator`, plugins, your own code) import them from `node_modules` — two copies of `ValidatorError`, `instanceof` returns `false`, error interceptors silently fail, validation errors escape as 500s.

Recommended: regex-externalize the whole namespace so every subpath comes along.

```ts
// rolldown.config.ts (same shape for rollup, esbuild, rspack)
export default defineConfig({
  external: [/^@atscript\//],
})
```

The same applies if you subpath-import from any other `@atscript/*` package (`@atscript/core`, `@atscript/db`, etc.).

## Troubleshooting

- **Valid `@db.*` / `@ui.*` reported as "Unknown annotation"** — the config was not found (no message says so). Ensure it lives at/above the root, and pass `root` on non-Vite bundlers when the working directory is not the project root.
- **Dev server full-reloads on the first `.as`-backed route** (`optimized dependencies changed. reloading`) — the automatic include is skipped when `@atscript/typescript/utils` does not resolve from the root (see [above](#vite-automatic-optimizedeps-prebundling)): install `@atscript/typescript` in the app package so it resolves from there.
- **Type errors on `.as` imports** — runtime is fine, `.d.ts` is stale. Run `asc -f dts`.
- **`.as` changes not picked up** — HMR depends on the bundler's watcher. Verify the bundler sees the file at all.
- **Re-exported `.as` symbol untyped in a consumer / dist `.d.mts` imports it from a `.mjs` chunk** — see [Library builds that re-export `.as` symbols](#library-builds-that-re-export-as-symbols).

## See also

- [config.md](config.md) — resolved config shape.
- [asc-cli.md](asc-cli.md) — manual generation.
- [vscode.md](vscode.md) — editor-side generation.
