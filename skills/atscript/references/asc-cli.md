# `asc` CLI

Shipped by `@atscript/typescript`. Reads `atscript.config.*`, parses `.as` files, runs plugin `render` + `buildEnd`, writes outputs.

## Invocation

```bash
npx asc [options]
```

Global:

```bash
npm i -g @atscript/typescript
asc --help
```

In `package.json`:

```json
{
  "scripts": {
    "postinstall": "asc -f dts",
    "gen:types": "asc -f dts",
    "gen:runtime": "asc -f js",
    "check": "asc --noEmit"
  }
}
```

## Flags

| Flag                      | Shape                         | Effect                                                                                                                                                                                                                                                                                               |
| ------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-c`, `--config <path>`   | path                          | Use a specific config (relative to CWD, or absolute; missing file → exit `1`). Default: walk up from CWD; none found → defaults with `ts()`. The config's `rootDir` is relative to the config file.                                                                                                  |
| `-f`, `--format <format>` | `dts` / `js` / plugin-defined | Output format; wins over `format` of the config. Neither set → `DEFAULT_FORMAT` (each plugin emits its primary output; TS plugin emits `.d.ts`). A format no plugin renders → warning `Nothing written for format "xyz"`, exit `0`. Pass `-f js` for runtime `.js`, `-f dts,js` for both in one run. |
| `--noEmit`                | flag                          | Parse + diagnose, write nothing. Exit `1` on errors; warnings do not count. Use in CI.                                                                                                                                                                                                               |
| `--skipDiag`              | flag                          | No diagnostics pass first: writes every file it can, names the others (`not written: <file>: <error>`; an older output of theirs may remain) and exits `1` if there are any, else `0`.                                                                                                               |
| `--help`                  | flag                          | Usage. No short form: **`asc -h` runs a build**. Unknown options are ignored silently.                                                                                                                                                                                                               |

**Errors ⇒ nothing is emitted**. Any error-severity diagnostic blocks the whole write — previous outputs stay untouched — and `asc` prints `Nothing emitted — previous outputs were left untouched. Fix the errors above, or pass --skipDiag to emit anyway.` before exiting `1`. Warnings never block. Writes are atomic (temp file + rename), so a watcher never sees a half-written output.

## `db sync` subcommand

`asc db sync` ships in `@atscript/typescript` so one `asc` binary covers both codegen and schema sync. It drives the DB adapters from the **separate** `@atscript/db-*` packages (`@atscript/db` repo) and needs a `db` section in `atscript.config.*` plus an installed adapter to do anything. Flags: `--dry-run`, `--yes` (CI; without it a destructive plan prompts, and stdin closed without an answer → nothing applied, exit `1`), `--force`, `--safe` (skip drops), `-c <path>`.

CI-grade plan output (all plan-only — never apply):

| Flag                    | Effect                                                                                                                                                                                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--check`               | Exit `0` up-to-date, `1` changes needed, `2` destructive changes present. Gate builds / require approval on `2`. Errors or refusals in the plan → `1`. (`--dry-run` also never applies; it exits `0` when changes are needed, `1` only for plan errors / refusals — human preview vs CI gate.) |
| `-f, --format json`     | Structured plan (`status`, `schemaHash`, `destructive`/`hasChanges`/`hasErrors`/`refused`, every `SyncEntry` field per entry + `kind`/`pending`) on stdout; decorative logs muted.                                                                                                             |
| `-f, --format markdown` | Same plan rendered for PR comments.                                                                                                                                                                                                                                                            |
| `--out <file>`          | Write `--format` output to a file (console output stays intact). Composable: `--check --format json --out plan.json`. Without `--format` → exit `1`, nothing applied.                                                                                                                                                                          |

**Complete inventory or abort**. A model that fails to load looks like a deleted table, so the CLI never plans from a partial set:

