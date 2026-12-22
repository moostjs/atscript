import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { pathToFileURL } from 'url'

import { afterEach, describe, expect, it } from 'vitest'

import { build } from '../build'
import type { TAtscriptPlugin } from '../plugin'

/* `resolve()` and `load()` of a plugin: import aliases, virtual documents. */

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function project(
  files: Record<string, string>,
  plugin: (dir: string) => Partial<TAtscriptPlugin>
) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-plugin-resolve-'))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    writeFileSync(path.join(dir, name), content)
  }
  const id = (name: string) => pathToFileURL(path.join(dir, name)).href
  const repo = await build({
    rootDir: dir,
    entries: ['main.as'],
    plugins: [{ name: 'test', ...plugin(dir) }],
  })
  const messages = [...(await repo.diagnostics()).values()].flat().map(m => m.message)
  return { doc: repo.getDoc(id('main.as'))!, messages, id }
}

const user = 'export interface User { name: string }\n'
const main = (from: string) => `import { User } from '${from}'\nexport interface M { u: User }\n`

describe('a plugin resolving import specifiers', () => {
  it.each(['@models/user', '@models/user.as'])('an alias: %s', async from => {
    const { doc, messages, id } = await project(
      { 'src/models/user.as': user, 'main.as': main(from) },
      dir => ({
        resolve: spec =>
          spec.startsWith('@models/') ? spec.replace('@models/', `${dir}/src/models/`) : undefined,
      })
    )
    expect(messages).toEqual([])
    expect([...doc.dependencies].map(d => d.id)).toEqual([id('src/models/user.as')])
    expect(doc.getToDefinitionAt(0, 10)?.[0].targetUri).toBe(id('src/models/user.as'))
  })

  it('a virtual module: its content from `load`, no file on disk', async () => {
    const { doc, messages, id } = await project(
      { 'main.as': main('virtual:generated-types') },
      dir => ({
        resolve: spec =>
          spec.includes('virtual:generated-types') ? `${dir}/generated-types.as` : undefined,
        load: at => (at.endsWith('generated-types.as') ? user : undefined),
      })
    )
    expect(messages).toEqual([])
    expect([...doc.dependencies].map(d => d.id)).toEqual([id('generated-types.as')])
  })

  it('a file URL, and another package specifier', async () => {
    const files = {
      'src/user.as': user,
      'node_modules/lib/package.json': '{ "name": "lib" }',
      'node_modules/lib/user.as': user,
    }
    const url = await project({ ...files, 'main.as': main('app:user') }, dir => ({
      resolve: spec => (spec === 'app:user' ? pathToFileURL(`${dir}/src/user.as`).href : undefined),
    }))
    expect(url.messages).toEqual([])
    const bare = await project({ ...files, 'main.as': main('old-lib/user') }, () => ({
      resolve: spec => (spec === 'old-lib/user' ? 'lib/user' : undefined),
    }))
    expect(bare.messages).toEqual([])
    expect([...bare.doc.dependencies][0].id).toMatch(/node_modules\/lib\/user\.as$/u)
  })

  it('an alias of a missing file is reported; other specifiers resolve as packages', async () => {
    const { messages } = await project(
      {
        'node_modules/lib/package.json': '{ "name": "lib" }',
        'node_modules/lib/user.as': 'export type Id = string\n',
        'main.as': `import { Id } from 'lib/user'\n${main('@models/gone')}export type I = Id\n`,
      },
      dir => ({
        resolve: spec =>
          spec.startsWith('@models/') ? spec.replace('@models/', `${dir}/src/models/`) : undefined,
      })
    )
    expect(messages).toEqual(['"@models/gone" not found'])
  })
})

describe('a plugin loading a document', () => {
  it('an empty string is its content', async () => {
    const { doc } = await project({ 'main.as': user }, () => ({ load: () => '' }))
    expect(doc.text).toBe('')
  })
})
