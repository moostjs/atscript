# Plugin Architecture

This page is a deeper mental model for plugin authors. If you are building your first plugin, you do not need to absorb every class and node type before you start. Most first plugins only need:

- `config()` to register primitives or annotations
- `render()` to generate one file per document
- `buildEnd()` only if you need project-wide output

Come back to this page when you need to inspect documents more deeply or understand how the pipeline fits together.

## The Processing Pipeline

Every `.as` file passes through these stages:

```
.as source
  → Tokenizer (lexical analysis)
    → Parser pipes (syntax analysis)
      → SemanticNode tree (resolved types)
        → AtscriptDoc (queryable document)
          → Plugin hooks (config, buildStart, onDocument, diagnostics, render, buildEnd)
            → Output files (.d.ts, .js, .py, etc.)
```

Plugins don't modify the parser. Instead, they hook into the pipeline at specific points — contributing primitives and annotations before parsing, post-processing after parsing, and generating output files at the end.

## What Most Plugin Authors Need First

For a practical first plugin, this is the minimum mental model:

1. `config()` runs once and adds primitives or annotations.
2. Atscript parses `.as` files into an `AtscriptDoc`.
3. `render(doc, format)` receives that parsed document and can emit files.
4. `buildEnd(output, format, repo)` is optional and only matters when output depends on multiple files.

That is enough to build annotation plugins, primitive plugins, and many generators without going deeper into parser internals.

## Key Classes You Interact With

Plugin authors mainly work with two classes from `@atscript/core`:

| Class          | Where you see it                                             | Role                                                                                                  |
| -------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `AtscriptDoc`  | `onDocument(doc)`, `diagnostics(doc)`, `render(doc, format)` | A single parsed `.as` file. Contains the node tree, annotations, imports, and provides query methods. |
| `SemanticNode` | Returned from doc queries (`doc.nodes`, …)                   | Base class for all AST nodes. Subclasses represent interfaces, types, props, refs, etc.               |

The `buildEnd(output, format, repo)` hook also receives an `AtscriptRepo` — useful for cross-document queries (`repo.getUsedAnnotations()`, `repo.getPrimitivesTags()`) — but you do not construct or own it directly.

## AST Node Types

The parsed AST is a tree of `SemanticNode` subclasses. Each node has an `entity` string that identifies its kind:

| Entity        | Node Class              | Description                                           |
| ------------- | ----------------------- | ----------------------------------------------------- |
| `'interface'` | `SemanticInterfaceNode` | An interface declaration with named properties        |
| `'type'`      | `SemanticTypeNode`      | A type alias (`type Foo = ...`)                       |
| `'prop'`      | `SemanticPropNode`      | A property within an interface                        |
| `'ref'`       | `SemanticRefNode`       | A reference to another type by name                   |
| `'structure'` | `SemanticStructureNode` | An inline object structure (the body of an interface) |
| `'group'`     | `SemanticGroup`         | A union (`\|`) or intersection (`&`) of nodes         |
| `'tuple'`     | `SemanticTupleNode`     | A tuple type (`[A, B, C]`)                            |
| `'array'`     | `SemanticArrayNode`     | An array type                                         |
| `'const'`     | `SemanticConstNode`     | A literal value (`"hello"`, `42`)                     |
| `'primitive'` | `SemanticPrimitiveNode` | A built-in or plugin-defined primitive type           |
| `'import'`    | `SemanticImportNode`    | An import statement                                   |
| `'annotate'`  | `SemanticAnnotateNode`  | An `annotate` block (ad-hoc annotations)              |

### Type Guards

The core exports type guard functions for narrowing nodes:

```typescript
import {
  isInterface,
  isType,
  isProp,
  isRef,
  isStructure,
  isGroup,
  isArray,
  isConst,
  isPrimitive,
  isImport,
  isAnnotate,
} from '@atscript/core'

if (isInterface(node)) {
  // node is SemanticInterfaceNode
  for (const [name, prop] of node.props) {
    // prop is SemanticPropNode
  }
}

if (isRef(node)) {
  // node is SemanticRefNode
  console.log(node.id) // referenced type name
  console.log(node.chain.map(t => t.text)) // property access chain (e.g., ["address", "street"])
}
```

### Reading Node Properties

Every `SemanticNode` provides:

```typescript
node.entity // 'interface' | 'type' | 'ref' | etc.
node.id // Name identifier (e.g., 'User', 'string')
node.token('export') // Access specific tokens — returns Token | undefined
node.getDefinition() // Get the node's body/definition (e.g., the structure of an interface)
node.annotations // Raw annotation tokens on this node
```

## Plugin Lifecycle

Hooks fire in this order during a build:

### 1. `config()` — At Startup

