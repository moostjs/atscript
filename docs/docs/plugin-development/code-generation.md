# Write a Code Generator

A generator turns your models into other files: documentation, a schema, classes for another language. This page builds one that writes a table of fields for every model, as Markdown.

## Two ways

| | A plugin with `render()` | A script over the finished types |
| --- | --- | --- |
| What you read | the `.as` file as it was written: every name, in its order | the types your app uses, with everything applied |
| `extends`, `A & B`, `annotate` blocks | you ask the document for the result, as shown below | already done |
| Who runs it | `asc`, and the editor on every save | you, after `asc -f js` |
| Good for | one output file per `.as` file, next to it | another language, or one file for the whole project |

Most generators are plugins. For the second way see [Generate from the finished types](#generate-from-the-finished-types).

## The `render()` hook

Atscript calls `render(doc, format)` for each `.as` file. `doc` is the [parsed document](./document-api). `format` is the name of the output that somebody asked for, such as `markdown` in `asc -f markdown`. Return the files, or nothing when the format is not yours:

```ts
// plugins/dictionary.ts
import { createAtscriptPlugin, DEFAULT_FORMAT } from '@atscript/core'
import { section } from './section'

export const dictionaryPlugin = () =>
  createAtscriptPlugin({
    name: 'dictionary',

    render(doc, format) {
      if (format !== 'markdown' && format !== DEFAULT_FORMAT) {
        return undefined
      }
      const sections = doc.nodes.map(node => section(node, doc)).filter(Boolean)
      return [{ fileName: `${doc.name}.md`, content: `${sections.join('\n\n')}\n` }]
    },
  })
```

- `doc.name` is the file name with its extension, so `order.as` gives `order.as.md`. The file is written next to the `.as` file, or below `outDir`.
- `DEFAULT_FORMAT` stands for "no format given": `asc` without `-f`, and saving in the editor. Answer it when people need your file while they work, see [Choose a format](./tooling-integration#choose-a-format).
- A format is any name you like. Nothing registers it.

## Each declaration

`doc.nodes` holds the declarations of the file in the order they were written. Three kinds declare a type: an interface, a `type`, and `annotate X as Y`.

```ts
// plugins/section.ts
import { isAnnotate, isInterface, isPhantomNode, isStructure, isType } from '@atscript/core'
import type { AtscriptDoc, SemanticNode } from '@atscript/core'
import { typeText } from './type-text'

export function section(node: SemanticNode, doc: AtscriptDoc): string | undefined {
  const declares = isInterface(node) || (isAnnotate(node) && !node.isMutating) || isType(node)
  if (!declares || !doc.isExported(node)) {
    return undefined // an import, a block that changes a type, a type that is not exported
  }
  const def = doc.inlinedDefinition(doc.declDefinition(node))
  if (!isStructure(def)) {
    return `## ${node.id}\n\n${typeText(def, doc)}`
  }
  const lines = [`## ${node.id}`, '', '| Field | Type | Required | Label |', '|---|---|---|---|']
  for (const [name, prop] of def.props) {
    const type = prop.getDefinition()
    if (isPhantomNode(doc, type)) {
      continue // not data
    }
    const label = doc.fieldAnnotations(prop)?.find(a => a.name === 'meta.label')?.args[0]?.text
    const field = prop.isPattern ? `keys like ${name}` : name
    const required = prop.isPattern || prop.has('optional') ? '' : 'yes'
    lines.push(`| ${field} | ${typeText(type, doc)} | ${required} | ${label ?? ''} |`)
  }
  return lines.join('\n')
}
```

Four things here are easy to get wrong:

- **The fields of an interface are more than `node.props`.** That map holds only the fields written in this interface. `doc.inlinedDefinition(doc.declDefinition(node))` gives the final object, with the fields of `extends`, of `A & B` and of `annotate X as Y`.
- **Annotations can stand elsewhere:** on the type of the field, or in an `annotate` block, also in another file. `doc.fieldAnnotations(prop)` gives those that are in effect. `prop.annotations` has only those written at the field.
- **Dynamic keys are in the map too.** `[/^x-/]: string` is an entry with the name `/^x-/`, and `prop.isPattern` is `true`.
- **A phantom field is not data.** It exists for a form or a table and must not be in a data type. See [Phantom types](./primitives-type-tags#phantom-primitives).

## Each type

The type of a field is a node of its own. A generator needs an answer for each kind:

```ts
// plugins/type-text.ts
import { isArray, isConst, isGroup, isPrimitive, isRef, isStructure, isTuple, unwoundFields } from '@atscript/core'
import type { AtscriptDoc, SemanticNode } from '@atscript/core'

