# Custom Annotations

With an annotation of your own you write a fact into the model that the built-in ones cannot say, for example that clients of your API may search in a field. You declare it once. Then the compiler checks every use, the editor completes it, and your code reads its value at runtime.

```ts
// plugins/api.ts
import { AnnotationSpec, createAtscriptPlugin } from '@atscript/core'

export const apiPlugin = () =>
  createAtscriptPlugin({
    name: 'api',
    config: () => ({
      annotations: {
        api: {
          path: new AnnotationSpec({
            description: 'The address of the resource',
            nodeType: ['interface'],
            argument: { name: 'path', type: 'string' },
          }),
          searchable: new AnnotationSpec({
            description: 'Clients may search in this field',
            nodeType: ['prop'],
          }),
          sort: new AnnotationSpec({
            description: 'The list is sorted by this field',
            nodeType: ['prop'],
            argument: [
              { name: 'direction', type: 'string', values: ['asc', 'desc'] },
              { name: 'priority', type: 'number', optional: true },
            ],
          }),
        },
      },
    }),
  })
```

Add the plugin to the config, as in [A first plugin](./#a-first-plugin). For a single app you need no plugin: put the same `annotations` into the [config file](/packages/typescript/custom-annotations).

Now the models can use them:

```atscript
// src/order.as
@api.path '/orders'
export interface Order {
    @api.searchable
    customer: string

    @api.sort 'desc', 1
    createdAt: string.isoDate
}
```

Your code reads them from the generated type:

```ts
// src/routes.ts
import { Order } from './order.as.js'

const { props } = Order.type

Order.metadata.get('api.path') // '/orders'
props.get('customer')?.metadata.get('api.searchable') // true
props.get('createdAt')?.metadata.get('api.sort') // { direction: 'desc', priority: 1 }
```

TypeScript knows the type of each value from the file `atscript.d.ts`. After a change of an annotation, run `npx asc -f dts` to write it again.

## The name

The name is the path in the `annotations` tree: `annotations.api.sort` is `@api.sort`. The tree may be as deep as you like. Start it with a name of your own, so that no other plugin uses the same one.

An annotation can also be the start of longer names. Declare it as `$self`:

```ts
import { AnnotationSpec } from '@atscript/core'

const annotations = {
  api: {
    cache: {
      $self: new AnnotationSpec({ description: 'Clients may cache the answer' }), // @api.cache
      seconds: new AnnotationSpec({
        description: 'How long',
        argument: { name: 'seconds', type: 'number' },
      }), // @api.cache.seconds 60
    },
  },
}
```

## The arguments

What you declare as `argument` decides how the annotation is written, and what your code gets:

| `argument` | In the model | `metadata.get()` |
| --- | --- | --- |
| nothing | `@api.searchable` | `true` |
| an object | `@api.path '/orders'` | the value, `'/orders'` |
| a list, even of one | `@api.sort 'desc', 1` | an object, `{ direction: 'desc', priority: 1 }` |

Arguments are written in the order of the list, with commas between them. A missing argument, one too many or a wrong type is an error.

With `optional: true` an argument may be left out, but only from the end: `@api.sort , 1` is an error. In the object its key is then missing. A single optional argument that is left out gives `true`.

There are eight types of arguments, from texts to references to other types. [Annotation Arguments](./annotation-arguments) lists them.

### Editor support for arguments {#editor-support-for-arguments}

The editor completes fixed `values`, `true` and `false`, and the names of types without your help. For arguments that name fields, see [Completion and Navigation in Arguments](./editor-support).

## Where it may be written {#nodetype}

`nodeType` lists the places. Without it, the annotation is allowed at all three:

| `nodeType` | Place |
| --- | --- |
| `'prop'` | a field |
| `'interface'` | above `interface` |
| `'type'` | above `type` |

Elsewhere it is an error: `@api.path applies only to interface nodes.`

An [`annotate` block](/packages/typescript/ad-hoc-annotations) follows the same rule: an annotation above the block counts as written on the type that the block names, and one inside it as written on the field.

If only some fields make sense, such as numbers, see [Check Where an Annotation Is Used](./annotation-checks).

## Allow it more than once {#multiple}

The second use at the same place is an error, unless you set `multiple: true`. The value is then a list, also when the annotation is there only once:

```ts
import { AnnotationSpec } from '@atscript/core'

const tag = new AnnotationSpec({
  description: 'A group in the API documentation',
  nodeType: ['interface'],
  multiple: true,
  mergeStrategy: 'append',
  argument: { name: 'name', type: 'string' },
})
```

`@api.tag 'sales'` and `@api.tag 'public'` on one interface give `['sales', 'public']`. `mergeStrategy: 'append'` keeps the values together also when a type is reused: see [What an Annotation Passes On](./annotation-inheritance).

## Describe it

`description` is what the editor shows. Always write one, in Markdown. `annotationExample()` adds an example that looks like those of the built-in annotations. After the description, each parameter is one line of the example:

```ts
import { AnnotationSpec, annotationExample } from '@atscript/core'

const searchable = new AnnotationSpec({
  description: annotationExample(
    'Clients may search in this field.',
    '@api.searchable',
    'customer: string'
  ),
  nodeType: ['prop'],
})
```

An argument can have a `description` too.

## All options

| Option | Default | Meaning |
| --- | --- | --- |
| `description` | none | the text in the editor |
| `argument` | none | one [argument](./annotation-arguments), or a list of them |
| `nodeType` | everywhere | [where it may be written](#nodetype) |
| `defType` | every type | [the types of fields](./annotation-checks#deftype) that it fits |
| `defTypeLiterals` | `false` | with `defType`: [fixed values such as `'open'`](./annotation-checks#deftype) fit too |
| `multiple` | `false` | [more than once at one place](#multiple) |
| `mergeStrategy` | `'replace'` | [which value counts](./annotation-inheritance#mergestrategy) when a reused type has one too: `'replace'` or `'append'` |
| `passedWhenReferred` | `true` | whether [fields that refer to the annotated one](./annotation-inheritance#passedwhenreferred) get it |
| `validate` | none | [a check of your own](./annotation-checks#validate) |
| `modify` | none | [add fields](./annotation-checks#modify) to the annotated type |

## Next steps

- [Annotation Arguments](./annotation-arguments)
- [Check Where an Annotation Is Used](./annotation-checks)
- [Test a Plugin](./testing-plugins)
