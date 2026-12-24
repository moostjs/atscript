# Completion and Navigation in Arguments

An argument of an annotation often names a type or a field: `@report.total 'amount'`. If you tell the editor where these names come from, it completes them, shows their description and jumps to them, and a rename of the field changes the argument too. Fixed `values`, `true` and `false`, and the names of types are completed without your help.

You add one of three functions to the [argument](./annotation-arguments#fields):

| Function | For arguments of type | Tells the editor |
| --- | --- | --- |
| [`fieldScope`](#fieldscope) | `string`, `query`, `expr`, `order` | to which type the fields belong |
| [`refFilter`](#reffilter) | `ref` | which types to offer |
| [`valueScope`](#valuescope) | `string`, `number` | which values to offer, when they are written elsewhere in the model |

This report takes its data from `Order`. The other two annotations name fields of it:

```atscript
// src/report.as
import { Order } from './order'

@report.source Order
@report.where `status = 'paid'`
@report.total 'amount'
export interface PaidOrders {
    month: string
}
```

```ts
// plugins/report.ts
import { AnnotationSpec, createAtscriptPlugin, isInterface, type Token } from '@atscript/core'

/** The type in the @report.source of the same interface */
function fieldsOfSource(arg: Token) {
  const source = arg.parentNode?.annotations?.find(a => a.name === 'report.source')?.args[0]?.text
  return source ? { allowedTypes: [source], unqualifiedTarget: source } : undefined
}

export const reportPlugin = () =>
  createAtscriptPlugin({
    name: 'report',
    config: () => ({
      annotations: {
        report: {
          data: new AnnotationSpec({
            description: 'A report can use this interface',
            nodeType: ['interface'],
          }),
          source: new AnnotationSpec({
            description: 'Where the data comes from',
            nodeType: ['interface'],
            argument: {
              name: 'type',
              type: 'ref',
              refFilter: type => isInterface(type) && !!type.annotations?.some(a => a.name === 'report.data'),
            },
          }),
          where: new AnnotationSpec({
            description: 'Only these records',
            nodeType: ['interface'],
            argument: { name: 'condition', type: 'query', fieldScope: fieldsOfSource },
          }),
          total: new AnnotationSpec({
            description: 'The field to add up',
            nodeType: ['interface'],
            argument: { name: 'field', type: 'string', fieldScope: fieldsOfSource },
          }),
        },
      },
    }),
  })
```

## Fields of a type: `fieldScope` {#fieldscope}

It gets the argument and its document, and returns the type that the names belong to:

| Key | Meaning |
| --- | --- |
| `unqualifiedTarget` | the type of a name without a type in front, `status`. `null` when every field needs its type in front |
| `allowedTypes` | the types that may stand in front, as in `Order.status`. A `string` argument has none: pass `[]` or what you have |

Return `undefined` when you cannot tell. The editor then offers nothing.

- In a `string` argument a path works too: `'address.city'`, one step after the other.
- `arg.parentNode` is what the annotation is written on, so its `annotations` are the others at the same place.
- When the type is an earlier argument of the same annotation, as in `` @report.join Order, `id = orderId` ``, take it with `getSiblingAnnotation(arg)?.args[0]?.text`. The function comes from `@atscript/core`.

## Fewer types: `refFilter` {#reffilter}

Without it, the editor offers every interface and type. `refFilter` gets each of them with the document that declares it, and returns `false` to leave one out. In the example only interfaces with `@report.data` are offered.

## Values written elsewhere: `valueScope` {#valuescope}

Use it when the argument has to be one of the values that the model lists, for example one of the states of the field:

```atscript
export interface Ticket {
    @flow.start 'new'
    state: 'new' | 'open' | 'closed'
}
```

```ts
// plugins/flow.ts
import { AnnotationSpec, isConst } from '@atscript/core'
import { typesOf } from './types-of'

export const start = new AnnotationSpec({
  description: 'The first state',
  nodeType: ['prop'],
  argument: {
    name: 'state',
    type: 'string',
    valueScope: (token, doc) =>
      typesOf(token, doc)
        .filter(isConst)
        .map(type => ({ value: type.token('identifier')!.text })),
  },
})
```

`typesOf()` is the small function from [Ask about the annotated field](./annotation-checks#ask-about-the-annotated-field).

It gets the name of the annotation, not the argument, because the argument may not be there yet. Each value has:

| Key | |
| --- | --- |
| `value` | the text, without quotes |
| `documentation` | shown next to it, optional |
| `definition` | `{ doc, token }`: where "Go to Definition" jumps to, optional |

## What to keep in mind

- These functions help while typing. They refuse nothing: `@flow.start 'nwe'` compiles. Add a [check](./annotation-checks#fields-in-arguments).
- They work in the same way for an annotation in an `annotate` block.
- They run while you type. Only look at the document, and do not read files.
- The editor loads your plugin once. After a change of a plugin package, build it and run "Atscript: Restart Language Server". See [Use and Publish a Plugin](./tooling-integration).

## Next steps

- [Check Where an Annotation Is Used](./annotation-checks)
- [What the editor does in `.as` files](/packages/vscode/features)
