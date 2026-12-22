# VSCode extension

`@atscript/vscode` — syntax highlighting, diagnostics, go-to-def, hover, completions, on-save regen for `.as`.

## Install

Marketplace: search **"Atscript"** (publisher: `moost`, ID `moost.atscript-as`), or:

```
ext install moost.atscript-as
```

No configuration needed — walks up from the open `.as` to find `atscript.config.*`.

## Features

- **Syntax highlighting** — TextMate grammar for annotations, primitives, keywords, regex literals in pattern properties.
- **Diagnostics** — parse errors + plugin messages surface as VSCode problems with file/line/column. Always equal to a fresh `asc` build of the same files: an edit re-checks every file importing it (directly or not); a closed `.as` changed/created/deleted on disk re-checks itself (cleared when deleted) and its importers, incl. those whose import of it failed. Import errors (`"./b" not found`) are reported once per check.
- **Completions**:
  - `@` → every registered annotation namespace (`@meta.*`, `@expect.*`, `@emit.*`, plugin-contributed), with docstrings.
  - `.` in type position → primitive extensions (e.g. `string.` → `email`, `uuid`, `required`, …).
  - Inside `import { … } from ''` → file paths + exported identifiers (auto-import on type references).
  - Annotate-block property completions + context-aware keywords.
  - Annotation arguments: `values` enums, `true`/`false`, type names for `ref` args, fields inside `query` / `expr` / `order` backticks (plus `coalesce(`, `+ - * /`, `asc` / `desc` by position) and field-path strings — scoped by the spec's `fieldScope` / `refFilter` hooks ([annotations.md](annotations.md#custom-annotations)).
- **Hover** — annotation → `AnnotationSpec.description`; type reference → its documentation + the named type's type-level annotations as the build reads them (its own, its `annotate` blocks' over them, any file).
- **Go-to-definition** — cross-file, through `export annotate` re-exports to the declaration.
- **Find-references** — all usages of a type or property.
- **Rename** — types and properties, across all `.as`: a property by what each place resolves to (type paths, `annotate` entries, `ref` / query / field-path arguments; through `extends`, aliases, `as` copies), same-named props of other types untouched.
- **Signature help** — inside annotation args, shows expected parameter types. Triggers: `,` and space.
- **Generate on save** — runs `BuildRepo.write({ format: DEFAULT_FORMAT })` whenever a `.as` is saved. The TS plugin treats `DEFAULT_FORMAT` like `'dts'`, so only `.as.d.ts` is written (plus `atscript.d.ts` via `buildEnd`). Runtime `.as.js` is **not** emitted on save — bundlers via `unplugin-atscript` produce that.

## Commands & settings

One command: `Atscript: Restart Language Server` (`atscript.restartServer`), via command palette.

No user-facing settings. Behavior is driven by `atscript.config.*`.

Extension ships `configurationDefaults` that enable file-nesting for `.as` / `.as.d.ts` pairs and tune semantic-highlight colors for doc tokens. These are defaults the user can override in workspace settings — not settings the extension reads.

## Config discovery

Server walks up from each open `.as` toward workspace root for `atscript.config.{js,mjs,cjs,ts,mts,cts}` (JS variants first per dir). Watched, any format, no restart:

- Edited → reloaded fresh. TS configs bundle their relative imports (re-read with it; saving only an imported file does not reload). A module a JS config (`.js`/`.mjs`/`.cjs`) imports by relative path is loaded once → restart the server after editing it.
- Created nearer a `.as` → takes over for files under its folder. Deleted → next config up (or defaults).
- Affected files + files importing them are re-checked.
- Malformed config → error logged once; server does not crash; default config used until the file changes.
- Packages the config imports load once per server → after rebuilding a plugin package, restart the server.

## LSP architecture

Two processes:

- **Client** — thin extension, forwards events.
- **Server** — long-running Node, wraps `AtscriptRepo` with debounced queues (~100 ms) + incremental diagnostics.

Server extends `AtscriptRepo` from `@atscript/core` with LSP bookkeeping (file URI → `AtscriptDoc`, LSP position → token lookup via `TokensIndex`). Plugin hooks run inside the server, so plugin-contributed annotations appear in completions/hovers automatically.

## Dependency bootstrap

Extension needs `@atscript/core` at runtime. Resolution order:

1. Workspace-local `node_modules/@atscript/core` (any open workspace folder).
2. Extension's own `node_modules/@atscript/core`.

If neither resolves, the extension shows a warning ("`@atscript/core` not found … Retrying in 60s") and re-checks every 60 seconds. No global lookup, no bundled fallback, no auto-install prompt. Install `@atscript/core` in the workspace to enable the LSP.

A project core older than the extension needs → warning naming both versions, server not started, same 60 s re-check. Update `@atscript/core` (all `@atscript/*` together).

## Troubleshooting

- **Highlighting works but no diagnostics / completions** — `@atscript/core` missing or too old (see the warning), or the server failed to start. Open _Output → Atscript Language Server_.
- **Completions missing for a new plugin annotation** — save the config; if the plugin is a package you just rebuilt, run _Atscript: Restart Language Server_.
- **`atscript.d.ts` not regenerating** — run `npx asc -f dts`, or save any `.as` to trigger the built-in on-save build.
- **Wrong config picked up in a monorepo** — server walks up from the open `.as`. Place `atscript.config.*` at the package root (picked up without a restart).

## See also

- [config.md](config.md) — config shape.
- [asc-cli.md](asc-cli.md) — CLI equivalent of generate-on-save.
- [plugin-development.md](plugin-development.md) — how plugin annotations show in hovers/completions.
