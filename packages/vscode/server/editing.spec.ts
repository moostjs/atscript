import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import path from 'path'

import type { AtscriptDoc, TAtscriptPlugin } from '@atscript/core'
import { AnnotationSpec, DEFAULT_FORMAT, isInterface, isStructure } from '@atscript/core'
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FileChangeType } from 'vscode-languageserver/node'

import { testServer, tmpProject, uriOf } from './test-server'

/* What the server answers and writes while documents change: edits before the backlog of checks. */

afterEach(() => {
  vi.restoreAllMocks()
})

const labels = (items: any[] | undefined) => (items ?? []).map(i => i.label)
const props = (doc: AtscriptDoc) =>
  doc.nodes.flatMap(n => (isInterface(n) ? [...n.props.keys()] : []))

/** Writes the prop names of a document's interfaces to `<name>.d.ts`. */
const propsPlugin: TAtscriptPlugin = {
  name: 'props',
  render: (doc, format) =>
    format === DEFAULT_FORMAT
      ? [{ fileName: `${doc.name}.d.ts`, content: props(doc).join(',') }]
      : [],
}

const BASE = 'export interface Base {\n  id: string\n}\n'
const IMPORTERS = 40

/** `base.as` and its importers `i0.as`…, open in the editor and checked. */
async function widelyImported() {
  const files: Record<string, string> = { 'base.as': BASE }
  for (let i = 0; i < IMPORTERS; i++) {
    files[`i${i}.as`] =
      `import { Base } from './base'\nexport interface I${i} {\n  b: Base.id\n  c: Base\n}\n`
  }
  const s = testServer(tmpProject(files))
  s.repo.checksDelay = 5
  for (const [name, text] of Object.entries(files)) {
    s.change(name, text)
  }
  await s.repo.currentCheck
  const checked: string[] = []
  const checkDoc = s.repo.checkDoc.bind(s.repo)
  vi.spyOn(s.repo, 'checkDoc').mockImplementation(async (doc, changed) => {
    checked.push(doc.name)
    await checkDoc(doc, changed)
  })
  return { ...s, files, checked }
}

describe('an edit of a widely imported document', () => {
  it('a completion waits for the edit, not for the check of every importer', async () => {
    const { repo, change, ask, checked, errors } = await widelyImported()
    const text = `${BASE}export type T = \n`
    change('base.as', text)
    expect(labels(await ask('onCompletion', 'base.as', text.length - 1))).toContain('Base')
    expect(checked).toEqual(['base.as'])
    // (the importers are still checked)
    await repo.currentCheck
    expect(new Set(checked).size).toBe(IMPORTERS + 1)
    expect(errors('i3.as')).toEqual([])
  })

  it('the wait before the checks is once per batch, not per document', async () => {
    const { repo, change, checked } = await widelyImported()
    repo.checksDelay = 60
    const started = performance.now()
    change('base.as', `${BASE}// x\n`)
    await repo.currentCheck
    expect(checked).toHaveLength(IMPORTERS + 1)
    expect(performance.now() - started).toBeLessThan((IMPORTERS * 60) / 2)
  })

  it('a new edit goes ahead of the backlog, also of a document in it', async () => {
    const { repo, files, change, ask, checked } = await widelyImported()
    change('base.as', `${BASE}// x\n`)
    await ask('onCompletion', 'base.as', 0)
    const last = `i${IMPORTERS - 1}.as`
    change(last, `${files[last]}export type L = \n`)
    const answer = ask('onCompletion', last, files[last].length + 16)
    expect(labels(await answer)).toContain('Base')
    expect(checked.length).toBeLessThan(IMPORTERS / 2)
    expect(checked.at(-1)).toBe(last)
    await repo.currentCheck
    // (checked once: its turn in the backlog is skipped)
    expect(checked.filter(name => name === last)).toHaveLength(1)
    expect(new Set(checked).size).toBe(IMPORTERS + 1)
  })

  it('references wait for every check', async () => {
    const { change, ask, checked } = await widelyImported()
    change('base.as', BASE.replace('Base', 'Bases'))
    const context = { includeDeclaration: true }
    await ask('onReferences', 'base.as', BASE.indexOf('Base') + 1, { context })
    expect(new Set(checked).size).toBe(IMPORTERS + 1)
  })
})

