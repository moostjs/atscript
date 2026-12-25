# Plugin development

Plugins can register primitives, annotations, emit new output formats (another language, SQL, GraphQL, OpenAPI), or intercept documents for analysis.

## Contents

- [`TAtscriptPlugin`](#tatscriptplugin) — hooks: `config`, `buildStart`, `resolve`, `load`, `onDocument`, `diagnostics`, `render`, `buildEnd`
- [Packaging](#packaging) — factory + peer deps
- [New language extension](#new-language-extension) — patterns for Python/Java/Go/…
- [`AnnotationSpec` and primitive annotations](#annotationspec-and-primitive-annotations)
- [Runtime metadata from a plugin](#runtime-metadata-from-a-plugin) — `metadata.set` locality, layers (→ runtime.md)
- [Message convention](#message-convention) — return `TMessages` from `validate` / `diagnostics`
- [Type guards](#type-guards) — `isInterface`, `isProp`, `isRef`, `isStructure`
- [Reading a field's annotations](#reading-a-fields-annotations) — `doc.fieldAnnotations` (blocks included) vs `evalAnnotationsForNode`
- [Testing a plugin](#testing-a-plugin) — output / errors / real data

## `TAtscriptPlugin`

```ts
import type {
  TAtscriptPlugin,
  TPluginOutput,
  TAtscriptRenderFormat,
  TAtscriptConfig,
} from '@atscript/core'
import type { AtscriptDoc, AtscriptRepo, SemanticNode, TMessages } from '@atscript/core'
import type { TOutput } from '@atscript/core' // TOutput = TPluginOutput + { source, target }
```

A plugin is a plain object: required `name` + optional hooks, each sync or async (`diagnostics`: sync only):

| Hook          | Args → returns                                                                                                                   |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `config`      | `(config: TAtscriptConfig)` → partial config to merge, or `undefined`                                                            |
| `buildStart`  | `(config)` (final config, `rootDir` absolute) → void                                                                             |
| `resolve`     | `(id: string)` → resolved stable ID, or `undefined` to fall through; each plugin gets the previous one's answer                  |
| `load`        | `(id: string)` → source text, or `undefined` to fall through; first text wins                                                    |
| `onDocument`  | `(doc: AtscriptDoc)` → void                                                                                                      |
| `diagnostics` | `(doc: AtscriptDoc)` → `TMessages`, or `undefined`                                                                               |
| `render`      | `(doc: AtscriptDoc, format: TAtscriptRenderFormat, options?)` → `TPluginOutput[]`, or `undefined` for a format that is not yours |
| `buildEnd`    | `(output: TOutput[], format, repo: AtscriptRepo)` → void                                                                         |

Plugins run in the order they appear in `plugins: [...]`. `name` must be unique (a second plugin with the name does not get `config()` called). `createAtscriptPlugin({ … })` (`@atscript/core`) type-checks the object. Per-hook usage below.

### `config(config)`

Called once per loaded config (the editor: once per load of each `atscript.config.*`), before any document is resolved or loaded. `config.rootDir` is absolute. Returns partial config (or `undefined`), merged key by key: user's config > earlier plugin > later plugin > defaults; arrays joined. Use a namespace of your own for annotations / primitives.

Use to register:

- Primitives ([primitives.md](primitives.md))
- `AnnotationSpec`s ([annotations.md](annotations.md))
- Defaults

### `buildStart(config)`

Write `.as` files generated from another source (OpenAPI document, DB schema, protobuf) here — real files, so users can import and open them.

| #   | Rule                                                                                                                                                                                                                                                                                         |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Runs after every plugin's `config`, before any `.as` file is globbed or read; `config` is final, `config.rootDir` absolute — resolve option paths against it.                                                                                                                                |
| 2   | Called by `build()` / `asc` (once per build) and `unplugin-atscript` (every build, every watch rebuild, dev server start). The editor **never** calls it: after changing the source schema, run `asc` once.                                                                                  |
| 3   | May run several times per process, and runs may overlap (parallel builds, test projects sharing a plugin instance) → idempotent; write each file atomically (temp file + rename) and only when its content changes (a rewrite of an unchanged file re-triggers a watching bundler forever).  |
| 4   | Array order, each awaited; a throw fails the build. Keep it cheap (skip when the source is unchanged).                                                                                                                                                                                       |
| 5   | List the files you write: `config() { return { generated: [...] } }` — globs relative to `config.rootDir` or absolute, added to the user's `generated`. Users enriching your types with their own `annotate` blocks then get no warning for your files' uses (they can't import user files). |
| 6   | Do not generate in the plugin factory: it runs whenever the config is evaluated (editor, every tool), has no resolved root, and a throw there fails the config load.                                                                                                                         |

### `resolve(id)` / `load(id)`

- `resolve(id)` — called with (a) an import specifier that is not a path, as written (`@models/user`, `virtual:types`) → return an absolute path / file URL (`.as` optional), or another package specifier; (b) the ID (file URL) of a document being opened. Return `undefined` to fall through to default resolution. Generated code keeps the specifier as written → the bundler (`resolve.alias`) and `tsconfig` `paths` need the SAME alias.
- `load(id)` — source text for a resolved ID (`''` is a text). Use for virtual `.as` (schema registry, DB, …) or preprocessing; honoured by `asc` / `build()` and the bundler plugin.

Document IDs of files are file URLs, `pathToFileURL(absPath).href`, in every host (a space, `%`, `#`, non-ASCII percent-encoded). Path from an ID: `fileUriToPath(doc.id)` (`@atscript/core`), never `slice(7)`. Non-file IDs need `resolve` to return a stable string.

### `onDocument(doc)`

Called after parse + semantic-node registration. Returns `Promise<void> | void`. Use for:

- Synthesizing virtual properties (e.g. `@db.rel.via` reads the relation table, injects synthetic fields).
- Recording relationships for `buildEnd`.

Never mutate destructively — append, don't delete. Unexpected mutations break snapshot tests and the LSP. Runs after every parse: first open, and each change of the document's text (new nodes each time; never twice for the same nodes) — not when another document changes: report problems from `diagnostics`, not here.

### `diagnostics(doc)`

Extra diagnostics for `doc`, part of `doc.getDiagMessages()`. For checks an annotation's `validate` cannot make (it runs only where its annotation is written): a field LACKING an annotation, a rule spanning several declarations.

| #   | Rule                                                                                                                                                                                                                                                                                                                                   |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Shown wherever the document's diagnostics are read — `asc` / `build()`, `unplugin-atscript`, the VSCode extension — with no extra wiring. Severity 1 fails the build like any error.                                                                                                                                                   |
| 2   | Called each time the diagnostics are computed: after imports are resolved, again after a change of `doc` or of a document it imports (directly or not), or of an `annotate` block writing a type it reads. Read other files freely: `doc.unwindRef(ref)?.node` (the referenced prop), `doc.fieldAnnotations(field)` (blocks included). |
| 3   | Synchronous, runs often (editor: after edits) → cheap, no I/O, no caching across calls (the caller recomputes when something changed).                                                                                                                                                                                                 |
| 4   | Return the messages; never mutate `doc` or its nodes.                                                                                                                                                                                                                                                                                  |
| 5   | Ranges are positions in `doc` — put the message where the user fixes it (`prop.token('identifier')!.range`).                                                                                                                                                                                                                           |
| 6   | Every plugin's messages, in plugin order, after the document's own. A throw becomes ONE error at the start of the document (`Plugin "<name>" failed to report diagnostics: <message>`) in place of that plugin's messages; the rest still reported.                                                                                    |

```ts
diagnostics(doc) {
  const out: TMessages = []
  const has = (f: SemanticNode) => doc.fieldAnnotations(f)?.some(a => a.name === 'store.encrypted')
  for (const node of doc.nodes) {
    const struct = node.getDefinition()
    if (!isInterface(node) || !isStructure(struct)) continue
    for (const [name, prop] of struct.props) {
      const type = prop.getDefinition()
      // `secret: Account.secret` — `@store.encrypted` has passedWhenReferred: false
      const target = isRef(type) && type.hasChain ? doc.unwindRef(type)?.node : undefined
      if (isProp(target) && has(target) && !has(prop)) {
        out.push({ severity: 2, message: `"${name}": restate @store.encrypted`, range: prop.token('identifier')!.range })
      }
    }
  }
  return out
}
```

### `render(doc, format)`

Per-document, per-format. Return zero or more outputs. Bundlers take the FIRST file any plugin returns for `'js'` as the module → answer `'js'` only to replace the TypeScript output:

```ts
interface TPluginOutput {
  fileName: string // relative to outDir (or the source dir)
  content: string
}
```

`TPluginOutput` has **only** `fileName` + `content`. The `source` + `target` fields appear later (added by `BuildRepo` when materializing files into `TOutput`).

- `format` is the CLI `-f` value, or the `DEFAULT_FORMAT` sentinel (`'__default__'`) when `-f` is omitted.
- A third argument `options?: TAtscriptRenderOptions` says what the caller knows about the render: `loadCheck` is `true` in the bundler plugin's checked builds (one-shot Vite / Rollup / Rolldown, or its `loadCheck: true`), `false` in dev / watch / `loadCheck: false`, unset otherwise (then `withLoadCheck` decides — the `asc` build uses it; it does not set the option). The TypeScript plugin then loads its generated modules; other plugins may ignore it. A plugin wrapping the TypeScript plugin's `render` must forward the third argument.
- Plugins should accept `format === DEFAULT_FORMAT` for their primary output (the editor sends this on save):

```ts
import { DEFAULT_FORMAT } from '@atscript/core'

render(doc, format) {
  if (format === 'dts' || format === DEFAULT_FORMAT) {
    return [{ fileName: `${doc.name}.d.ts`, content: renderTypes(doc) }]
  }
  if (format === 'js') {
    return [{ fileName: `${doc.name}.js`, content: renderJs(doc) }]
  }
}
```

New language formats should use a unique name (`'py'`, `'sql'`, `'openapi'`).

### `buildEnd(output, format, repo)`

Once per format after all docs rendered — `build()` / `asc` only (the bundler and the editor never call it). Argument order: `output` (the `TOutput[]` produced by every plugin's `render`), `format`, `repo`. Returns `Promise<void> | void`. Not called when the build has no `.as` file. Add a file: `output.push({ fileName, content, source: '', target: path.join(repo.root, fileName) })` (`target` absolute; empty → not written).

Use for:

- Per-project index (e.g. `atscript.d.ts` from the TS plugin).
- Aggregating interfaces into a single GraphQL schema / OpenAPI doc.
- Cross-document invariants.

`repo` is `AtscriptRepo` — access to every parsed document and their messages.

## Packaging

Plugin = factory returning `TAtscriptPlugin`:

```ts
import type { TAtscriptPlugin } from '@atscript/core'
import { DEFAULT_FORMAT } from '@atscript/core'

export interface MyPluginOptions {
  /* … */
}

export default function myPlugin(opts: MyPluginOptions = {}): TAtscriptPlugin {
  return {
    name: 'my-plugin',
    config(config) {
      /* … */
    },
    render(doc, format) {
      if (format === DEFAULT_FORMAT || format === 'dts') {
        /* … */
      }
    },
    buildEnd(output, format, repo) {
      /* … */
    },
  }
}
```

Consumers:

```js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'
import myPlugin from 'my-atscript-plugin'

export default defineConfig({
  plugins: [ts(), myPlugin({/* … */})],
})
```

Peer deps: `@atscript/core` always; `@atscript/typescript` if extending TS output.

## New language extension

A language extension = plugin whose `render()` emits another language. Pattern:

1. `config()` → register primitive extensions / annotations (`@python.pydantic.*`).
2. `render(doc, 'py')` → walk `doc.nodes` with a code printer. `node.props` lacks inherited / merged fields: generate from `doc.inlinedDefinition(doc.declDefinition(node))`; `prop.isPattern` = dynamic key; skip `isPhantomNode(doc, type)`. Alternative: `asc -f js`, then walk the finished types with `forAnnotatedType` (everything resolved). Also accept `DEFAULT_FORMAT` if this is the user's primary language.
3. `buildEnd(outputs, format, repo)` with `format === 'py'` → emit a project-level index if useful.
4. Ship a CLI only if the workflow isn't `asc -f py`. Otherwise `asc -f py` is sufficient — `asc` accepts any format string.

## `AnnotationSpec` and primitive annotations

`AnnotationSpec` shape, arg types (`'string' | 'number' | 'boolean' | 'value' | 'ref' | 'query' | 'expr' | 'order'`), `userText` flag, full example → [annotations.md](annotations.md#custom-annotations).

Hover examples: `annotationExample(description, ...lines)` → `description` + an **Example:** `atscript` code block, one arg per line (`''` = blank line), same format as the built-in hovers.

Primitives and their `annotations` values → [primitives.md](primitives.md#extending-via-config).

## Runtime metadata from a plugin

Reading / writing generated types' `metadata` at runtime (layers, what `metadata.set` reaches, `delete`, append arrays, compiled checks, bundled schema) → [runtime.md](runtime.md#metadata-layers--runtime-writes). Rule of thumb: change types with `annotate` blocks; raw `metadata.set` is local to the held node and must run after all annotate modules loaded; a `passedWhenReferred: false` key written raw still does not pass a reference.

## Message convention

Errors/warnings never throw. Return them as `TMessages` (`severity` 1 error / 2 warning / 3 info / 4 hint, `message`, `range`) from an annotation spec's `validate` (checks where the annotation is written) or the plugin's [`diagnostics`](#diagnosticsdoc) hook (anything else). Never push into `doc.getDiagMessages()`: it is recomputed. Core aggregates them into `doc.getDiagMessages()` → CLI exit code, LSP, build tooling.

## Type guards

Use exported guards instead of `instanceof`:

```ts
import { isInterface, isProp, isRef, isStructure } from '@atscript/core'

for (const node of doc.nodes) {
  if (isInterface(node)) {
    /* … */
  }
  if (isProp(node)) {
    /* … */
  }
}
```

Guards check the `entity` string field. `isGroup()` is also true for structures and tuples: test `isStructure` / `isTuple` first.

Exports: `doc.exports` maps a name to the exporting node — possibly an `export annotate X {}` block (`node.isReExport`) re-exporting `X`; resolve with `doc.exportedDeclaration(name)` → `{ doc, node }` (the declaration, through re-exports) or `undefined`. Exported-or-not of a declaration: `doc.isExported(node)` (own `export`, or an `export annotate` on it).

`doc.unwindType(name, chain)` / `doc.unwindRef(ref)` on a type path (`T.a.b`) through unions: no field → `undefined`; one → `{ def, doc, node }` (`node` = the field's prop); several → `{ def, doc, fields }`: `def` a `|` group of the field types, `node` `undefined`, each `fields[i]` a `{ def, doc, node }`. Check `fields` before using `node`. Branches reaching the same field (same declared prop, or a merged prop with the same contributors) with the same blocks AT OR BELOW it are ONE field; a block only on an earlier step does not count; a block on some branches only lists that field once per distinct block set. LSP field refs: `resolveFieldRefsAt(token, doc)` → every field; `resolveFieldRefAt` → the target only when there is one.

Nullable targets in a `validate` hook: `nonNullishMembers(def, doc)` → resolved non-`null`/`undefined` members of a union (aliases + nested unions flattened), `undefined` when `def` is not a union. Pass the doc returned by `doc.unwindType(...)` so member refs resolve. `defType` guards already apply this rule. Literals do not match `defType` unless the spec sets `defTypeLiterals: true` (then `'a' | 'b' | null` passes `defType: ['string']`).

## Reading a field's annotations

For checks that mirror a runtime metadata read (e.g. "skip a `@meta.readonly` field"):

- `node.annotations` — written on the node only (no type's, no blocks).
- `doc.evalAnnotationsForNode(node)` — own over its type's (through type refs); misses mutating `annotate` blocks naming the field.
- `doc.fieldAnnotations(node)` — what the field's runtime metadata holds: type's < own < each block naming it (any module, plain alias of the declaration, nested path through arrays/`| null`/unions, self-collapse), in block order ([as-syntax.md](as-syntax.md) A5); `append` keys collect all (same set as runtime, order can differ); `@annotate.reset` applied. Leaves out blocks writing OTHER nodes (a type extending the declaration, an `annotate … as` copy, a holder: `annotate Holder { office.city }`) — the prop is read at its declaring position; a field several merge operands declare (`Node & { name?: string }`) is answered as its operand declares it, not as the merged field.
- `doc.fieldAnnotations(node, { type: false })` — own + each block naming it (resets applied), WITHOUT what it inherits through its type ref or a chain (`v?: Office.code`); a declaration → its type-level set with its blocks' top-level ones (a bare plain alias `type R = T` → still T's; an entry → still the field it lands on). For rules that count only what the field is given itself.

`fieldAnnotations` takes the prop node (any doc of the build; resolved in its declaring doc — an entry / ref in the doc it is written in, another node no doc declares in the asking doc); a declaration → its type-level set with its blocks' top-level ones (a bare plain alias `type R = T` → T's); a mutating block's entry (what a `validate` hook gets for an annotation written in a block) → the field it lands on (union: the first), or its own annotations when it lands on another type's copy (`annotate Holder { office.city }`); other nodes (refs) → own over their type's. Same array until a document changes — don't mutate it. Details → [atscript.dev Document API](https://atscript.dev/plugin-development/document-api#doc-fieldannotations-node).

## Testing a plugin

- **Output** — `const p = await build({ rootDir, entries: ['order.as'], plugins: [myPlugin()] })` (`@atscript/core`, writes nothing), then `await p.generate({ format })` → files incl. `buildEnd`'s; compare to snapshots.
- **Errors** — `await p.diagnostics()` → `Map<docId, TMessages>`. A `buildStart` generator: `build({ rootDir: emptyTmpDir, plugins: [gen()] })` compiles what it wrote.
- **End-to-end** — `prepareFixtures()` from `@atscript/typescript/test-utils` to compile real `.as` and dynamic-import.

## See also

- [config.md](config.md) — wiring plugins.
- [codegen.md](codegen.md) — the TS plugin's render pipeline.
- [annotations.md](annotations.md), [primitives.md](primitives.md) — consumer view.
