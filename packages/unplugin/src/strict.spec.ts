import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { rolldown } from 'rolldown'
import { afterEach, describe, expect, it, vi } from 'vitest'

import atscript from './adapters/rolldown'

/* `strict`: whether a document with errors fails the build. */

const TS_PLUGIN = path.resolve(__dirname, '../../typescript/src/index.ts')
const dirs: string[] = []

afterEach(() => {
  vi.restoreAllMocks()
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function bundle(broken: string, strict?: boolean) {
  const dir = mkdtempSync(path.join(tmpdir(), 'unplugin-atscript-strict-'))
  dirs.push(dir)
  const files: Record<string, string> = {
    'atscript.config.mjs': `import ts from ${JSON.stringify(pathToFileURL(TS_PLUGIN).href)}\nexport default { plugins: [ts()] }\n`,
    'broken.as': broken,
    'good.as': 'export interface Good {\n  id: string\n}\n',
    'entry.ts':
      "import * as broken from './broken.as'\nimport { Good } from './good.as'\nexport const probe = [broken.Broken, broken.Alias, Good.type.props.has('id')]\n",
  }
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), content)
  }
  const build = await rolldown({
    input: path.join(dir, 'entry.ts'),
    cwd: dir,
    plugins: [atscript({ strict, root: dir })],
    resolve: {
      alias: {
        '@atscript/typescript/utils': createRequire(import.meta.url).resolve(
          '@atscript/typescript/utils'
        ),
      },
    },
  })
  await build.write({ dir: path.join(dir, 'dist'), format: 'esm', entryFileNames: '[name].mjs' })
  await build.close()
  return (await import(pathToFileURL(path.join(dir, 'dist/entry.mjs')).href)) as {
    probe: unknown[]
  }
}

describe('a document with errors', () => {
  const cases: Array<[string, string]> = [
    [
      'an unknown type',
      'export interface Broken {\n  name: strin\n}\nexport type Alias = string\n',
    ],
    [
      'a re-export of an imported type',
      "import { Good } from './good'\nexport annotate Good {}\nexport interface Broken {\n  name: strin\n}\nexport type Alias = string\n",
    ],
    [
      'an override in extends',
      'interface Base {\n  a: string\n}\nexport interface Broken extends Base {\n  a: number\n}\nexport type Alias = string\n',
    ],
  ]

  it.each(cases)('fails the build: %s', async (_, broken) => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    await expect(bundle(broken)).rejects.toThrow()
  })

  it.each(cases)('with strict: false is logged, and the rest is built: %s', async (_, broken) => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const { probe } = await bundle(broken, false)
    expect(probe).toEqual([undefined, undefined, true])
    expect(log).toHaveBeenCalled()
  })
})
