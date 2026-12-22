import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { pathToFileURL } from 'url'

import { afterEach, describe, expect, it } from 'vitest'

import type { AtscriptDoc } from '../document'
import { isInterface, isStructure } from '../parser/nodes'
import type { TAtscriptPlugin } from '../plugin'
import { AtscriptRepo } from '../repo'

/* The plugins' `onDocument` hooks run after every parse of a document, once. */

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** Adds `fullName` to every interface having `firstName`. */
function addFullName(doc: AtscriptDoc) {
  for (const node of doc.nodes) {
    const struct = isInterface(node) ? node.getDefinition() : undefined
    if (isStructure(struct) && struct.props.has('firstName')) {
      struct.addVirtualProp({ name: 'fullName', type: 'string', documentation: '' })
    }
  }
}

function project(onDocument: TAtscriptPlugin['onDocument'], text = V1) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-on-document-'))
  dirs.push(dir)
  writeFileSync(path.join(dir, 'user.as'), text)
  const repo = new AtscriptRepo(dir, { plugins: [{ name: 'full-name', onDocument }] })
  return { repo, id: pathToFileURL(path.join(dir, 'user.as')).href }
}

const V1 = 'export interface User { firstName: string }\n'
const V2 = 'export interface User { firstName: string\n age: number }\n'
const props = (doc: AtscriptDoc) =>
  isInterface(doc.nodes[0]) ? [...doc.nodes[0].props.keys()] : undefined

const delay = (ms: number) =>
  new Promise<void>(resolve => {
    setTimeout(resolve, ms)
  })

describe('onDocument', () => {
  it('runs again after an edit, and not for the same text', async () => {
    let runs = 0
    const { repo, id } = project(doc => {
      runs++
      addFullName(doc)
    })
    const doc = await repo.openDocument(id)
    expect(props(doc)).toEqual(['firstName', 'fullName'])
    expect(await repo.openDocument(id, V1)).toBe(doc)
    expect(runs).toBe(1)
    expect(await repo.openDocument(id, V2)).toBe(doc)
    expect(props(doc)).toEqual(['firstName', 'age', 'fullName'])
    await repo.openDocument(id, V2)
    await repo.openDocument(id)
    expect(runs).toBe(2)
  })

  it('a synchronous hook: nothing sees the document parsed and not processed', async () => {
    const { repo, id } = project(addFullName)
    const doc = await repo.openDocument(id)
    const seen = new Set<string>()
    let done = false
    const edit = repo.openDocument(id, V2).then(() => {
      done = true
    })
    // (every microtask of the edit)
    while (!done) {
      seen.add(props(doc)!.join(','))
      await Promise.resolve()
    }
    await edit
    seen.add(props(doc)!.join(','))
    expect([...seen]).toEqual(['firstName,fullName', 'firstName,age,fullName'])
  })

  it('an asynchronous hook: whoever opens a document gets it (and the others) processed', async () => {
    const { repo, id } = project(async doc => {
      await delay(20)
      addFullName(doc)
    })
    const other = id.replace('user.as', 'other.as')
    writeFileSync(path.join(dirs[0], 'other.as'), "import { User } from './user'\n")
    const doc = await repo.openDocument(id)
    await repo.openDocument(other)
    const edit = repo.openDocument(id, V2)
    await delay(5)
    expect(props(await repo.openDocument(id))).toEqual(['firstName', 'age', 'fullName'])
    const edit2 = repo.openDocument(id, V1)
    await delay(5)
    await repo.openDocument(other)
    expect(props(doc)).toEqual(['firstName', 'fullName'])
    await Promise.all([edit, edit2])
  })

  it('a hook that throws on an edit fails that open; the next one reads the document again', async () => {
    const { repo, id } = project(doc => {
      if (doc.text === V2) {
        throw new Error('no')
      }
      addFullName(doc)
    })
    await repo.openDocument(id)
    await expect(repo.openDocument(id, V2)).rejects.toThrow('no')
    expect(props(await repo.openDocument(id))).toEqual(['firstName', 'fullName'])
    expect(props(await repo.openDocument(id, `${V1}\n// x`))).toEqual(['firstName', 'fullName'])
  })
})

describe('AtscriptRepo.openDocument', () => {
  it('a slow open that fails keeps the document opened after it', async () => {
    let fail: ((error: Error) => void) | undefined
    let onStart: (() => void) | undefined
    const started = new Promise<void>(resolve => {
      onStart = resolve
    })
    // (the first run waits until it is made to fail; the others return at once)
    const { repo, id } = project(() => {
      if (!fail) {
        return new Promise((_resolve, reject) => {
          fail = reject
          onStart!()
        })
      }
    })
    const failing = repo.openDocument(id)
    failing.catch(() => undefined)
    await started
    repo.closeDocument(id)
    const good = await repo.openDocument(id)
    fail!(new Error('slow failure'))
    await expect(failing).rejects.toThrow('slow failure')
    expect(await repo.openDocument(id)).toBe(good)
  })
})
