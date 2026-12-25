# Custom Primitives

A primitive is a built-in type such as `string` or `number.int`. With your own, such as `geo.latitude`, you give a name to a type together with its rules, and use it in every model. It behaves like the built-in ones: the editor completes it, the validator checks it, and TypeScript sees the plain type below it.

```ts
// plugins/geo.ts
import { createAtscriptPlugin } from '@atscript/core'

export const geoPlugin = () =>
  createAtscriptPlugin({
    name: 'geo',
    config: () => ({
      primitives: {
        geo: {
          isContainer: true,
          documentation: 'Places on a map',
          extensions: {
            latitude: {
              type: 'number',
              documentation: 'Degrees north, from -90 to 90',
              annotations: { 'expect.min': -90, 'expect.max': 90 },
            },
            longitude: {
              type: 'number',
              documentation: 'Degrees east, from -180 to 180',
              annotations: { 'expect.min': -180, 'expect.max': 180 },
            },
          },
        },
      },
    }),
  })
```

```atscript
// src/shop.as
export interface Shop {
    name: string
    latitude: geo.latitude
    longitude: geo.longitude
}
```

```ts
// src/check.ts
import { Shop } from './shop.as.js'

const validator = Shop.validator()
validator.validate({ name: 'Center', latitude: 52.4, longitude: 4.9 }, true) // true
validator.validate({ name: 'Center', latitude: 152.4, longitude: 4.9 }, true) // false
```

