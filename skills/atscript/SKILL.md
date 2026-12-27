---
name: atscript
description: >-
  Use when working with `@atscript/*` packages or `.as` files. `.as` = single
  source of truth for types, metadata, and validation. Covers `.as`
  syntax, `@meta.*` / `@expect.*` / custom annotations, primitives, the `asc`
  CLI + `atscript.config.*`, generated `.as.d.ts` / `.as.js` / `atscript.d.ts`,
  runtime helpers (`Validator`, `localizeErrors`, `coerceForType`, `normalizeForType`,
  `toStandardSchema`, JSON Schema
  (LLM: `OPENAI_STRICT`/`ANTHROPIC_STRICT`), serialize,
  i18n (`translateServed`, `translateUserText`, `$i18n`, `userText`),
  metadata layers / `metadata.set`), intersection / `extends` merges and
  their compile errors, `annotate` path rules and block order,
  compiled validators (`compileValidators`, `invalidateCompiledValidators`),
  `unplugin-atscript`, `@atscript/moost-validator` (validation + coercion
  pipes), VSCode LSP, and plugin authoring. Out of scope:
  `@db.*` annotations, schema sync, DB adapters → use the atscript-db skill;
  `@ui.*` annotations, vue-form, vue-table → use the atscript-ui skill.
---

# atscript

`.as` = single source of truth for types + metadata + validation. `@atscript/typescript` compiles `.as` → `.d.ts` (types) + `.js` (runtime metadata). Consumers use those for validation, JSON Schema, serialization, ORM mapping.

Language-agnostic. Core ships `@meta.*`, `@expect.*`, `@normalize.*`, `@emit.*`; `@db.*`, `@ui.*`, and custom namespaces come from plugins.

## The idea: what goes where

Everything that is true about a piece of data stands once, in its `.as` model; every layer (table, API, checks, form, list, access rights, AI tool) reads it. Before writing a type, check, label, list of choices, format or schema for a field by hand, ask: does Atscript say this already? If not, why not? Could it?

| To say | Goes into |
| --- | --- |
| true about one field, in any app | a built-in annotation or primitive |
| true about one field, only in this kind of app (tax number, octane rating) | the app's own primitive or annotation in `atscript.config.*` ([annotations.md](references/annotations.md#custom-annotations), [primitives.md](references/primitives.md)); worth it when something reads it |
| a rule over several fields or rows | code, **on purpose**: `checkWrite` of the DB controller, custom code of the form |
| a process, approvals | a workflow or a service |
| the look | the app's components or the stock ones; the logic of forms and tables comes from the model (`atscript-ui`) |
| a new way into the app | a Moost adapter |

Signs of leaving the model: a label in two files, a TS list that repeats a union, a second type or schema for the same data, `/ 100` on an amount, a form with its own error list, a hand-written form or list "because the design is our own". Something missing: say so to the user, describe what the model should say, and take the smallest workaround in one place.

## Quick start

```bash
npm install @atscript/typescript @atscript/core
```

`atscript.config.{ts,mts,cts,js,mjs,cjs}` at project root:

```ts
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: './src',
  plugins: [ts()],
})
```

Build:

```bash
npx asc            # emits .d.ts (default) + project-wide atscript.d.ts
npx asc -f js      # emits runtime .js metadata
npx asc -f dts,js  # both in one run
```

Full walkthrough with a first `.as` file, consume snippet, and troubleshooting → [getting-started.md](references/getting-started.md).

## Key imports

