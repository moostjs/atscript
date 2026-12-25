# Validator Plugins

A plugin adds a rule that no annotation offers: numbers in steps of 5, a price range whose end is above its start, a field that only some users may set. It is a function that the validator calls for each part of the data.

## A rule with its own annotation

Define the annotation, so that models can use it:

```js
// atscript.config.js
import { AnnotationSpec, defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts()],
  annotations: {
    shop: {
      step: new AnnotationSpec({
        description: 'The number must be a multiple of this one',
        nodeType: ['prop', 'type'],
        defType: ['number'],
        argument: { name: 'size', type: 'number' },
      }),
    },
  },
})
```

```atscript
// src/order-line.as
export interface OrderLine {
    product: string

    @shop.step 5
    quantity: number.int
}
```

Then write the plugin and give it to the validator:

```ts
// src/step-plugin.ts
import type { TValidatorPlugin } from '@atscript/typescript/utils'
import { OrderLine } from './order-line.as'

const step: TValidatorPlugin = (ctx, type, value) => {
  const size = type.metadata.get('shop.step')
  if (size === undefined || typeof value !== 'number' || value % size === 0) {
    return undefined // not our concern: go on with the normal check
  }
  ctx.error(`Must be a multiple of ${size}`, undefined, undefined, {
    code: 'STEP',
    params: { size, actual: value },
  })
  return false
}

const validator = OrderLine.validator({ plugins: [step] })

validator.validate({ product: 'Tea', quantity: 7 }, true) // false
validator.errors
// [{ path: 'quantity', message: 'Must be a multiple of 5', code: 'STEP', params: { size: 5, actual: 7 } }]
```

## What a plugin returns

| Return | Effect |
|---|---|
| `undefined` | the normal check goes on |
| `true` | the value is accepted; its type and rules are not checked |
| `false` | the value is refused |

- A plugin is called for the whole value, then for each field, each item of a list and each alternative of a union. Look at the metadata or at `ctx.path` to find the ones you want.
- It runs **before** the normal check, so `value` can be of any type, and `undefined` for a required field that is missing.
- It is not called for an optional field that is missing or `null`, and not for fields that `partial` or `skipList` leave out.
- With several plugins, the first one that returns `true` or `false` decides.
- `true` for an object accepts everything inside it, unknown fields too.

## What a plugin gets

`(ctx, type, value)`: the context, the type of this part of the model, and the value.

| Member of `ctx` | |
|---|---|
| `path` | the path of the value, `''` for the outermost one |
| `error(message, path?, details?, info?)` | reports an error |
| `validateAnnotatedType(type, value)` | runs the normal check of this value, or a check against another type. Returns `true` or `false`; the errors are reported |
| `context` | the third argument of `validate()` |
| `root` | the type for which the validator was created |
| `opts` | the options of the validator |

## Report your own error

`ctx.error()` takes:

| Argument | Default | Meaning |
|---|---|---|
| `message` | | the text |
| `path` | the path of the value | where the error is shown |
| `details` | none | a list of errors that explain this one |
| `info` | code `CUSTOM` | `{ code, params }`, so that apps can recognize and translate the error |

A [translation](/packages/typescript/i18n) looks for the code of the error, or for its text if you give no code.

Always return `false` after it. If a plugin returns `false` and nothing has reported an error, the result has one error without a path: `Invalid value`, code `CUSTOM`.

## Compare two fields

Such a rule belongs to the object, not to one field. Let the normal check run first, then compare:

```atscript
// src/price-range.as
export interface PriceRange {
    from: number
    to: number
}
```

```ts
// src/range-plugin.ts
import type { TValidatorPlugin } from '@atscript/typescript/utils'
import { PriceRange } from './price-range.as'

const range: TValidatorPlugin = (ctx, type, value) => {
  if (type.type !== PriceRange.type) return undefined
  if (!ctx.validateAnnotatedType(type, value)) return false // errors of the fields
  if (value.from <= value.to) return true
  ctx.error('Must not be less than the start', ctx.path ? `${ctx.path}.to` : 'to')
  return false
}

export const ranges = PriceRange.validator({ plugins: [range] })
```

Compare `type.type`, not `type`: this finds a `PriceRange` also where it is a field of another model, an item of a list or part of a union.

For a form of Atscript UI, such a rule can [stand in the model](https://ui.atscript.dev/forms/validation#compare-two-fields). It runs in the browser only, so the server still needs the plugin.

## Pass a context

The third argument of `validate()` reaches every plugin as `ctx.context`. Use it for what changes from call to call, such as the current user. The validator itself stays the same:

```atscript
// src/product.as
export interface Product {
    name: string

    @meta.sensitive
    purchasePrice?: number
}
```

```ts
// src/product-plugin.ts
import type { TValidatorPlugin } from '@atscript/typescript/utils'
import { Product } from './product.as'

const onlyAdmins: TValidatorPlugin = (ctx, type) => {
  const user = ctx.context as { role: string } | undefined
  if (!type.metadata.get('meta.sensitive') || user?.role === 'admin') return undefined
  ctx.error('Only an admin can set this field')
  return false
}

const validator = Product.validator({ plugins: [onlyAdmins] })
const product = { name: 'Tea', purchasePrice: 3 }

validator.validate(product, true, { role: 'admin' }) // true
validator.validate(product, true, { role: 'clerk' }) // false
```

## Good to know

- With a plugin, a validator does not use its [compiled check](/packages/typescript/compiled-validators). It works, but slower.
- With `unknownProps: 'strip'`, a call of `ctx.validateAnnotatedType()` that returns `false` deletes nothing. You can try several types one after the other.
- A plugin cannot wait: `validate()` is synchronous. Do checks that need a database after it.

## Next steps

- [Custom Annotations](/packages/typescript/custom-annotations): define annotations for your rules
- [Translate Texts](/packages/typescript/i18n): messages for your own codes
- [Validator Reference](/packages/typescript/validation-reference): the other options
