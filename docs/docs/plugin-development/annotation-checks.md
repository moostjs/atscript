# Check Where an Annotation Is Used

The compiler already refuses an annotation [at the wrong place](./annotation-system#nodetype), twice at one place, or with wrong arguments. This page adds the checks that only you can know: the type of the field, a rule about the arguments, a rule about the whole model. An error stops the build and is underlined in the editor.

## Allow only some types of fields: `defType` {#deftype}

```ts
import { AnnotationSpec } from '@atscript/core'

const digits = new AnnotationSpec({
  description: 'Digits after the point',
  nodeType: ['prop'],
  defType: ['number', 'decimal'],
  argument: { name: 'count', type: 'number' },
})
```

On a field with a `string`: `Expected type is (number | decimal), got "string"`.

| `defType` | Fits |
| --- | --- |
| `'string'`, `'number'`, `'boolean'`, `'decimal'`, `'long'` | the type and everything built on it, such as `string.email` |
| `'object'` | an interface, `{ … }` |
| `'array'`, `'tuple'` | `string[]`, `[number, number]` |
| `'union'`, `'intersection'` | every `A \| B`, every `A & B` |
| `'any'` | `unknown` |
| `'null'`, `'void'`, `'phantom'` | `null`, `undefined`, a [phantom type](./primitives-type-tags#phantom-primitives) |

- The type is followed through aliases, imports and paths such as `User.email`. Above an `annotate` block, the type that the block names counts.
- A union fits when all its sides fit. `null` and `undefined` do not count: `number | null` is fine for `'number'`, but `number | string` is not.
- Fixed values such as `'open' | 'closed'` do not fit `'string'`, unless you set `defTypeLiterals: true`.

## Write your own check: `validate` {#validate}

`validate` returns messages, or nothing when all is well:

```ts
import { AnnotationSpec } from '@atscript/core'

const range = new AnnotationSpec({
  description: 'Shows the field as a slider',
  nodeType: ['prop'],
  defType: ['number'],
  argument: [
    { name: 'from', type: 'number' },
    { name: 'to', type: 'number' },
  ],
  validate(token, args, doc) {
    const [from, to] = args
    if (from && to && Number(from.text) >= Number(to.text)) {
      return [{ severity: 1, message: '"from" must be smaller than "to"', range: to.range }]
    }
  },
})
```

| Parameter | |
| --- | --- |
| `token` | the name of the annotation in the file. `token.parentNode` is what it is written on |
| `args` | the arguments. `text` is what is written, without quotes, and `range` its place |
| `doc` | the [file](./document-api) |

A message has a `severity` (1 error, 2 warning, 3 info, 4 hint), a text and the `range` that is underlined.

- **Expect missing and wrong arguments.** `validate` also runs when the compiler has already reported them. That is why the example tests `from && to`.
- It runs when all imports are loaded, so you may ask for types of other files. It runs again when one of them changes.
- It must not be `async` and must not change anything.

### Ask about the annotated field

The annotation may stand at the field or in an [`annotate` block](/packages/typescript/ad-hoc-annotations). These calls work for both:

| You need | Use |
| --- | --- |
| the type of the field | `doc.annotatedDefinition(token.parentNode)`: `{ def, doc }`, see below |
| its other annotations | `doc.fieldAnnotations(token.parentNode!)`: also those from blocks and from its type |

At the field itself, `token.parentNode?.ownerNode?.ownerNode` is the interface that has the field. In a block it is `undefined`.

`def` can be a name that you still have to follow, and a union of several types. This function gives the plain types of the field, without `null` and `undefined`:

```ts
// plugins/types-of.ts
import { isRef, nonNullishMembers, type AtscriptDoc, type Token } from '@atscript/core'

export function typesOf(token: Token, doc: AtscriptDoc) {
  const field = doc.annotatedDefinition(token.parentNode)
  const type = field && isRef(field.def) ? field.doc.unwindRef(field.def) : field
  if (!type?.def) {
    return []
  }
  return nonNullishMembers(type.def, type.doc) ?? [type.def]
}
```

Test the result with the [guards](./document-api#nodes), for example `typesOf(token, doc).every(isArray)`. Read a type always with the `doc` that came with it: it may be declared in another file.

### Ask about the whole interface

This annotation needs a field `id`, its own or an inherited one:

```ts
// plugins/store.ts
import { AnnotationSpec, isAnnotate, isStructure } from '@atscript/core'

export const collection = new AnnotationSpec({
  description: 'Stores the records in a collection of this name',
  nodeType: ['interface'],
  argument: { name: 'name', type: 'string' },
  validate(token, args, doc) {
    const node = token.parentNode!
    // above an annotate block, take the interface that the block names
    const owner = isAnnotate(node) ? doc.getDeclarationOwnerNode(node.targetName) : { doc, node }
    const type = owner?.node && owner.doc.declDefinition(owner.node)
    const body = type && owner.doc.inlinedDefinition(type)
    if (isStructure(body) && !body.props.has('id')) {
      return [{ severity: 1, message: '@store.collection needs a field "id"', range: token.range }]
    }
  },
})
```

`declDefinition()` and `inlinedDefinition()` give the [final shape](./document-api#final-shape), with the fields of `extends`.

### Check the fields that an argument names {#fields-in-arguments}

The compiler checks that the type in `@shop.lookup User.id` exists, but not the field. `unwindType()` finds it, or returns `undefined`:

```ts
import { AnnotationSpec } from '@atscript/core'

const lookup = new AnnotationSpec({
  description: 'The values come from this field',
  nodeType: ['prop'],
  argument: { name: 'field', type: 'ref' },
  validate(token, args, doc) {
    const [type, ...path] = args[0]?.text.split('.') ?? []
    if (type && doc.unwindType(type) && !doc.unwindType(type, path)) {
      return [{ severity: 1, message: `Unknown field "${args[0].text}"`, range: args[0].range }]
    }
  },
})
```

For the fields in a condition, a calculation or a sort order, first tell the argument [which type they belong to](./editor-support#fieldscope). Then this function finds the wrong names:

```ts
// plugins/unknown-fields.ts
import { resolveFieldRefsAt, type AtscriptDoc, type TMessages, type Token } from '@atscript/core'

export function unknownFields(arg: Token | undefined, doc: AtscriptDoc): TMessages {
  const parsed = arg?.queryNode ?? arg?.exprNode ?? arg?.orderNode
  return (parsed?.fieldRefs() ?? [])
    .map(ref => ref.fieldRef)
    .filter(field => resolveFieldRefsAt(field, doc).length === 0)
    .map(field => ({ severity: 1, message: `Unknown field "${field.text}"`, range: field.range }))
}
```

## Check what is missing: `diagnostics()` {#diagnostics}

`validate` runs only where your annotation is written. For a field that lacks it, use the hook [`diagnostics()`](./plugin-hooks#diagnostics) of the plugin.

Here `@store.encrypted` is [not passed on](./annotation-inheritance#passedwhenreferred), so in `secret: Account.secret` the new field is not encrypted. The plugin warns about it:

```ts
// plugins/encrypted.ts
import { AnnotationSpec, createAtscriptPlugin, isInterface, isRef } from '@atscript/core'
import type { AtscriptDoc, SemanticNode, TMessages } from '@atscript/core'

const isEncrypted = (field: SemanticNode, doc: AtscriptDoc) =>
  doc.fieldAnnotations(field)?.some(a => a.name === 'store.encrypted')

export const encryptedPlugin = () =>
  createAtscriptPlugin({
    name: 'encrypted',
    config: () => ({
      annotations: {
        store: {
          encrypted: new AnnotationSpec({
            description: 'Stores the field encrypted',
            nodeType: ['prop'],
            passedWhenReferred: false,
          }),
        },
      },
    }),
    diagnostics(doc) {
      const messages: TMessages = []
      for (const field of doc.nodes.filter(isInterface).flatMap(node => [...node.props.values()])) {
        const type = field.getDefinition()
        // the field that a path such as Account.secret names
        const source = isRef(type) && type.hasChain ? doc.unwindRef(type)?.node : undefined
        if (source && isEncrypted(source, doc) && !isEncrypted(field, doc)) {
          messages.push({
            severity: 2,
            message: `"${field.id}" refers to an encrypted field: add @store.encrypted`,
            range: field.token('identifier')!.range,
          })
        }
      }
      return messages
    },
  })
```

The warning goes away as soon as the field gets the annotation, also from an `annotate` block in another file of the build.

## Add fields with an annotation: `modify` {#modify}

`modify` may change the interface that has your annotation. This one adds two fields:

```ts
// plugins/timestamps.ts
import { AnnotationSpec, isInterface, isStructure } from '@atscript/core'

export const timestamps = new AnnotationSpec({
  description: 'Adds the fields `createdAt` and `updatedAt`',
  nodeType: ['interface'],
  modify(token) {
    const node = token.parentNode
    const body = node?.getDefinition()
    if (!isInterface(node) || !isStructure(body)) {
      return
    }
    for (const name of ['createdAt', 'updatedAt']) {
      if (!body.props.has(name)) {
        body.addVirtualProp({ name, type: 'number.timestamp', documentation: 'Set by the server' })
      }
    }
  },
})
```

```atscript
@store.timestamps
export interface Order {
    id: string
}
```

`Order` now has the fields `id`, `createdAt` and `updatedAt`: in its TypeScript type, in the validator and in the editor.

`type` is written as in a model. A type of your own, such as `'Address'`, must be declared or imported in the file that uses the annotation.

`modify` runs while the file is read, before `validate` and before the imports are loaded. So:

- **Check the arguments** that you use. They may be missing or wrong.
- **You cannot see inherited fields.** When a parent of the interface already has the field, the compiler reports `Property "createdAt" already exists in parent "Base"`. Put the annotation on the parent only, and say so in the description.
- With `multiple: true` it runs once for each use. Test whether the field is already there, as above.
- It does nothing above an `annotate` block: there `token.parentNode` is the block, not the interface.

## Next steps

- [Test a Plugin](./testing-plugins#test-the-errors): test the messages
- [The Parsed Document](./document-api): everything that `doc` can answer
- [Plugin Hooks](./plugin-hooks)