```ts
// Config
import { defineConfig, AnnotationSpec } from '@atscript/core'
import type { TAtscriptPlugin, TAtscriptConfig } from '@atscript/core'
// Moost HTTP integration
import { coercionPipe, validatorPipe, validationErrorTransform } from '@atscript/moost-validator'
// Plugin factory (build-time only)
import ts from '@atscript/typescript'
// Test fixtures (compile .as at test-time, inject tsPlugin automatically)
import { prepareFixtures } from '@atscript/typescript/test-utils'
// Runtime helpers (used by generated .as.js — also available to consumers)
import {
  defineAnnotatedType, // fluent builder (in generated code)
  forAnnotatedType, // kind-dispatched walker
  Validator,
  ValidatorError,
  buildJsonSchema,
  fromJsonSchema,
  mergeJsonSchemas,
  detectDiscriminator,
  OPENAI_STRICT,
  ANTHROPIC_STRICT, // buildJsonSchema(T, { strict }) → strict LLM tool schema
  dropOptionalNulls, // strip OpenAI-strict null-for-omitted before validating model output
  coerceForType,
  normalizeForType, // input prep before validate(): coerce → normalize → validate
  toStandardSchema, // Standard Schema v1 of a type, for NestJS / tRPC / TanStack Form
  serializeAnnotatedType,
  deserializeAnnotatedType,
  SERIALIZE_VERSION,
  isAnnotatedType,
  isAnnotatedTypeOfPrimitive,
  isSameProp,
  propBase, // same field through annotate-block overrides (never compare props with ===)
  invalidateCompiledValidators, // after raw writes to a type tree (either validator engine)
  annotate, // low-level runtime write to a metadata map (append: annotate(map, key, v, true))
  userTextOf,
  userTextKeys, // metadata keys holding user-facing text (`userText` spec args), for translators
  registerUserText, // a plugin writing user-text metadata at runtime registers its keys
  translateServed, // translate a serialized type per locale → { value, texts } (i18n)
  translateUserText, // translate one live metadata key's value, same rules (client i18n)
} from '@atscript/typescript/utils'
import type {
  TAtscriptAnnotatedType,
  TValidatorPlugin,
  TStrictProfile,
} from '@atscript/typescript/utils'
// Bundler integration (pick one)
import atscript from 'unplugin-atscript/vite' // or /rollup /rolldown /webpack /esbuild /rspack /farm
```

## Invariants

1. `@meta.id` takes no arguments. Multiple `@meta.id` on different props = composite PK. Never `@meta.id(...)`.
2. Generated files (`*.as.d.ts`, `*.as.js`, `atscript.d.ts`) are never hand-edited. Fix the `.as` source or plugin. Regenerate with `npx asc -f dts`.
3. Core ships `@meta.*`, `@expect.*`, `@normalize.*`, `@emit.*` (plus the `annotate`-block directive `@annotate.reset`) only. All other namespaces come from plugins.
4. `asc` without `-f` runs every plugin's default output (TS plugin emits `.d.ts`). Pass `-f js` for runtime `.js` (or let `unplugin-atscript` produce it at bundle time).
5. `@atscript/typescript/utils` is the runtime entry; `@atscript/typescript` default export is `tsPlugin()` (build-time factory).
6. **Never `import type` a compiled `.as` artifact.** `.as` exports are classes — value AND type in one name — consumed at runtime (`.validator()`, `.metadata`, decorators, DI by param type via `design:paramtypes`). A type-only import elides the value: decorator metadata emits `Object` and validation/DI/form binding break silently. Keep lint rules that force type-only imports (`typescript/consistent-type-imports` and equivalents) **off** in projects importing `.as` files — the create-moost preset and ecosystem repos already disable it.

## Dependency chain

```
@atscript/core          parser, AST, plugin system, diagnostics
  └─ @atscript/typescript    codegen + runtime + asc CLI
       ├─ @atscript/moost-validator   Moost pipe + error transform
       └─ unplugin-atscript           Vite/Rollup/Rolldown/Webpack/esbuild/Rspack/Farm
  └─ @atscript/vscode     LSP, syntax, completions, go-to-def
```

DB layer (`@atscript/db`, `db-sqlite`, `db-mongo`, `db-mysql`, `moost-db`, `@db.*`, schema sync, relations, views): separate repo at https://db.atscript.dev.
UI layer (`@atscript/ui`, `vue-form`, `vue-table`, Moost workflow, `@ui.*`): separate repo.

Companion skills:

```bash
npx skills add moostjs/atscript      # this skill (core/typescript/unplugin/vscode/moost-validator)
npx skills add moostjs/atscript-db   # DB layer
npx skills add moostjs/atscript-ui   # UI layer
```

## References — load only what's needed

