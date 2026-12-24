import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { rolldown } from 'rolldown'
import { dts } from 'rolldown-plugin-dts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import atscript from './adapters/rolldown'
import { unpluginFactory } from './index'

// Regression: declaration bundlers (rolldown-plugin-dts / tsdown) resolve the
// imports of generated .d.ts modules through the same plugin container. Serving
// the JS render there bound re-exported .as symbols to a JS chunk, shipping
// them untyped (e.g. `import { t as AsWfStateRecord } from "./chunk.mjs"`).

describe('dts bundling of .as re-exports', () => {
  let dir: string
  const cwd = process.cwd()

  beforeAll(() => {
    // A directory whose ancestry contains NO atscript.config.* file.
    dir = mkdtempSync(path.join(tmpdir(), 'unplugin-atscript-dts-'))
    process.chdir(dir)
    writeFileSync(
      path.join(dir, 'user.as'),
      'export interface User {\n  id: string\n  name: string\n}\n'
    )
    writeFileSync(path.join(dir, 'index.ts'), "export { User } from './user.as'\n")
  })

  afterAll(() => {
    process.chdir(cwd)
    rmSync(dir, { recursive: true, force: true })
  })

  it('resolves .as imports to .as.d.ts ids only for declaration importers', async () => {
    const plugin = unpluginFactory(undefined, {} as never)
    // (async: a `.as` import waits for the build's start, see `buildStart`)
    const resolveId = plugin.resolveId as (id: string, importer?: string) => Promise<unknown>
    expect(await resolveId.call(plugin, './user.as', path.join(dir, 'index.d.ts'))).toBe(
      path.join(dir, 'user.as.d.ts')
    )
    expect(await resolveId.call(plugin, './user.as', path.join(dir, 'index.d.mts'))).toBe(
      path.join(dir, 'user.as.d.ts')
    )
    expect(await resolveId.call(plugin, './user.as', path.join(dir, 'index.ts'))).toBe(
      path.join(dir, 'user.as')
    )
  })

  it('serves a fresh dts render for .as.d.ts ids', async () => {
    const plugin = unpluginFactory(undefined, {} as never)
    const load = plugin.load as (id: string) => Promise<{ code: string; moduleType?: string }>
    const result = await load.call({ addWatchFile: () => {} }, path.join(dir, 'user.as.d.ts'))
    expect(result.code).toContain('export declare class User')
    expect(result.moduleType).toBeUndefined()
  })

  it('bundles the declaration instead of a type-import against the JS chunk', async () => {
    const bundle = await rolldown({
      input: [path.join(dir, 'index.ts')],
      plugins: [atscript(), dts({ oxc: true })],
    })
    const { output } = await bundle.generate({ format: 'es' })

    const dtsCode = output
      .filter(c => c.type === 'chunk' && c.fileName.endsWith('.d.ts'))
      .map(c => (c as { code: string }).code)
      .join('\n')
    // The bundler re-renders `export declare class User` as a declaration plus
    // a separate `export { User }` statement.
    expect(dtsCode).toContain('declare class User')
    expect(dtsCode).toContain('id: string')
    expect(dtsCode).toMatch(/export\s*\{[^}]*\bUser\b[^}]*\}/)
    // The original symptom: a type-position import against an untyped JS chunk.
    expect(dtsCode).not.toMatch(/from\s*["'][^"']*\.[cm]?js["']/)

    const jsCode = output
      .filter(c => c.type === 'chunk' && !c.fileName.endsWith('.d.ts'))
      .map(c => (c as { code: string }).code)
      .join('\n')
    expect(jsCode).toContain('User')
  })

  it('follows the `./x.as.js` imports a `moduleExtension` gives', async () => {
    // (inside the package: the config imports `@atscript/typescript`)
    const project = mkdtempSync(path.join(__dirname, '../test/.tmp-dts-'))
    try {
      for (const [name, content] of Object.entries({
        'atscript.config.mjs':
          "import { tsPlugin } from '@atscript/typescript'\n" +
          "export default { plugins: [tsPlugin({ moduleExtension: '.as.js' })] }\n",
        'user.as': 'export interface User {\n  id: string\n}\n',
        'order.as': "import { User } from './user'\nexport interface Order {\n  buyer: User\n}\n",
        'index.ts': "export { Order } from './order.as'\n",
      })) {
        writeFileSync(path.join(project, name), content)
      }
      const bundle = await rolldown({
        input: [path.join(project, 'index.ts')],
        plugins: [atscript({ root: project }), dts({ oxc: true, emitDtsOnly: true })],
      })
      const { output } = await bundle.generate({ format: 'es' })
      const code = output.map(c => (c as { code?: string }).code ?? '').join('\n')
      expect(code).toContain('declare class Order')
      expect(code).toContain('declare class User')
      expect(code).not.toContain('.as.js')
    } finally {
      rmSync(project, { recursive: true, force: true })
    }
  })

  it('leaves a `./x.as.js` without a source to the bundler', async () => {
    const plugin = unpluginFactory(undefined, {} as never)
    const resolveId = plugin.resolveId as (id: string, importer?: string) => unknown
    const importer = path.join(dir, 'index.d.ts')
    expect(await resolveId.call(plugin, './missing.as.js', importer)).toBeUndefined()
  })
})
