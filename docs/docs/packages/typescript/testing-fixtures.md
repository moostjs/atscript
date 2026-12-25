# Test with `.as` Files

If your tests use the models of your app, you need nothing special. With Vitest, add the [Atscript plugin](/packages/typescript/build-setup) to `vite.config.js` or `vitest.config.js`, and import `./order.as` as in your app.

This page is about models that exist only for tests, for example with annotations that your app does not use, or because you write an Atscript plugin yourself. `prepareFixtures()` compiles them when the tests start.

```text
test/
  fixtures/
    order.as
  order.spec.ts
```

```atscript
// test/fixtures/order.as
export interface Order {
    @expect.min 1
    quantity: number.int
}
```

```ts
// test/order.spec.ts
import path from 'node:path'
import { prepareFixtures } from '@atscript/typescript/test-utils'
import { beforeAll, expect, it } from 'vitest'

const fixtures = path.join(import.meta.dirname, 'fixtures')

beforeAll(() => prepareFixtures({ rootDir: fixtures }))

it('refuses an empty order', async () => {
  const { Order } = await import('./fixtures/order.as.js')
  expect(Order.validator().validate({ quantity: 0 }, true)).toBe(false)
})
```

Import the model inside the test, with `await import()`. An `import` at the top of the file would run before `beforeAll()`, when `order.as.js` does not exist yet. The generated files are written next to the `.as` files.

## Options

| Option | Default | Meaning |
|---|---|---|
| `rootDir` | required | the folder with the models, as an absolute path |
| `entries` | none | only these files, for example `['order.as']`. If you set it, `include` is not used |
| `include` | `['**/*.as']` | patterns for the files to compile |
| `plugins` | `[]` | more plugins, for example `dbPlugin()` of [Atscript DB](https://db.atscript.dev/guide/setup), from `@atscript/db/plugin`. The TypeScript plugin is always there, so do not add it |
| `tsPluginOptions` | none | the [options of the TypeScript plugin](/packages/typescript/plugin-options), for example `{ jsonSchema: 'lazy' }` |
| `formats` | `['js', 'dts']` | what to write |

Your `atscript.config.js` is not read. The tests get exactly the plugins that you name here.

## If a model has an error

`prepareFixtures()` fails with the message of the first error, and the tests do not run. With `formats: ['dts']` it does not report errors, so keep `'js'` in the list.

## Models that import each other

If one fixture imports another one, tell the generated code to use the real file names:

```ts
// test/setup.ts
import path from 'node:path'
import { prepareFixtures } from '@atscript/typescript/test-utils'

await prepareFixtures({
  rootDir: path.join(import.meta.dirname, 'fixtures'),
  tsPluginOptions: { moduleExtension: '.as.js' },
})
```

## Keep fixtures and app apart

- **Do not commit the generated files.** Put `*.as.js`, `*.as.d.ts` and `atscript.d.ts` into `.gitignore`. `prepareFixtures()` writes a file only if its content has changed.
- **Leave the fixtures out of the normal build.** If your `rootDir` contains tests, add their folder to [`exclude`](/packages/typescript/configuration#options), or `asc` compiles them too:

```js
// atscript.config.js
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  exclude: ['**/node_modules/**', '**/test/**'],
  plugins: [ts()],
})
```

## Next steps

- [Set Up Your Bundler](/packages/typescript/build-setup): use the models of your app in Vitest
- [Test a Plugin](/plugin-development/testing-plugins): tests for a plugin of your own