| Domain            | File                                                      | When                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First contact     | [getting-started.md](references/getting-started.md)       | Install, first `.as`, first codegen run, consume snippet, troubleshooting                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `.as` syntax      | [as-syntax.md](references/as-syntax.md)                   | interface/type, unions, type paths (`T.a.b` through unions, "Circular chain reference", "can't cross the type path it splits"), intersections / `extends` merges (which prop wins, named merges, distribution), merge compile errors ("operand of its own merge", "union members are not supported in recursive merges", "merge too complex", "mutually recursive merges"), tuples, arrays, imports, pattern properties, `annotate` blocks (exact paths, self-collapse, same-key order, load timing, unreachable-block warning, `export annotate T {}` re-export, full reload in dev, ESM-only import cycles) |
| Annotations       | [annotations.md](references/annotations.md)               | `@meta.*`, `@expect.*`, merge, custom `AnnotationSpec`, `query` / `expr` / `order` args (backtick expressions, arithmetic, orderings, operators inside parentheses, "Expected operator after field reference"), editor hooks on args (`fieldScope`, `refFilter` — completion/hover/F12 inside args)                                                                                                                                                                                                                                                                                                           |
| Primitives        | [primitives.md](references/primitives.md)                 | Built-ins, semantic extensions, decimal, long (int64 text), unknown, phantom, extending via config                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Config            | [config.md](references/config.md)                         | `atscript.config.*`, `defineConfig`, entries/globs, plugin wiring, output, `models` (packaged models for `db sync`, `models: () => import(...)`)                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `asc` CLI         | [asc-cli.md](references/asc-cli.md)                       | `asc`, `-f`, `-c`, `--noEmit`, `--skipDiag`, exit codes, scripts, "Nothing emitted" / errors block the emit, atomic writes, `db sync` flags (`--check`, `--format`), complete-inventory rule ("Could not load N compiled model module(s)", `ERR_MODULE_NOT_FOUND`, nested `.as` imports) + pointer                                                                                                                                                                                                                                                                                                            |
| Codegen           | [codegen.md](references/codegen.md)                       | `.as` → `.d.ts`/`.js`, `atscript.d.ts` global `AtscriptMetadata`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Runtime           | [runtime.md](references/runtime.md)                       | `defineAnnotatedType` (`.ref()`), `TAtscriptAnnotatedType`, `forAnnotatedType`, serialize, refDepth, metadata layers and runtime writes (`metadata.set` / `delete` / append arrays, what a write reaches)                                                                                                                                                                                                                                                                                                                                                                                                     |
| Validation        | [validation.md](references/validation.md)                 | `Validator`, `CheckOnlyValidator`, `ValidatorError`, error codes / translating errors (`localizeErrors`), `coerceForType`, `normalizeForType`, `toStandardSchema` (NestJS, tRPC, TanStack), JSON Schema helpers (options `closed` / `annotations` / `enums`; `strict` LLM tool schemas `OPENAI_STRICT` / `ANTHROPIC_STRICT` + `dropOptionalNulls`), plugins, compiled validators (`compileValidators`, which options/types stay interpreted, `invalidateCompiledValidators` after raw type mutations)                                                                                                                                                                            |
| Build integration | [unplugin.md](references/unplugin.md)                     | Vite/Rollup/Rolldown/Webpack/esbuild/Rspack/Farm, HMR, strict, `root`, `compileValidators` override (`ssr` = compile the Vite server build only) (config discovered from the wrong cwd, `pnpm -C`, unknown `@db.*`/`@ui.*` annotations), `optimizeDeps` prebundling of `@atscript/typescript/utils` ("optimized dependencies changed. reloading"), watch invalidation of imported `.as` files (`watchChange`), dts bundling of `.as` re-exports (tsdown/rolldown-plugin-dts)                                                                                                                                  |
| Moost integration | [moost-validator.md](references/moost-validator.md)       | Moost pipes (validation + param/query coercion), error transform (`errors` body)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| i18n              | [i18n.md](references/i18n.md)                             | Translating `.as` texts per locale: message ids, `translateServed`, `translateUserText` (compiled client types), `$i18n` on served types, `messagesTranslator` on the client, `userText: 'expression'` literals                                                                                                                                                                                                                                                                                                                                                                                               |
| VSCode            | [vscode.md](references/vscode.md)                         | Extension, LSP features, config autodiscovery                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Plugin authoring  | [plugin-development.md](references/plugin-development.md) | `TAtscriptPlugin`, `AnnotationSpec`, render/buildEnd, `buildStart` (generate `.as` files), `diagnostics` (warn on a field LACKING an annotation, cross-declaration checks)                                                                                                                                                                                                                                                                                                                                                                                                                                    |

Full docs: https://atscript.dev. Language-neutral wire format (for hosts and clients in other runtimes): served types https://atscript.dev/plugin-development/served-types-spec, the DB `/meta` envelope https://db.atscript.dev/http/meta-contract.