describe('a save', () => {
  const V1 = 'export interface A {\n  a: string\n}\n'
  const V2 = 'export interface A {\n  a: string\n  b: string\n}\n'

  it('right after an edit writes the output of the edited text', async () => {
    const dir = tmpProject({
      'a.as': V1,
      'b.as': "import { A } from './a'\nexport type B = A.b\n",
    })
    const s = testServer(dir, [propsPlugin])
    s.change('a.as', V1)
    s.change('b.as', readFileSync(path.join(dir, 'b.as'), 'utf8'))
    await s.repo.currentCheck
    expect(s.errors('b.as')).toHaveLength(1)
    s.change('a.as', V2)
    await s.save('a.as')
    expect(readFileSync(path.join(dir, 'a.as.d.ts'), 'utf8')).toBe('a,b')
    await s.repo.currentCheck
    expect(s.errors('b.as')).toEqual([])
  })

  it('whose output cannot be written is logged: the server goes on', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const dir = tmpProject({ 'src/a.as': V1 })
    const s = testServer(dir, [propsPlugin])
    s.change('src/a.as', V1)
    await s.repo.currentCheck
    chmodSync(path.join(dir, 'src'), 0o500)
    try {
      await expect(s.save('src/a.as')).resolves.toBeUndefined()
    } finally {
      chmodSync(path.join(dir, 'src'), 0o700)
    }
    expect(existsSync(path.join(dir, 'src/a.as.d.ts'))).toBe(false)
    expect(error).toHaveBeenCalledTimes(1)
  })
})

describe('an import of a missing file', () => {
  it('type and import completions still answer', async () => {
    const text =
      "import { Gone } from './gone'\nimport { A } from './a'\nexport interface M {\n  g: Gone\n  u: \n}\n"
    const dir = tmpProject({ 'a.as': 'export interface A {\n  a: string\n}\n', 'm.as': text })
    const s = testServer(dir)
    s.repo.checksDelay = 0
    s.change('m.as', text)
    await s.repo.currentCheck
    const offered = labels(await s.ask('onCompletion', 'm.as', text.indexOf('u: ') + 3))
    expect(offered).toEqual(expect.arrayContaining(['Gone', 'A', 'M', 'string']))
    expect(await s.ask('onCompletion', 'm.as', text.indexOf('Gone'))).toBeUndefined()
  })
})

describe('a file a build writes to an ignored folder', () => {
  it('is not checked nor offered, unless a document imports it', async () => {
    const user = 'export interface User {\n  id: Nope\n}\n'
    const main = "import { Lib } from './dist/lib'\nexport interface M {\n  l: Lib\n  u: \n}\n"
    const dir = tmpProject({ 'user.as': user, 'main.as': main })
    const s = testServer(dir)
    s.repo.checksDelay = 0
    s.change('main.as', main)
    await s.repo.currentCheck
    expect(s.errors('main.as')).toContain('"./dist/lib" not found')

    mkdirSync(path.join(dir, 'dist'))
    writeFileSync(path.join(dir, 'dist/user.as'), user)
    writeFileSync(path.join(dir, 'dist/lib.as'), 'export interface Lib {\n  id: string\n}\n')
    await s.handlers.onDidChangeWatchedFiles({
      changes: ['dist/user.as', 'dist/lib.as'].map(f => ({
        uri: uriOf(dir, f),
        type: FileChangeType.Created,
      })),
    })
    await s.repo.currentCheck
    expect(s.sent.has(uriOf(dir, 'dist/user.as'))).toBe(false)
    expect(s.errors('main.as')).not.toContain('"./dist/lib" not found')
    const offered = labels(await s.ask('onCompletion', 'main.as', main.indexOf('u: ') + 3))
    expect(offered).toContain('Lib')
    expect(offered).not.toContain('User')
  })
})

describe('an annotation whose name has `_` or `$`', () => {
  it('gets signature help and completion of each argument', async () => {
    const text = "export interface M {\n  @my.some_flag$ 'a', \n  a: string\n}\n"
    const s = testServer(tmpProject({ 'm.as': text }), [], {
      my: {
        some_flag$: new AnnotationSpec({
          argument: [
            { name: 'text', type: 'string' },
            { name: 'on', type: 'string', values: ['yes', 'no'], optional: true },
          ],
        }),
      },
    })
    s.repo.checksDelay = 0
    s.change('m.as', text)
    const at = text.indexOf(', ') + 2
    expect(labels(await s.ask('onCompletion', 'm.as', at))).toEqual(["'yes'", "'no'"])
    expect(await s.ask('onSignatureHelp', 'm.as', at)).toMatchObject({ activeParameter: 1 })
  })
})

describe('onDocument hooks in the editor', () => {
  it('run again after each edit: the output has what they added, once', async () => {
    const hook: TAtscriptPlugin = {
      ...propsPlugin,
      onDocument: doc => {
        for (const node of doc.nodes) {
          const struct = node.getDefinition()
          if (isStructure(struct)) {
            struct.addVirtualProp({ name: 'virtual', type: 'string' })
          }
        }
      },
    }
    const text = 'export interface A {\n  a: string\n}\n'
    const dir = tmpProject({ 'a.as': text })
    const s = testServer(dir, [hook])
    s.repo.checksDelay = 0
    const output = () => readFileSync(path.join(dir, 'a.as.d.ts'), 'utf8')
    s.change('a.as', text)
    await s.repo.currentCheck
    await s.save('a.as')
    expect(output()).toBe('a,virtual')
    s.change('a.as', text.replace('a: string', 'a: string\n  b: string'))
    await s.repo.currentCheck
    await s.save('a.as')
    expect(output()).toBe('a,b,virtual')
  })
})