Called once per loaded config, before any document is resolved or loaded. Each plugin returns primitives and annotations to merge into the shared config. Results are merged using `defu` (deep defaults — the first plugin to define a key wins).

```
Default config (built-in primitives + @expect.* + @meta.* + @emit.*)
  ← Plugin A config() merged
    ← Plugin B config() merged
      = Final merged config
```

### 2. `buildStart(config)` — Before Discovery

Called at the start of a build (the `asc` CLI, `build()`, and every build of the bundler plugin), with the final config, before any `.as` file is discovered or read. Use this to write `.as` files generated from another source. The VSCode extension does not call it. See [buildStart()](/plugin-development/plugin-hooks#buildstart).

### 3. `resolve(id)` — When Opening or Importing a Document

Called for each document ID, and for each import specifier that is not a path (`@models/user`). Plugins can remap paths (e.g., virtual modules, aliases). All plugins are called; the last non-`undefined` return wins.

A file's document ID is its file URL, `pathToFileURL(path).href`, in every host (`asc`, the bundler plugin, the editor): percent-encoded for a space, `%`, `#`, `~`, brackets or non-ASCII characters. Get a document's path with `fileUriToPath(doc.id)` from `@atscript/core` rather than cutting off `file://`, and build an ID with `pathToFileURL(path).href` (for `getDoc()`, say).

### 4. `load(id)` — When Loading Source Content

Called to provide file content. The first plugin to return a string wins. If no plugin provides content, the file is read from disk.

### 5. `onDocument(doc)` — After Parsing

Called after a document is parsed and its AST is built, again after each change of its text. All plugins receive the call in sequence. Use this to inject virtual properties or transform the AST.

### 6. `diagnostics(doc)` — With the Document's Diagnostics

Called each time the document's diagnostics are computed; its messages join the document's own. Use this for checks an annotation's `validate` cannot make, such as a field that lacks an annotation. See [diagnostics()](/plugin-development/plugin-hooks#diagnostics).

### 7. `render(doc, format)` — During Code Generation

Called once per document per format. Each plugin checks the format string and returns output files (or nothing). All plugins contribute — their outputs are concatenated.

### 8. `buildEnd(output, format, repo)` — After All Documents

Called once after all documents have been rendered, by the `asc` CLI and `build()`. Use this for cross-document aggregation like generating global type declarations or index files.

## Config Merging

The `PluginManager` merges configs using `defu` — a deep-defaults utility where the **first defined value wins**. This means:

- Built-in defaults (primitives like `string`, `number`, `boolean` and annotations like `@expect.*`, `@meta.*`) are applied last
- Plugin `config()` return values fill in before defaults
- If two plugins both define the same primitive or annotation, the one listed first in the `plugins` array wins

```typescript
// Plugin A returns: { primitives: { foo: { type: 'string' } } }
// Plugin B returns: { primitives: { foo: { type: 'number' } } }
// Result: foo has type: 'string' (Plugin A wins because it's first)
```

This means plugins can safely add new primitives and annotations without worrying about conflicting with each other — as long as they use unique namespace prefixes.

## Document API

The `AtscriptDoc` is the primary object you'll work with in `onDocument()`, `diagnostics()` and `render()` hooks. Key methods:

### `doc.nodes`

The top-level node list. Iterate this to walk all interfaces, types, imports, and annotate blocks:

```typescript
for (const node of doc.nodes) {
  if (isInterface(node)) {
    // Process interface
  } else if (isType(node)) {
    // Process type alias
  }
}
```

### `doc.unwindType(name, chain?)`

Resolves a type reference to its terminal definition. Follows type aliases and chains (`doc.unwindRef(ref)` does the same for a reference node, in the document it was written in):

```typescript
// Given: type Email = string.email
// doc.unwindType('Email') → resolves to the string.email primitive definition

const resolved = doc.unwindType(ref.id, ref.chain)
if (resolved?.def) {
  // resolved.def: the terminal SemanticNode
  // resolved.node: the prop a chain reaches (the field)
  // resolved.doc: the document resolved.def resolves in
}
```

A chain is a [type path](/packages/typescript/interfaces-types#reference-a-field-type-paths): it goes through unions and keeps the branches that have each property. The result has three shapes:

| Fields the chain reaches | Result                                                                                                                                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| none                     | `undefined` (the document reports `Unknown member`)                                                                                    |
| one                      | `{ def, doc, node }`: the field, also when the chain crossed a union (`type M = User \| null`, `M.address`)                            |
| two or more              | `{ def, doc, fields }`: `fields` lists each field as `{ def, doc, node }`; `def` is a `\|` group of their types; `node` is `undefined` |

Check `fields` before reading `node`: with several fields there is no single field to report. Branches reaching the same field (the same declared property, or a merged property with the same contributors) with the same blocks at or below it are one field. A block only on a step before the field does not count. When a block at or below the field applies on some branches only, that field appears in `fields` once per distinct set of blocks.

The field-reference helpers exported from `@atscript/core` for editor features follow the same rule: `resolveFieldRefsAt(token, doc)` returns every field a path names, while `resolveFieldRefAt(token, doc)` and `resolveQueryFieldRef(node, doc, scope)` return `undefined` when there is more than one.

### `doc.evalAnnotationsForNode(node)`

Returns a node's annotations together with the ones it inherits through its type reference (`code: Code` gets `Code`'s annotations, under its own). Mutating `annotate` blocks are not included, because the runtime applies them. Use [`doc.fieldAnnotations(node)`](#doc-fieldannotations-node) when you need them too.

```typescript
const annotations = doc.evalAnnotationsForNode(propNode)
// Returns: TAnnotationTokens[] | undefined
// Each entry has { name, token, args } — args is Token[]
for (const ann of annotations || []) {
  ann.name // e.g. 'meta.label'
  ann.args[0]?.text // first argument as raw text
}
```

### `doc.fieldAnnotations(node)`

Returns a field's annotations as its runtime metadata will hold them. That is the field's own annotations, the ones it inherits through its type, and the entries of every mutating `annotate` block that writes into the field. Use it in a check that mirrors a runtime metadata read, such as skipping a `@meta.readonly` field. A field can get its `@meta.readonly` from a separate block:

```atscript
export interface Office {
  @ui.valueLabel 'cityName'
  city?: string
  cityName?: string
}

annotate Office {
  @meta.readonly
  city
}
```

```typescript
const city = officeStruct.props.get('city')!
doc.evalAnnotationsForNode(city) // @ui.valueLabel only
doc.fieldAnnotations(city) // @ui.valueLabel and @meta.readonly
```

What it includes:

- **Blocks from any document.** A block in a file that imports the declaration counts, and so does a block on a plain alias of it (`type Row = Office`, `annotate Row { … }`).
- **Nested fields.** An entry names a nested field by its path (`annotate Office { address.city }`), through arrays, `| null` and unions. An entry that reaches the field again through a recursive reference (`annotate Node { children.name }` on `Node.name`) counts too.
- **The runtime's precedence.** The type's annotations come first, the field's own replace them, and each block replaces both, in [block order](/packages/typescript/ad-hoc-annotations#two-blocks-setting-the-same-annotation), so a later block wins. An `append` annotation, such as `@expect.pattern`, collects its values from all of these. They match the runtime as a set, but their order can differ. `@annotate.reset` drops the annotation.

What it leaves out: the blocks of a type that extends the declaration, of an `annotate … as` copy of it, or of a type that holds it in a field (`annotate Holder { office.city }`). Those blocks change their own copy of the field, not this one. So `doc.fieldAnnotations(node)` answers for the field where it is declared. A check that reads an inherited field, or a field of a copy, sees that field as its declaration has it. A field declared in more than one operand of a merge (`Node & { name?: string }`) is the merge's own field at runtime; the helper answers for the field as its operand declares it.

`node` can also be a declaration. Then you get its type-level annotations, its blocks' top-level annotations included. A plain alias with no annotations of its own (`type Row = Office`) is its target at runtime, so it gets the target's. In a `validate` hook for an annotation written in a block, the node is the block's entry: passing that entry gives the annotations of the field it lands on (through a union, the first such field). An entry that lands on another type's copy of a field (`annotate Holder { office.city }`) gives only its own annotations. For any other node, such as a reference, you get its own annotations over the ones its type gives it, as for a field. Call it on any document of the build: a field is resolved in the document that declares it, a block's entry in the document it is written in, and a node no document declares (one your plugin built) in the document you call it on. The result is computed once per documents' version, so do not mutate the returned array.

**Options.** `doc.fieldAnnotations(node, { type: false })` leaves out what the field inherits through its type reference or a chain (`v?: Office.code`). You get the field's own annotations with the entries of its mutating blocks applied, and `@annotate.reset` still applies. Use it for a rule that counts only what the field is given itself. For a declaration it gives its type-level annotations with its blocks' top-level ones, without what its type gives it. A plain alias with no annotations of its own (`type Row = Office`) still gets its target's, and a block's entry still gives the field it lands on, as without the option.

### `doc.getUnusedTokens()`

Returns identifiers that are imported but never referenced — useful for import filtering in code generation.

### `doc.getDeclarationOwnerNode(name)`

Looks up a top-level declaration by name. Returns `{ doc, node?, token? }` — the document that owns the identifier, the owning semantic node (if any), and the defining token — or `undefined` if not found. Follows imports across files.

## Next Steps

- [Custom Primitives](/plugin-development/primitives-type-tags) — add semantic types to your plugin
- [Custom Annotations](/plugin-development/annotation-system) — define annotation specs with validation
