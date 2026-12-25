# The Parsed Document

A hook gets a `doc`: one `.as` file after it was read, as a tree of nodes. This page lists the nodes and what `doc` and `repo` can answer. [Write a Code Generator](./code-generation) shows most of it in use.

Everything here comes from `@atscript/core`.

## The document {#doc}

| Member of `AtscriptDoc` | |
| --- | --- |
| `id` | the file as a URL, `file:///…/order.as`. Special characters are encoded |
| `name` | the file name, `order.as` |
| `nodes` | the declarations and imports, in the order they were written |
| `exports` | name → node, see [Exports](#exports) |

A path and an id are not the same text. Use `fileUriToPath(doc.id)` for the path, and `pathToFileURL(path).href` of `node:url` for the id of a path.

## Nodes {#nodes}

Every node has `entity`, the kind, and these members:

| Member | |
| --- | --- |
| `id` | its name: `User`, `email`, `string` |
| `getDefinition()` | what stands behind the name: the body of an interface, the type of a field, the target of a `type`, the elements of an array |
| `annotations` | the annotations written at this node, or `undefined`. See [Annotations](#annotations) |
| `token(kind)`, `has(kind)` | a word of the source, or whether it is there: `'identifier'`, `'export'`, `'optional'` (the `?`), `'path'` of an import |

A token has `text`, `type` (`'text'` for a quoted string, `'number'`, `'identifier'`) and `range`, the place in the file.

| `entity` | Guard | Is | Members of its own |
| --- | --- | --- | --- |
| `interface` | `isInterface` | `interface User { … }` | `props`: only the fields written here. `hasExtends`, `extendsTokens` |
| `type` | `isType` | `type Id = …` | |
| `annotate` | `isAnnotate` | an [`annotate` block](/packages/typescript/ad-hoc-annotations) | see [Annotate blocks](#annotate-blocks) |
| `import` | `isImport` | `import { … } from '…'` | |
| `prop` | `isProp` | a field | `isPattern` for `[/^x-/]` and `[*]` |
| `structure` | `isStructure` | `{ … }`, also the body of an interface | `props`, `addVirtualProp()` |
| `ref` | `isRef` | a name used as a type: `User`, `string.email`, `User.id` | `chain`: the tokens after the first dot. `hasChain` |
| `group` | `isGroup` | `A \| B` or `A & B` | `op`: `'\|'` or `'&'`. `unwrap()`: the members |
| `tuple` | `isTuple` | `[A, B]` | `unwrap()`: the items |
| `array` | `isArray` | `A[]` | |
| `const` | `isConst` | `'open'`, `42` | the value is in `token('identifier')` |
| `primitive` | `isPrimitive` | a built-in type or one of a plugin | `key` (`string.email`), `type` (`string`), `tags`, `config` |

- `isGroup()` is `true` for a structure and a tuple too: test those first.
- `isPhantomPrimitive(node)` tells a phantom type, and `isPhantomNode(doc, node)` also a reference to one.

## The final shape of a type {#final-shape}

`interface.props` leaves out what comes from elsewhere. These methods put it together:

| Method | Gives |
| --- | --- |
| `doc.declDefinition(node)` | `{ def, doc }` of a declaration: an alias followed to its target, an `annotate X as Y` with its entries. `undefined` for a block without `as` |
| `doc.inlinedDefinition({ def, doc })` | the node to generate from: the body of an interface with the fields of `extends`, an `A & B` merged |
| `doc.resolveInterfaceExtends(node)` | the body of an interface with its inherited fields, when it has `extends` |
| `doc.mergeIntersection(node)` | an `A & B` merged into one type. Any other node comes back as it is |

So `doc.inlinedDefinition(doc.declDefinition(node))` is the final type of any declaration. A `structure` that was merged holds fields of other files; their types belong to those files, but the methods below find them from any document.

## References {#references}

### `doc.unwindRef(ref)` and `doc.unwindType(name, chain?)` {#doc-unwindtype-name-chain}

Both follow a reference to the type that it names, through aliases, imports and paths. `unwindRef()` takes a node, and finds the names in the file where the reference was written. `unwindType()` takes the text: `doc.unwindType('User', ['address', 'city'])`.

A [path](/packages/typescript/type-paths) goes through unions, so it can reach several fields:

| The path reaches | Result |
| --- | --- |
| nothing | `undefined`. The file has an error then |
| one field or type | `{ def, doc, node }`: `def` is the type, `doc` the document in which to read it, `node` the field |
| several fields | `{ def, doc, fields }`: `fields` is a list of `{ def, doc, node }`, `def` is a group of their types, and there is no `node` |

`unwoundFields(result)` makes one list of all three. Branches of a union that lead to the same declared field count once, unless an `annotate` block at or below the field applies to only some of them. Then the field is in the list once for each set of blocks.

### `doc.inlinedPrimitive(ref)` {#inlined-primitive}

Gives the primitive when a reference names one directly (`string.email`), else `undefined`. An alias of your model, `type Email = string.email`, gives `undefined`: it has a name of its own.

### `doc.getDeclarationOwnerNode(name)` {#declaration-owner}

Gives `{ doc, node, token }` of the declaration with that name, also in another file, or `undefined`.

## Annotations {#annotations}

An annotation is `{ name, token, args }`. `name` has no `@`. `args` are tokens, so `args[0]?.text` is the text of the first argument.

Which ones you get depends on how you ask:

| | At the node | From its type | From `annotate` blocks |
| --- | --- | --- | --- |
| `node.annotations` | yes | | |
| `doc.fieldAnnotations(node, { type: false })` | yes | | yes |
| `doc.evalAnnotationsForNode(node)` | yes | yes | |
| `doc.fieldAnnotations(node)` | yes | yes | yes |

Take `fieldAnnotations()` when your output or your check needs what is in effect. Take `evalAnnotationsForNode()` when your generated code applies the blocks later, as the TypeScript plugin does at runtime. An annotation with `multiple: true` is in the list once per value.

A type that you write out with its own annotations needs none of them at the fields that use it. For such a field take `node.annotations`, or they appear twice.

### `doc.fieldAnnotations(node)` {#doc-fieldannotations-node}

Gives the annotations of a field as the metadata at runtime will have them. Here only the second statement sees `@meta.readonly`:

```atscript
export interface Office {
    @meta.label 'Town'
    city?: string
}

annotate Office {
    @meta.readonly
    city
}
```

```ts
const city = office.props.get('city')!
doc.evalAnnotationsForNode(city) // @meta.label
doc.fieldAnnotations(city) // @meta.label and @meta.readonly
```

**What counts**

- Blocks from every file of the build that imports the type, and blocks on a plain alias of it (`type Row = Office`).
- Entries with a path: `annotate Office { address.city }`, through arrays, `| null` and unions, and through a type that contains itself.
- The order is that of the runtime: the annotations of the type first, those of the field replace them, and each block replaces both. [A later block wins](/packages/typescript/merge-rules#order-of-blocks). For an annotation that appends, such as `@expect.pattern`, all values are there, but their order can differ from the runtime. `@annotate.reset` removes an annotation.

**What does not count**

Blocks that write into another copy of the field:

| Block | Because |
| --- | --- |
| on a type that `extends` this one | it changes the field of that type |
| on an `annotate … as` copy | the copy has fields of its own |
| on a type that holds this one: `annotate Company { office.city }` | it changes the field only inside `Company` |

So the answer is about the field where it is declared. A field that several sides of an `A & B` declare is a field of the merge at runtime; the method answers for the side that you ask about.

**What you can pass**

| Node | Result |
| --- | --- |
| a field | as above |
| a declaration | the annotations on the type, with those at the top of its blocks. An alias without annotations of its own gives those of its target |
| an entry of a block | the annotations of the field that it lands on; through a union, the first such field. When it lands in a copy (`annotate Company { office.city }`), only its own |
| any other node | its own over those of its type |

With `{ type: false }` you get only what the field was given itself, without its type. Use it for a rule such as "write it at the field". For an alias without annotations and for an entry of a block, the option changes nothing about whose annotations you get.

You may ask any document of the build. The list is kept until a file changes: do not change it.

## Exports {#exports}

`doc.exports` has every exported name. The node behind it can be an `export annotate X {}` block, which exports a type that this file declares or imports.

- `doc.isExported(node)`: whether a declaration of this file is exported, in either way.
- `doc.exportedDeclaration(name)`: `{ doc, node }` of the declaration behind the name, or `undefined`. When its `doc` is another one, the file exports a type of another file:

```ts
for (const name of doc.exports.keys()) {
  const declaration = doc.exportedDeclaration(name)
  if (declaration && declaration.doc !== doc) {
    // write "export { name } from …"
  }
}
```

`doc.getUnusedTokens()` gives the names that the file imports or declares, but neither uses nor exports.

## Annotate blocks {#annotate-blocks}

| Member of the node | `annotate X { … }` | `annotate X as Y { … }` |
| --- | --- | --- |
| `isMutating` | `true` | `false` |
| `targetName` | `X` | `X` |
| `id` | `X` | `Y` |
| `isReExport` | `true` when it stands after `export` | `false` |
| `entries` | the entries as `ref` nodes. `entryParts(entry)` is the path of one: `['address', 'city']` | the same |

A block with `as` declares a type: generate one for it. A block without `as` changes `X`: read its effect with `fieldAnnotations()`, or apply it at runtime.

## The repo {#repo}

[`buildEnd()`](./plugin-hooks#buildend) gets an `AtscriptRepo`, which knows all files:

| Member of `AtscriptRepo` | |
| --- | --- |
| `root` | the absolute path of the project |
| `getUsedAnnotations()` | a promise of an object: name → `{ multiple, types, … }`, for every declared annotation and every other one that the files use |
| `getPrimitivesTags()` | a promise of the set of all tags of all primitives |

`build()` returns a `BuildRepo`: `diagnostics()`, `generate({ format })`, `write({ format })` and `getDoc(id)`. See [Test a Plugin](./testing-plugins).

## Helpers {#helpers}

| Export | |
| --- | --- |
| `unwoundFields(result)` | the fields of an `unwindRef()` result as a list |
| `entryParts(entry)` | the path of an entry of an `annotate` block |
| `annotatedValueKinds(token, doc)`, `numberLiteralIsText(kinds)` | for an argument of the type `value`: which kinds the annotated field holds, and whether a number has to be written as text because the field is a `decimal` or a `long` |
| `resolveFieldRefsAt(token, doc)` | all fields that a path in an argument names. `resolveFieldRefAt(token, doc)` and `resolveQueryFieldRef(node, doc, scope)` give one, or `undefined` when there are several |
| `NAV_PROP_ANNOTATIONS` | the annotations that make a field a [relation](https://db.atscript.dev/relations/navigation) of Atscript DB: `db.rel.to`, `.from`, `.via`, `.store`. Also in `@atscript/core/nav`, which does not load the compiler and works in the browser |

## Next steps

- [Write a Code Generator](./code-generation)
- [Check Where an Annotation Is Used](./annotation-checks)
- [Plugin Hooks](./plugin-hooks)
