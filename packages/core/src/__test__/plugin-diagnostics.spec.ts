import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { afterEach, describe, expect, it } from 'vitest'

import { build } from '../build'
import type { TAtscriptConfigInput } from '../config'
import type { AtscriptDoc } from '../document'
import { isInterface, isProp, isRef, isStructure } from '../parser/nodes'
import type { TMessages } from '../parser/types'
import { TSeverity } from '../parser/types'
import { pathToFileUri } from '../parser/utils'
import type { TAtscriptPlugin } from '../plugin'
import { AtscriptRepo } from '../repo'

/*
 * The plugins' `diagnostics` hooks: their messages are part of a document's diagnostics, computed
 * with them — again after a change of a document it reads.
 */

const dirs: string[] = []

afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function makeProject(files: Record<string, string>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'atscript-plugin-diagnostics-'))
  dirs.push(root)
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(root, name), content)
  }
  return root
}

const uri = (root: string, name: string) => pathToFileUri(path.join(root, name))

/** Warns on a field declared by reference to a field carrying `@meta.readonly` it lacks. */
const restate: TAtscriptPlugin = {
  name: 'restate',
  diagnostics(doc) {
    const out: TMessages = []
    for (const node of doc.nodes) {
      const def = node.getDefinition()
      if (!isInterface(node) || !isStructure(def)) {
        continue
      }
      for (const [name, prop] of def.props) {
        const type = prop.getDefinition()
        if (!isRef(type) || !type.hasChain) {
          continue
        }
        const target = doc.unwindRef(type)?.node
        if (
          isProp(target) &&
          doc.fieldAnnotations(target)?.some(a => a.name === 'meta.readonly') &&
          !doc.fieldAnnotations(prop)?.some(a => a.name === 'meta.readonly')
        ) {
          out.push({
            severity: TSeverity.Warning,
            message: `"${name}" must restate @meta.readonly`,
            range: prop.token('identifier')!.range,
          })
        }
      }
    }
    return out
  },
}

/** Reports one message of `severity` on the first line of every document. */
const marker = (name: string, severity: TSeverity): TAtscriptPlugin => ({
  name,
  diagnostics: () => [
    {
      severity,
      message: `${name} was here`,
      range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } },
    },
  ],
})

const READONLY_TABLE = 'export interface Table {\n  @meta.readonly\n  secret: string\n}\n'
const PLAIN_TABLE = 'export interface Table {\n  secret: string\n}\n'
const FORM = "import { Table } from './table'\nexport interface Form {\n  secret: Table.secret\n}\n"

const WARNING = '"secret" must restate @meta.readonly'

/** The messages of `doc`'s diagnostics, as `severity:line:message`. */
const messages = (doc: AtscriptDoc) =>
  doc.getDiagMessages().map(m => `${m.severity}:${m.range.start.line}:${m.message}`)

function makeRepo(root: string, plugins: TAtscriptPlugin[]) {
  return new AtscriptRepo(root, { rootDir: root, plugins } as TAtscriptConfigInput)
}

