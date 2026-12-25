# Custom Annotations

If the built-in annotations cannot say what you need, define your own. You do it once in `atscript.config.js`. Then the compiler checks every use, the editor completes it, and your code can read the value.

Here, a table in an admin page needs to know which columns to hide and how wide they are. (The tables of Atscript UI [have such annotations already](https://ui.atscript.dev/tables/annotations).)

```js
// atscript.config.js
import { AnnotationSpec, defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
  annotations: {
    grid: {
      hidden: new AnnotationSpec({
        description: 'Do not show this column',
        nodeType: ['prop'],
      }),
      width: new AnnotationSpec({
        description: 'Width of the column in pixels',
        nodeType: ['prop'],
        argument: { name: 'pixels', type: 'number' },
      }),
      tag: new AnnotationSpec({
        description: 'A word to find the column by',
        nodeType: ['prop'],
        multiple: true,
        argument: { name: 'word', type: 'string' },
      }),
    },
  },
})
```

The place in the object is the name: `annotations.grid.width` is `@grid.width`.

```atscript
// src/user.as
export interface User {
    @grid.hidden
    id: string

    @grid.width 200
    @grid.tag 'person'
    @grid.tag 'contact'
    name: string
}
```

```ts
// src/columns.ts
import { User } from './user.as'

const name = User.type.props.get('name')

name?.metadata.get('grid.width') // 200
name?.metadata.get('grid.tag') // ['person', 'contact']
User.type.props.get('id')?.metadata.get('grid.hidden') // true
```

Run `npx asc -f dts` after each change of the configuration. It tells TypeScript the new names and the types of their values.

## The options you need most

| Option | Meaning |
|---|---|
| `description` | the text that the editor shows |
| `nodeType` | where it may stand: `'prop'` (a field), `'type'`, `'interface'`. Without it, everywhere |
| `argument` | `{ name, type }`, with `optional: true` if it may be missing. A list of them for several arguments; `get()` then returns an object |
| `defType` | for which types of fields, such as `['string', 'number']` |
| `multiple` | `true`: it may stand several times, and `get()` returns a list |
| `mergeStrategy` | what happens if a field and its type both have it: with `'replace'`, the default, the field wins; with `'append'` the list has the values of both. `'append'` needs `multiple: true` |
| `passedWhenReferred` | `false`: it is [not passed on](/packages/typescript/annotations#not-passed-on) to fields that use the type |

All options, such as a check of your own, are in [Plugin Development](/plugin-development/annotation-system#all-options), and the types of arguments in [Annotation Arguments](/plugin-development/annotation-arguments). There you also find how to use the same annotations in several projects.

## Annotations without a definition {#unknown}

An annotation that nobody defined is an error. To try something out, you can allow it:

```js
export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
  unknownAnnotation: 'allow', // or 'warn'. The default is 'error'
})
```

::: warning Only the first argument is kept
`@grid.size 200, 40` then gives `[200]`: a list, and without the 40. A name such as `User.email` becomes the text `'User.email'`. Nobody warns you. A misspelled annotation is not reported either. Define the annotation before you rely on it.
:::

## Next steps

- [Read Metadata](/packages/typescript/metadata-export): use the values in your code
- [Custom Primitives](/packages/typescript/custom-primitives): a type with rules of its own
- [Annotate a Type from Another File](/packages/typescript/ad-hoc-annotations)
