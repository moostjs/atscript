import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { afterAll, describe, expect, it } from 'vitest'

import { build } from '../build'
import { isStructure, type SemanticInterfaceNode } from '../parser/nodes'
import { pathToFileUri } from '../parser/utils'

/* `extends` over several files: a circle is an error, two interfaces of one name are none. */

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function open(files: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-extends-'))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true })
    writeFileSync(path.join(dir, name), content)
  }
  const repo = await build({ rootDir: dir, entries: Object.keys(files) })
  const messages = [...(await repo.diagnostics()).values()].flat().map(m => m.message)
  return { dir, repo, messages }
}

describe('extends over several files', () => {
  it('a circle is reported in both', async () => {
    const { messages } = await open({
      'a.as': "import { B } from './b'\nexport interface A extends B { a: string }\n",
      'b.as': "import { A } from './a'\nexport interface B extends A { b: string }\n",
    })
    expect(messages.toSorted()).toEqual([
      'Circular extends: A → B → A',
      'Circular extends: B → A → B',
    ])
  })

  it('a grandparent of the same name is another interface', async () => {
    const { messages, repo, dir } = await open({
      'a.as': "import { Base } from './b'\nexport interface User extends Base { name: string }\n",
      'b.as': "import { User } from './c'\nexport interface Base extends User { base: string }\n",
      'c.as':
        'export interface Root { root: string }\nexport interface User extends Root { id: string }\n',
    })
    expect(messages).toEqual([])
    const doc = repo.getDoc(pathToFileUri(path.join(dir, 'a.as')))!
    const user = doc.nodes.find(n => n.id === 'User') as SemanticInterfaceNode
    const all = doc.resolveInterfaceExtends(user)
    expect(all && isStructure(all) ? [...all.props.keys()].toSorted() : all).toEqual([
      'base',
      'id',
      'name',
      'root',
    ])
  })
})
