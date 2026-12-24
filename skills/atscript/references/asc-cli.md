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

| Flag           | Shape                         | Effect                                                                                                                                  |
| -------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `-c <path>`    | path                          | Use a specific config (relative to CWD, or absolute). Default: walk up from CWD. The config's `rootDir` is relative to the config file. |
| `-f <format>`  | `dts` / `js` / plugin-defined | Output format. Omit → `DEFAULT_FORMAT` (each plugin emits its primary output; TS plugin emits `.d.ts`). Pass `-f js` for runtime `.js`, `-f dts,js` for both in one run. |
| `--noEmit`     | flag                          | Parse + diagnose, write nothing. Exit code mirrors diagnostic severity. Use in CI.                                                      |
| `--skipDiag`   | flag                          | Skip diagnostics, always emit.                                                                                                          |
| `--help`, `-h` | flag                          | Usage.                                                                                                                                  |

**Errors ⇒ nothing is emitted**. Any error-severity diagnostic blocks the whole write — previous outputs stay untouched — and `asc` prints `Nothing emitted — previous outputs were left untouched. Fix the errors above, or pass --skipDiag to emit anyway.` before exiting `1`. `--skipDiag` forces the emit; warnings never block. Writes are atomic (temp file + rename), so a watcher never sees a half-written output.

## `db sync` subcommand

`asc db sync` ships in `@atscript/typescript` so one `asc` binary covers both codegen and schema sync. It drives the DB adapters from the **separate** `@atscript/db-*` packages (`@atscript/db` repo) and needs a `db` section in `atscript.config.*` plus an installed adapter to do anything. Flags: `--dry-run`, `--yes` (CI; without it a destructive plan prompts, and stdin closed without an answer → nothing applied, exit `1`), `--force`, `--safe` (skip drops), `-c <path>`.

CI-grade plan output (all plan-only — never apply):