Add the plugin to the config, as in [A first plugin](./#a-first-plugin). For a single app you need no plugin: put the same `primitives` into the [config file](/packages/typescript/custom-primitives).

If you only want a name for a rule in one project, you need no primitive either. An alias in a model does it: `type Latitude = number` with `@expect.min -90` above it.

## All options

| Option | Meaning |
| --- | --- |
| `type` | the [type of the value](#types) |
| `documentation` | shown in the editor, Markdown |
| `annotations` | [annotations](#annotations) that every field of this type gets |
| `extensions` | [names below this one](#extensions), after a dot |
| `isContainer` | `true`: only a name for the ones below. `x: geo` is an error |
| `tags` | [words](#tags) by which code finds the type |

## Rules for the value: `annotations` {#annotations}

The keys are names of annotations without the `@`, built-in ones or your own. How the value is written depends on the arguments of the annotation:

| Annotation in a model | In `annotations` |
| --- | --- |
| `@expect.int` | `'expect.int': true` |
| `@expect.min 0` | `'expect.min': 0` |
| `@expect.min 0, 'Too small'` | `'expect.min': { minValue: 0, message: 'Too small' }` |
| `@expect.pattern` twice | `'expect.pattern': [{ pattern: '[0-9]' }, { pattern: '[A-Z]' }]` |

- The keys of an object are the names of the arguments. The [Annotations Reference](/packages/typescript/annotations-reference) has them.
- `pattern` is a text, not a JavaScript expression: `'^[A-Z]+$'`, with flags in `flags: 'i'`.
- Two patterns mean that the value has to match **both**. For "this or that", write one pattern: `'^(?:[0-9]{5}|[A-Z]{2})$'`.
- Leave out an annotation that you do not want. `'expect.int': false` does not switch it off, it sets it.

A field may add its own on top: `@expect.max 60` above a `geo.latitude` replaces the 90.

## Names below a name: `extensions` {#extensions}

An extension takes over everything from the type that it stands under, and may change it:

```ts
import { createAtscriptPlugin } from '@atscript/core'

export const shopPlugin = () =>
  createAtscriptPlugin({
    name: 'shop',
    config: () => ({
      primitives: {
        code: {
          type: 'string',
          documentation: 'A short code',
          annotations: { 'expect.minLength': 1, 'expect.maxLength': 20 },
          extensions: {
            country: {
              documentation: 'Two capital letters',
              annotations: { 'expect.pattern': { pattern: '^[A-Z]{2}$', message: 'Unknown country' } },
            },
            voucher: { annotations: { 'expect.maxLength': 8 } },
          },
        },
      },
    }),
  })
```

| Type | Rules |
| --- | --- |
| `code` | 1 to 20 characters |
| `code.country` | 1 to 20 characters, and the pattern |
| `code.voucher` | 1 to 8 characters |

`type` and `documentation` count as given unless the extension has its own. `annotations` are put together, and for the same name the one of the extension wins. `tags` are put together too. `isContainer` is not taken over.

Extensions can have extensions, as in `number.int.positive`. You can also add one to a built-in type: `primitives: { string: { extensions: { slug: { … } } } }` gives `string.slug`.

## The type of the value: `type` {#types}

| `type` | In TypeScript |
| --- | --- |
| `'string'`, `'number'`, `'boolean'` | the same |
| `'decimal'`, `'long'` | [exact numbers](/packages/typescript/exact-numbers), kept as text |
| `'null'`, `'void'` | `null`, `undefined` |
| `'any'` | `unknown`: every value is right |
| `'phantom'` | nothing, see [below](#phantom-primitives) |
| `{ kind: 'array', of: 'number' }` | `number[]` |
| `{ kind: 'tuple', items: ['number', 'number'] }` | `[number, number]` |
| `{ kind: 'union', items: ['string', 'number'] }` | `string \| number` |
| `{ kind: 'intersection', items: [a, b] }` | `a & b` |
| `{ kind: 'object', props: { … }, propsPatterns: {} }` | an object with these properties |

They can be put into each other. A point in GeoJSON:

```ts
import { createAtscriptPlugin } from '@atscript/core'

export const geoJsonPlugin = () =>
  createAtscriptPlugin({
    name: 'geojson',
    config: () => ({
      primitives: {
        geojson: {
          isContainer: true,
          extensions: {
            point: {
              documentation: 'A point: longitude first, then latitude',
              type: {
                kind: 'object',
                props: {
                  type: 'string',
                  coordinates: { kind: 'tuple', items: ['number', 'number'] },
                  label: { kind: 'final', value: 'string', optional: true },
                },
                propsPatterns: {},
              },
            },
          },
        },
      },
    }),
  })
```

`{ kind: 'final', value: 'string', optional: true }` makes a property of such an object optional. The primitive itself cannot be optional: it says what a value is, and the field says whether it may be missing, `place?: geojson.point`.

If the parts need labels, annotations or names of their own, write an interface in an `.as` file instead.

## Find a type at runtime: `tags` {#tags}

Two primitives can have the same type below, `number`, and still mean different things. Code tells them apart by their tags. The name of a primitive is a tag of it, and so are the names above it:

```ts
// src/tags.ts
import { Shop } from './shop.as.js'

for (const [name, field] of Shop.type.props) {
  if (field.type.kind === '' && field.type.tags.has('geo')) {
    console.log(name) // latitude, longitude
  }
}
```

The tags of `geo.latitude` are `latitude` and `geo`. Use `tags` for more words, for example `tags: ['angle']` on both, so that one test finds them.

`atscript.d.ts` has a list of all tags, so TypeScript reports a misspelled one. Run `npx asc -f dts` after a change.

## Fields without data: `phantom` {#phantom-primitives}

Sometimes a model should list something that is not data, such as a heading or a button in a form. A primitive with the type `'phantom'` does that:

```ts
import { createAtscriptPlugin } from '@atscript/core'

export const formPlugin = () =>
  createAtscriptPlugin({
    name: 'form',
    config: () => ({
      primitives: {
        form: {
          type: 'phantom',
          isContainer: true,
          documentation: 'Parts of a form that hold no data',
          extensions: {
            text: { documentation: 'A paragraph' },
            button: { documentation: 'A button' },
          },
        },
      },
    }),
  })
```

```atscript
export interface SignUp {
    email: string.email

    @meta.label 'You agree to our terms.'
    terms: form.text

    @meta.label 'Create account'
    submit: form.button
}
```

- The TypeScript type `SignUp` has only `email`.
- The validator does not ask for `terms` and `submit`. If the data has such a key, it is an [unknown property](/packages/typescript/validation#allow-or-remove-extra-fields).
- `SignUp.type.props` has all three, in this order and with their annotations. So the code that draws the form can put the text and the button in their place.

In a code generator you leave these fields out of the data type yourself: `isPhantomNode(doc, type)` finds them. See [Write a Code Generator](./code-generation).

Atscript UI brings [such primitives](https://ui.atscript.dev/forms/field-types#fields-without-data) for its forms.

## Next steps

- [Custom Annotations](./annotation-system)
- [Test a Plugin](./testing-plugins#test-with-real-data): test the rules with data
- [Primitives](/packages/typescript/primitives) that are built in