export function typeText(def: SemanticNode | undefined, doc: AtscriptDoc): string {
  const list = (nodes: SemanticNode[], by: string) => nodes.map(n => typeText(n, doc)).join(by)
  if (isRef(def)) {
    const primitive = doc.inlinedPrimitive(def)
    if (primitive) return primitive.key // string.email
    if (!def.hasChain) return def.id! // another model
    const fields = unwoundFields(doc.unwindRef(def)) // Order.id: the type of that field
    return [...new Set(fields.map(field => typeText(field.def, field.doc)))].join(' or ')
  }
  if (isPrimitive(def)) return def.key
  if (isArray(def)) return `list of ${typeText(def.getDefinition(), doc)}`
  if (isTuple(def)) return `[${list(def.unwrap(), ', ')}]`
  if (isStructure(def)) {
    const props = [...def.props].map(([name, p]) => `${name}: ${typeText(p.getDefinition(), doc)}`)
    return `{ ${props.join(', ')} }`
  }
  if (isGroup(def)) {
    const merged = doc.mergeIntersection(def)
    return merged === def ? list(def.unwrap(), def.op === '&' ? ' and ' : ' or ') : typeText(merged, doc)
  }
  if (isConst(def)) {
    const literal = def.token('identifier')!
    return literal.type === 'text' ? `"${literal.text}"` : literal.text
  }
  return 'unknown'
}
```

- **A reference** is a primitive (`string.email`), another model (`Address`), or a path to a field (`Order.id`). Through a union a path can reach several fields, so `unwoundFields()` gives a list.
- **`primitive.key`** is the full name, `string.email`. For another language map `primitive.type` instead, the plain type below it: `string`, `number`, `boolean`, `decimal`, `long`, `null`, `void` (for `undefined`), `any`, `phantom`, or `array`, `object`, `union`, `intersection` or `tuple` for a [primitive that is more than one value](./primitives-type-tags).
- **A literal** keeps its kind in the token: `'3'` is `text`, `3` is `number`.
- **`isGroup()` is also `true` for objects and tuples**, so test `isStructure()` and `isTuple()` first.
- **`A & B`** of objects becomes one object with `doc.mergeIntersection()`.

## Try it

Add the plugin to the config, `plugins: [ts(), dictionaryPlugin()]`, and run `npx asc -f markdown`. This model

```atscript
// src/order.as
export type Status = 'open' | 'paid'

export interface Entity {
    @meta.label 'Number'
    id: number.int
}

export interface Order extends Entity {
    @meta.label 'Status'
    status: Status

    lines: { sku: string, quantity: number }[]
    note?: string
}
```

gives `src/order.as.md`, with this part for `Order`:

```md
## Order

| Field | Type | Required | Label |
|---|---|---|---|
| id | number.int | yes | Number |
| status | Status | yes | Status |
| lines | list of { sku: string, quantity: number } | yes |  |
| note | string |  |  |
```

Keep the output in a snapshot, and give each kind of type a line in the test model: see [Test a Plugin](./testing-plugins).

## Imports

A type of another file needs an import in most languages. An `import` is a node as well. This gives the names that the file really uses:

```ts
import { isGroup, isImport, isRef } from '@atscript/core'
import type { AtscriptDoc } from '@atscript/core'

export function importsOf(doc: AtscriptDoc) {
  const unused = new Set(doc.getUnusedTokens().map(token => token.text))
  return doc.nodes.filter(isImport).map(node => {
    const def = node.getDefinition()
    const refs = (isGroup(def) ? def.unwrap() : [def]).filter(isRef)
    const names = refs.map(ref => ref.id!).filter(name => !unused.has(name))
    return { from: node.token('path')!.text, names } // { from: './base', names: ['Entity'] }
  })
}
```

A file can also export a type that it imports, with `export annotate X {}`. See [Exports](./document-api#exports).

## One file for the whole project

An index or a list of all models depends on every file. Write it in [`buildEnd()`](./plugin-hooks#buildend), which runs after the last `render()`.

## Generate from the finished types

For another language it is often easier to read the types that `asc -f js` generates. `extends`, merges, paths and `annotate` blocks are then resolved, and there are only [a few kinds of types](/packages/typescript/type-definitions) left:

```ts
// scripts/fields.ts
import { forAnnotatedType } from '@atscript/typescript/utils'
import type { TAtscriptAnnotatedType } from '@atscript/typescript/utils'
import * as models from '../src/order.as.js'

function describe(type: TAtscriptAnnotatedType): string {
  return forAnnotatedType(type, {
    final: t => (t.type.value === undefined ? t.type.designType : JSON.stringify(t.type.value)),
    object: t => `{ ${[...t.type.props].map(([name, p]) => `${name}: ${describe(p)}`).join(', ')} }`,
    array: t => `list of ${describe(t.type.of)}`,
    union: t => t.type.items.map(describe).join(' or '),
    intersection: t => t.type.items.map(describe).join(' and '),
    tuple: t => `[${t.type.items.map(describe).join(', ')}]`,
  })
}

for (const model of Object.values<TAtscriptAnnotatedType>(models)) {
  console.log(model.id, describe(model))
}
```

- A named type has its name in `id`. Stop there when you generate a class per model; a type that contains itself never ends otherwise.
- An `annotate` block counts only when the file that holds it was imported.
- Keys with a pattern are in `type.propsPatterns`, not in `props`. Phantom fields are there, with the `designType` `phantom`.
- An alias of a model without annotations of its own (`type Item = Line`) is that model: the name `Item` is gone.
- A generator in another language can read the types as JSON: [`serializeAnnotatedType()`](/packages/typescript/serialization) writes it, and the [Served Types Specification](./served-types-spec) describes it.

## Next steps

- [The Parsed Document](./document-api): all nodes and methods
- [Test a Plugin](./testing-plugins)
- [Use and Publish a Plugin](./tooling-integration)
