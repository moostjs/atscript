import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import type { Plugin } from 'rolldown'
import { rolldown } from 'rolldown'
import { afterEach, describe, expect, it } from 'vitest'

import atscript from './adapters/rolldown'
import { unpluginFactory } from './index'

/*
 * The hooks of the config's plugins in a bundler: `resolve` (aliases), `load` (virtual and
 * preprocessed documents), `onDocument` after an edit; and `.as` imports by absolute path.
 */

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** A project whose config has one plugin with `hooks` (source text) besides the TypeScript one. */
function project(files: Record<string, string>, hooks = ''): string {
  const dir = mkdtempSync(path.join(__dirname, '../test/.tmp-config-plugins-'))
  dirs.push(dir)
  const config = `import { tsPlugin } from '@atscript/typescript'
const dir = ${JSON.stringify(dir)}
export default { plugins: [tsPlugin(), { name: 'test', ${hooks} }] }
`
  for (const [name, content] of Object.entries({ ...files, 'atscript.config.mjs': config })) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    writeFileSync(path.join(dir, name), content)
  }
  return dir
}

/** Bundles `<dir>/main.js` and returns its exports' prop names. */
async function bundle(
  dir: string,
  options: { plugins?: Plugin[]; alias?: Record<string, string> }
) {
  const build = await rolldown({
    input: path.join(dir, 'main.js'),
    external: [/^@atscript\//],
    resolve: { alias: options.alias },
    plugins: [...(options.plugins ?? []), atscript({ root: dir })],
  })
  const file = path.join(dir, 'out.mjs')
  await build.write({ file })
  const out = (await import(/* @vite-ignore */ file)) as Record<
    string,
    { type: { props: Map<string, { type: { props?: Map<string, unknown> } }> } }
  >
  return Object.fromEntries(
    Object.entries(out).map(([name, type]) => [
      name,
      [...type.type.props].map(([prop, t]) =>
        t.type.props ? `${prop}:${[...t.type.props.keys()].join('+')}` : prop
      ),
    ])
  )
}

const USER = 'export interface User {\n  name: string\n}\n'
const ORDER = (from: string) =>
  `import { User } from '${from}'\nexport interface Order {\n  by: User\n}\n`

describe('the `resolve` and `load` hooks of the config plugins', () => {
  it('an alias the bundler has too', async () => {
    const dir = project(
      {
        'main.js': "export { Order } from './src/order.as'\n",
        'src/order.as': ORDER('@models/user'),
        'src/models/user.as': USER,
      },
      "resolve: id => (id.startsWith('@models/') ? id.replace('@models/', dir + '/src/models/') : undefined)"
    )
    expect(await bundle(dir, { alias: { '@models': path.join(dir, 'src/models') } })).toEqual({
      Order: ['by:name'],
    })
  })

  it('a virtual document and a preprocessed one', async () => {
    const dir = project(
      {
        'main.js': "export { Order } from './order.as'\nexport { User } from './virtual-user.as'\n",
        'order.as': ORDER('./virtual-user').replace('by', '__FIELD__'),
      },
      `async load(id) {
        if (id.endsWith('virtual-user.as')) return ${JSON.stringify(USER)}
        const { readFileSync } = await import('node:fs')
        return readFileSync(new URL(id), 'utf8').replace('__FIELD__', 'field')
      }`
    )
    expect(await bundle(dir, {})).toEqual({ Order: ['field:name'], User: ['name'] })
  })
})

describe('a `.as` import by absolute path', () => {
  const files = { 'src/lib/user.as': USER }

  it('written so, and by an alias plugin', async () => {
    const dir = project({ ...files })
    const user = path.join(dir, 'src/lib/user.as')
    writeFileSync(
      path.join(dir, 'main.js'),
      `export { User } from ${JSON.stringify(user)}\nexport { User as Aliased } from '@/lib/user.as'\n`
    )
    // (as `@rollup/plugin-alias` does)
    const alias: Plugin = {
      name: 'alias',
      resolveId(id, importer) {
        return id.startsWith('@/')
          ? this.resolve(path.join(dir, 'src', id.slice(2)), importer, { skipSelf: true })
          : undefined
      },
    }
    expect(await bundle(dir, { plugins: [alias] })).toEqual({ User: ['name'], Aliased: ['name'] })
  })

  it('the declaration of a declaration importer', async () => {
    const plugin = unpluginFactory(undefined, {} as never)
    const resolveId = plugin.resolveId as (id: string, importer?: string) => Promise<unknown>
    expect(await resolveId.call(plugin, '/x/user.as', '/y/index.js')).toBe('/x/user.as')
    expect(await resolveId.call(plugin, '/x/user.as', '/y/index.d.ts')).toBe('/x/user.as.d.ts')
    expect(await resolveId.call(plugin, 'lib/user.as', '/y/index.js')).toBeNull()
  })
})

describe('the `onDocument` hook of the config plugins', () => {
  it('runs again when an edited file is loaded', async () => {
    const dir = project(
      { 'user.as': USER },
      `onDocument(doc) {
        for (const node of doc.nodes) {
          node.getDefinition().addVirtualProp({ name: 'fullName', type: 'string' })
        }
      }`
    )
    const plugin = unpluginFactory({ root: dir }, {} as never)
    const file = path.join(dir, 'user.as')
    const load = async () => {
      const hook = plugin.load as (id: string) => Promise<{ code: string }>
      const { code } = await hook.call({ addWatchFile: () => undefined }, file)
      return [...code.matchAll(/"(name|age|fullName)"/g)].map(m => m[1])
    }
    expect(await load()).toEqual(['name', 'fullName'])
    writeFileSync(file, USER.replace('name: string', 'name: string\n  age: number'))
    expect(await load()).toEqual(['name', 'age', 'fullName'])
    expect(await load()).toEqual(['name', 'age', 'fullName'])
  })
})