- Diagnostics run before compiling; any error prints the messages then `Fix the errors above before syncing.` → exit `1`.
- Each compiled module is imported on its own; failures print as `✖ <file>: <message>` then `Could not load N compiled model module(s); aborting before planning — a partial inventory would propose dropping tables.` → exit `1`, before any adapter connects.
- Compiled models keep their source directory layout, so cross-directory `.as` imports resolve and same-basename files in different folders do not collide.
- A model may extend a type of an npm package: a package that ships only its `.as` files (its export for Node is the `.as` file) is compiled along; one that offers JavaScript to Node is loaded as it is. Tables declared in such a compiled package are not in the inventory (the command prints their names; one synced before is planned as a drop). Include one by re-exporting it from an own `.as` file: `import { X } from 'pkg/model'` + `export annotate X {}`. `config.models` runs in Node, so it needs a package that offers JavaScript.
- `config.models` (see [config.md](config.md)) adds package-shipped models to the inventory; `Loaded N packaged model(s) from config.models`. A throwing callback exits `1`.
- The inventory is every export carrying `@db.table`, `@db.view` or `@db.view.for` — a `@db.view.for`-only view is a managed view (same rule as `DbSpace.get()`). Nothing found → `No types with @db.table, @db.view or @db.view.for found. Nothing was synced.` → exit `1`, also with `--check` (usually a wrong `rootDir`/`include`).

**Refused runs** (a change that cannot be applied safely): nothing runs, nothing is stored; the plan shows `✖ refused: <name>` + reasons (`"refused": true` in JSON), exit `1` — with `--dry-run` / `--check` / `--format` too. Never `Schema synced successfully.`

**Failed runs** (applied, but the database rejected a statement; `status: "failed"`): failed entries as `✗ <name> — error`, the schema hash is not stored → exit `1`, the next run plans the rest again. An errored external view alone: hash stored, still exit `1`.

**Safe-mode pending work**. What `--safe` skipped (`— skipped (safe mode)`) stays pending, exit `0`; a run without `--safe` applies it. A removed TABLE / VIEW kept by `--safe` is dropped only by the next schema change or `--force`.

Full sync semantics → https://db.atscript.dev/sync/cli and the `atscript-db` skill.

## Outputs

Per `foo.as`:

- **`foo.as.d.ts`** — TS types. `declare class Foo` with static `type`, `metadata`, `validator()` (plus a `declare namespace Foo` for type-aliases). JSDoc headers are generated (entity name + `@see`); source comments are not preserved.
- **`foo.as.js`** — runtime metadata (`defineAnnotatedType()` chains). What `import { Foo } from './foo.as'` evaluates to.

In `rootDir` (also with `outDir`):

- **`atscript.d.ts`** — global ambient decls. `AtscriptMetadata` (return types for `metadata.get(...)`) + `AtscriptPrimitiveTags` (TS shape per primitive). Emitted from each plugin's `buildEnd` — one per config, not per `.as`.

**Never hand-edit** any of these. Overwritten on next run.

## Watch

`asc` has no built-in watcher. Options:

- Bundler — `unplugin-atscript` (Vite/Webpack/Rolldown/…) regenerates on demand with HMR. See [unplugin.md](unplugin.md).
- Editor — VSCode extension runs the parser in-process via LSP; writes `.as.d.ts` on save. See [vscode.md](vscode.md).
- File-watcher script — wrap `asc` in `chokidar-cli` / `nodemon` / `watchexec`.

## Exit codes

- `0` — success or warnings only; also when no plugin renders the format.
- `1` — errors (nothing written), a missing `-c` file, a config that fails to load, or `--skipDiag` with files it could not write (the rest is written).
- `db sync`: `1` also covers error diagnostics, unloadable model modules, a throwing `config.models`, no `db` config, no answer on stdin, a refused run or plan, and an applied run that left entries with errors (`status: "failed"`; the schema hash is not stored); `--check` adds `2` for destructive changes.

## Troubleshooting

- **No output.** Config has zero plugins. Add `ts()` at least.
- **`No atscript config file found`** (then builds the CWD with defaults; valid plugin annotations become `Unknown annotation`). Pass `-c <path>` or run from the project root or below.
- **`atscript.d.ts` missing annotation keys.** Rerun `asc -f dts` — rewritten from currently-registered specs.
- **Diagnostics on a line you didn't edit.** Usually a transitively-imported broken `.as`. Read full output; `TMessages` includes file paths.

## Programmatic

```ts
import { build } from '@atscript/core'
import ts from '@atscript/typescript'

// build() accepts Partial<TAtscriptConfigInput> — same shape as defineConfig().
const result = await build({
  rootDir: '/abs/path/to/project',
  include: ['**/*.as'],
  plugins: [ts()],
})
```

`asc` checks its build's loads (every generated module loaded, each import cycle from each module; a load error fails the build — a codegen bug to report). `result.generate()` / `result.write()` do not; opt in with `withLoadCheck` from `@atscript/typescript`: `await withLoadCheck(() => result.write({ format: 'js' }))`.

See [config.md](config.md) for the config shape and [plugin-development.md](plugin-development.md) for plugin hooks.