describe('a plugin diagnostics hook', () => {
  it('reports in getDiagMessages of the document checked in a repo', async () => {
    const root = makeProject({ 'table.as': READONLY_TABLE, 'form.as': FORM })
    const repo = makeRepo(root, [restate])
    const form = await repo.openDocument(uri(root, 'form.as'))
    await repo.checkDoc(form)

    expect(messages(form)).toEqual([`2:2:${WARNING}`])
    expect(form.getDiagMessages()[0].range).toEqual({
      start: { line: 2, character: 2 },
      end: { line: 2, character: 8 },
    })
    // (the table carries the annotation: nothing to restate)
    expect(messages(await repo.openDocument(uri(root, 'table.as')))).toEqual([])
  })

  it('reports in the diagnostics of a build', async () => {
    const root = makeProject({ 'table.as': READONLY_TABLE, 'form.as': FORM })
    const repo = await build({
      rootDir: root,
      entries: ['form.as', 'table.as'],
      plugins: [restate],
    })
    const diagnostics = await repo.diagnostics()

    expect(diagnostics.get(uri(root, 'form.as'))?.map(m => m.message)).toEqual([WARNING])
  })

  it('is evaluated again when a document it reads changes: the warning goes and comes', async () => {
    const root = makeProject({ 'table.as': READONLY_TABLE, 'form.as': FORM })
    const repo = makeRepo(root, [restate])
    const form = await repo.openDocument(uri(root, 'form.as'))
    await repo.checkDoc(form)
    expect(messages(form)).toEqual([`2:2:${WARNING}`])

    // (the referenced field loses its annotation: the imported document edited)
    await repo.openDocument(uri(root, 'table.as'), PLAIN_TABLE)
    expect(messages(form)).toEqual([])

    // (and gets it back)
    await repo.openDocument(uri(root, 'table.as'), READONLY_TABLE)
    await repo.checkDoc(form)
    expect(messages(form)).toEqual([`2:2:${WARNING}`])
  })

  it('is evaluated again when an annotate block of another document gives the annotation', async () => {
    const root = makeProject({
      'table.as': PLAIN_TABLE,
      'form.as': FORM,
      'enrich.as': "import { Table } from './table'\n",
    })
    const repo = makeRepo(root, [restate])
    const form = await repo.openDocument(uri(root, 'form.as'))
    await repo.checkDoc(form)
    const enrich = await repo.openDocument(uri(root, 'enrich.as'))
    await repo.checkDoc(enrich)
    expect(messages(form)).toEqual([])

    // (a block of a document the form does not import marks the referenced field)
    await repo.openDocument(
      uri(root, 'enrich.as'),
      "import { Table } from './table'\nannotate Table {\n  @meta.readonly\n  secret\n}\n"
    )
    await repo.checkDoc(enrich)
    expect(messages(form)).toEqual([`2:2:${WARNING}`])
  })
})

describe('the diagnostics hooks of several plugins', () => {
  it('combine, in plugin order', async () => {
    const root = makeProject({ 'table.as': READONLY_TABLE, 'form.as': FORM })
    const repo = makeRepo(root, [
      marker('first', TSeverity.Info),
      restate,
      { name: 'no-hook' },
      { name: 'nothing', diagnostics: () => undefined },
      marker('last', TSeverity.Error),
    ])
    const form = await repo.openDocument(uri(root, 'form.as'))
    await repo.checkDoc(form)

    expect(messages(form)).toEqual(['3:0:first was here', `2:2:${WARNING}`, '1:0:last was here'])
  })

  it("a hook that throws: its failure an error, the rest reported after the document's own", async () => {
    const root = makeProject({
      'table.as': READONLY_TABLE,
      'form.as': `${FORM}export interface Other {\n  x: Missing\n}\n`,
    })
    const repo = makeRepo(root, [
      {
        name: 'broken',
        diagnostics: () => {
          throw new Error('boom')
        },
      },
      restate,
    ])
    const form = await repo.openDocument(uri(root, 'form.as'))
    await repo.checkDoc(form)

    expect(messages(form)).toEqual([
      '1:5:Unknown identifier "Missing"',
      '1:0:Plugin "broken" failed to report diagnostics: boom',
      `2:2:${WARNING}`,
    ])
  })
})

describe('a check that throws while the diagnostics are computed', () => {
  it('leaves no half-built list in the cache: the next read computes them again', async () => {
    const root = makeProject({ 'table.as': READONLY_TABLE, 'form.as': FORM })
    const repo = makeRepo(root, [restate])
    const form = await repo.openDocument(uri(root, 'form.as'))
    await repo.checkDoc(form)
    // a check before the plugin hooks throws once
    const doc = form as unknown as { neverMessages: () => TMessages }
    const never = doc.neverMessages.bind(form)
    let fail = true
    doc.neverMessages = () => {
      if (fail) {
        fail = false
        throw new Error('boom')
      }
      return never()
    }
    form.clearMessages()

    expect(() => form.getDiagMessages()).toThrow('boom')
    expect(messages(form)).toEqual([`2:2:${WARNING}`])
  })
})
