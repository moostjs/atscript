# Custom Primitives

A rule that many models need can get a name of its own, such as `string.slug` or `number.percentage`. You define it in `atscript.config.js`. It then works like the built-in `string.email`: the editor completes it, the validator checks it, and TypeScript sees a `string` or a `number`.

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
  primitives: {
    string: {
      extensions: {
        slug: {
          documentation: 'A part of an address: small letters, digits and hyphens',
          annotations: {
            'expect.pattern': { pattern: '^[a-z0-9-]+$', message: 'Only a-z, 0-9 and -' },
            'expect.maxLength': 80,
          },
        },
      },
    },
    number: {
      extensions: {
        percentage: {
          documentation: 'From 0 to 100',
          annotations: { 'expect.min': 0, 'expect.max': 100 },
        },
      },
    },
  },
})
```

```atscript
// src/page.as
export interface Page {
    slug: string.slug
    progress: number.percentage
}
```

```ts
// src/check-page.ts
import { Page } from './page.as'

const validator = Page.validator()

validator.validate({ slug: 'about-us', progress: 40 }, true) // true
validator.validate({ slug: 'About us', progress: 40 }, true) // false
validator.errors // [{ path: 'slug', message: 'Only a-z, 0-9 and -', … }]
```

Run `npx asc -f dts` after each change of the configuration, so that TypeScript knows the new names.

::: tip Do you need a primitive?
For one project, a named type is often enough: `type Slug = string` with `@expect.pattern` above it. A primitive needs no import, and it leaves its name in the `tags` of the field, so your code can find all slugs.
:::

## What you can define

| Option | Meaning |
|---|---|
| `type` | the type of the value: `'string'`, `'number'`, `'boolean'`, `'decimal'`, `'long'`, `'any'` (accepts every value) or `'phantom'` (holds no data) |
| `documentation` | the text that the editor shows |
| `annotations` | the rules and other annotations that every field gets |
| `extensions` | more names below this one, after a dot |
| `isContainer` | `true`: only a group for the names below it. It cannot be a type itself |
| `tags` | more words by which your code finds the type |

An extension takes over the type, text, rules and tags of the name above it, as `slug` does from `string`. So it lists only what is different. A rule with the same name replaces the one from above.

`expect.min` takes a number. Annotations with several arguments, such as `expect.pattern`, take an object with the names of the arguments, which are in the [Annotations Reference](/packages/typescript/annotations-reference).

## A group of your own

You can also start with a new name. `isContainer` makes sure that nobody writes `x: geo`:

```js
primitives: {
  geo: {
    isContainer: true,
    extensions: {
      latitude: { type: 'number', annotations: { 'expect.min': -90, 'expect.max': 90 } },
      longitude: { type: 'number', annotations: { 'expect.min': -180, 'expect.max': 180 } },
    },
  },
}
```

In a model you write `latitude: geo.latitude`.

Objects, lists and fields without data are possible too: see [Custom Primitives](/plugin-development/primitives-type-tags) in Plugin Development. There you also find how to use the same primitives in several projects.

## Next steps

- [Primitives](/packages/typescript/primitives): the ones that are built in
- [Custom Annotations](/packages/typescript/custom-annotations)
- [Validation Rules](/packages/typescript/validation-rules)