| Flag                    | Effect                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--check`               | Exit `0` up-to-date, `1` changes needed, `2` destructive changes present. Gate builds / require approval on `2`. (`--dry-run` also never applies but always exits `0` — human preview vs CI gate.) |
| `-f, --format json`     | Structured plan (`status`, `schemaHash`, `destructive`/`hasChanges`/`hasErrors`/`refused`, every `SyncEntry` field per entry + `kind`/`pending`) on stdout; decorative logs muted.                 |
| `-f, --format markdown` | Same plan rendered for PR comments.                                                                                                                                                                |
| `--out <file>`          | Write `--format` output to a file (console output stays intact). Composable: `--check --format json --out plan.json`.                                                                              |

**Complete inventory or abort**. A model that fails to load looks like a deleted table, so the CLI never plans from a partial set:

- Diagnostics run before compiling; any error prints the messages then `Fix the errors above before syncing.` → exit `1`.
- Each compiled module is imported on its own; failures print as `✖ <file>: <message>` then `Could not load N compiled model module(s); aborting before planning — a partial inventory would propose dropping tables.` → exit `1`, before any adapter connects.
- Compiled models keep their source directory layout, so cross-directory `.as` imports resolve and same-basename files in different folders do not collide.
- A model may extend a type of an npm package: a package that ships only its `.as` files (its export for Node is the `.as` file) is compiled along; one that offers JavaScript to Node is loaded as it is. Tables declared in such a compiled package are not in the inventory (the command prints their names; one synced before is planned as a drop). Include one by re-exporting it from an own `.as` file: `import { X } from 'pkg/model'` + `export annotate X {}`. `config.models` runs in Node, so it needs a package that offers JavaScript.
- `config.models` (see [config.md](config.md)) adds package-shipped models to the inventory; `Loaded N packaged model(s) from config.models`. A throwing callback exits `1`.
- The inventory is every export carrying `@db.table`, `@db.view` or `@db.view.for` — a `@db.view.for`-only view is a managed view (same rule as `DbSpace.get()`). Nothing found → `No types with @db.table, @db.view or @db.view.for found. Nothing to sync.`

**Refused runs**. `SchemaSync.run()` may return `status: "refused"`: pre-flight found a change that cannot be applied safely, so nothing ran (no DDL, tracking/hash untouched). The CLI prints `Schema sync refused — nothing was applied.` followed by the refused entries (`✖ refused: <name>` + reasons — the same lines `--dry-run`/`--check`/`--format` show; `"refused": true` in `--format json`), never `Schema synced successfully.`, then `Schema sync refused — nothing was applied. Fix the issues above and re-run.` → exit `1`. A plan that contains a refusal exits `1` with `Schema sync would be refused — nothing would be applied. Fix the issues above.`

**Failed runs**. A run that was applied but left entries with errors (a statement the database rejected; `status: "failed"`) prints every entry, the failed ones as `✗ <name> — error` + errors, under `Schema sync failed for N entries — the schema hash was not stored.` (never `Schema synced successfully.` or a hash), then `Schema sync failed for N entries — see above; the schema hash was not stored.` → exit `1`. The next run plans the remaining changes again. Exception: an errored external view alone is advisory — hash stored, both messages end at `N entries.` / `see above.`, still exit `1`.

**Safe-mode pending work**. `--safe` skips some changes (`— skipped (safe mode)`); they stay pending, so the run prints `Schema synced — work skipped in safe mode is still pending; a run without --safe applies it.` instead of the success line and hash → exit `0`. Apply them without `--safe`; until then a `--safe` run applies nothing and answers `Nothing to do — work skipped in safe mode is still pending; …`. A removed TABLE/VIEW kept by `--safe` is dropped by the next schema change or `--force`, not by a plain run without `--safe` (`Nothing to do — the tables and views to drop were kept by --safe; …`).

Full sync semantics → https://db.atscript.dev/sync/. Don't document DB-schema behavior here — it lives in the `atscript-db` skill/docs.

## Outputs

Per `foo.as`:

- **`foo.as.d.ts`** — TS types. `declare class Foo` with static `type`, `metadata`, `validator()` (plus a `declare namespace Foo` for type-aliases). JSDoc headers are generated (entity name + `@see`); source comments are not preserved.
- **`foo.as.js`** — runtime metadata (`defineAnnotatedType()` chains). What `import { Foo } from './foo.as'` evaluates to.

Project root (or config-specified location):

- **`atscript.d.ts`** — global ambient decls. `AtscriptMetadata` (return types for `metadata.get(...)`) + `AtscriptPrimitiveTags` (TS shape per primitive). Emitted from each plugin's `buildEnd` — one per config, not per `.as`.

**Never hand-edit** any of these. Overwritten on next run.

## Watch

`asc` has no built-in watcher. Options:

- Bundler — `unplugin-atscript` (Vite/Webpack/Rolldown/…) regenerates on demand with HMR. See [unplugin.md](unplugin.md).
- Editor — VSCode extension runs the parser in-process via LSP; optionally regenerates on save. See [vscode.md](vscode.md).
- File-watcher script — wrap `asc` in `chokidar-cli` / `nodemon` / `watchexec`.

## Exit codes

- `0` — success or warnings only.
- `1` — errors (unless `--skipDiag`, where errors are reported but exit code is unchanged). Nothing is written on `1`.
- `db sync`: `1` also covers error diagnostics, unloadable model modules, a throwing `config.models`, a refused run or plan, and an applied run that left entries with errors (`status: "failed"`; the schema hash is not stored); `--check` adds `2` for destructive changes.

## Troubleshooting

- **No output.** Config has zero plugins. Add `ts()` at least.
- **`Cannot find atscript.config.*`.** Pass `-c <path>` or run from a subdirectory of the project root.
- **`atscript.d.ts` missing annotation keys.** Rerun `asc -f dts` — rewritten from currently-registered specs.
- **Diagnostics on a line you didn't edit.** Usually a transitively-imported broken `.as`. Read full output; `TMessages` includes file paths.

## Programmatic

```ts
import { build } from '@atscript/core'

// build() accepts Partial<TAtscriptConfigInput> — same shape as defineConfig().
const result = await build({
  rootDir: '/abs/path/to/project',
  include: ['**/*.as'],
  plugins: [ts()],
})
```

`asc` checks its build's loads (every generated module loaded, each import cycle from each module; a load error fails the build — a codegen bug to report). `result.generate()` / `result.write()` do not; opt in with `withLoadCheck` from `@atscript/typescript`: `await withLoadCheck(() => result.write({ format: 'js' }))`.

See [config.md](config.md) for the config shape and [plugin-development.md](plugin-development.md) for plugin hooks.
