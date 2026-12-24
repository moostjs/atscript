# Test a Plugin

`build()` from `@atscript/core` runs a plugin over real `.as` files, without the command line and without writing anything. This is enough to test all of its hooks. The examples use [Vitest](https://vitest.dev):

```bash
npm install -D vitest @atscript/core
```

## Test the output

The plugin is the `dictionaryPlugin` of [Write a Code Generator](./code-generation). Write a small model, build it, and compare the file with a saved one:

```atscript
// test/fixtures/order.as
export interface Order {
    @meta.label 'Number'
    id: number.int

    note?: string
}
```

```ts
// test/dictionary.spec.ts
import { join } from 'node:path'
import { build } from '@atscript/core'
import { expect, it } from 'vitest'
import { dictionaryPlugin } from '../plugins/dictionary'

const rootDir = join(import.meta.dirname, 'fixtures')

it('writes a table of fields', async () => {
  const project = await build({
    rootDir,
    entries: ['order.as'],
    plugins: [dictionaryPlugin()],
  })

  const files = await project.generate({ format: 'markdown' })

  expect(files.map(file => file.fileName)).toEqual(['order.as.md'])
  await expect(files[0].content).toMatchFileSnapshot('snapshots/order.md')
})
```

- `build()` takes the same options as the config file, so a test can also declare `annotations` that its models use.
- `entries` are the files to build, relative to `rootDir`. Without it, every `.as` file below `rootDir` is built.
- `generate()` calls `render()` for each file and then `buildEnd()`, so files that `buildEnd()` adds are in the list too.
- The first run writes the snapshot. Read it once, and commit it. After a change that you want, run `npx vitest run -u`.

Give every kind of type a line in the test model: optional, `| null`, a union of texts, an array, an inline object, a tuple, `extends`, `A & B`, a path such as `Order.id`, a dynamic key, a phantom type, an import, and an `annotate` block with and without `as`. These are the places where generators go wrong.

## Test the errors

`diagnostics()` gives the messages of each file, by the id of the file. Here is a wrong use of the annotation `@api.deprecated` from [Plugin Development](./):

```ts
// test/api.spec.ts
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from '@atscript/core'
import { expect, it } from 'vitest'
import { apiPlugin } from '../plugins/api'

async function errorsOf(source: string) {
  const rootDir = mkdtempSync(join(tmpdir(), 'plugin-'))
  writeFileSync(join(rootDir, 'model.as'), source)
  const project = await build({ rootDir, plugins: [apiPlugin()] })
  const messages = [...(await project.diagnostics()).values()].flat()
  return messages.filter(m => m.severity === 1).map(m => m.message)
}

it('takes a text on a field', async () => {
  const errors = await errorsOf(`
    export interface Order {
      @api.deprecated 'Use discounts'
      coupon: string
    }`)
  expect(errors).toEqual([])
})

it('refuses an interface', async () => {
  const errors = await errorsOf(`
    @api.deprecated 'Use Invoice'
    export interface Order { id: string }`)
  expect(errors).toEqual(['@api.deprecated applies only to prop nodes.'])
})
```

- `severity` is 1 for an error, 2 for a warning, 3 for an info, 4 for a hint.
- A test without errors also proves that the plugin added the annotation: an unknown annotation or primitive is an error, as long as `unknownAnnotation` is not set to `'warn'` or `'allow'`.

## Test with real data

For an annotation or a primitive that changes how data is checked, test the type that comes out. `prepareFixtures()` of `@atscript/typescript` (install it too) compiles the files, and the test imports them:

```ts
// test/geo.spec.ts
import { join } from 'node:path'
import { prepareFixtures } from '@atscript/typescript/test-utils'
import { beforeAll, expect, it } from 'vitest'
import { geoPlugin } from '../plugins/geo'

beforeAll(() =>
  prepareFixtures({
    rootDir: join(import.meta.dirname, 'fixtures'),
    entries: ['place.as'],
    plugins: [geoPlugin()],
  })
)

it('refuses a latitude above 90', async () => {
  const { Place } = await import('./fixtures/place.as.js')
  expect(Place.validator().validate({ latitude: 52.1 }, true)).toBe(true)
  expect(Place.validator().validate({ latitude: 91 }, true)).toBe(false)
})
```

```atscript
// test/fixtures/place.as
export interface Place {
    latitude: geo.latitude
}
```

It writes `.as.js` and `.as.d.ts` next to the fixture. Add both to `.gitignore`. More in [Test with `.as` Files](/packages/typescript/testing-fixtures).

## Test generated models

`build()` calls `buildStart()` before it looks for files. So a plugin that [writes `.as` files](./generate-models) is tested with a folder that holds only the source:

```ts
// test/schema.spec.ts
import { mkdtempSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from '@atscript/core'
import { expect, it } from 'vitest'
import { schemaPlugin } from '../plugins/schema'

it('compiles the generated models', async () => {
  const rootDir = mkdtempSync(join(tmpdir(), 'schema-'))
  writeFileSync(join(rootDir, 'api.json'), '{ "User": { "name": "string" } }')
  const run = () =>
    build({ rootDir, plugins: [schemaPlugin({ source: 'api.json', output: 'api.as' })] })

  const project = await run()
  const doc = project.getDoc(pathToFileURL(join(rootDir, 'api.as')).href)!
  expect([...doc.exports.keys()]).toEqual(['User'])
  expect((await project.diagnostics()).get(doc.id)).toEqual([])

  const written = statSync(join(rootDir, 'api.as')).mtimeMs
  await run()
  expect(statSync(join(rootDir, 'api.as')).mtimeMs).toBe(written)
})
```

The last three lines check that a second build leaves the file alone. Otherwise a bundler in watch mode never stops rebuilding.

## Next steps

- [Use and Publish a Plugin](./tooling-integration)
- [Plugin Hooks](./plugin-hooks)
