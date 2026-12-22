import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import { afterAll, describe, expect, it } from 'vitest'

import { tsPlugin } from '../plugin'

const dirs: string[] = []
afterAll(() => {
  for (const dir of dirs) {
    rmSync(dir, { recursive: true, force: true })
  }
})

/** The `static __version` of each class of the `.d.ts` generated for `files` (`undefined`: none). */
async function versions(files: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), 'atscript-dts-version-'))
  dirs.push(dir)
  for (const [name, source] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), source)
  }
  const repo = await build({
    rootDir: dir,
    entries: Object.keys(files),
    plugins: [tsPlugin()],
    unknownAnnotation: 'allow',
  })
  const errors = [...(await repo.diagnostics()).values()].flat().filter(m => m.severity === 1)
  expect(errors.map(m => m.message)).toEqual([])
  const out: Record<string, string | undefined> = {}
  for (const { content } of await repo.generate({ format: 'dts' })) {
    for (const [, name, body] of content.matchAll(/class (\w+) [^{]*\{(.*?)\n\}/gs)) {
      const all = [...body.matchAll(/^ {2}static __version: (.*)$/gm)].map(m => m[1])
      expect(all.length).toBeLessThan(2)
      out[name] = all[0]
    }
  }
  return out
}

const BASE = `
export interface Versioned {
  @db.column.version
  rev: number
}
`

describe('.d.ts: static __version', () => {
  it('names the version field of a table or a view, and of nothing else', async () => {
    const source = `${BASE}
@db.table 'a'
export interface With {
  id: number
  @db.column 'row_version'
  @db.column.version
  version: number
}
@db.table 'b'
export interface Without {
  id: number
  @db.column.version.exempt
  hits: number
  nested: { @db.column.version, inner: number }
}
@db.view 'c'
@db.view.for With
export interface View {
  @db.column.version
  'row-rev': With.version
}
`.replace(
      '{ @db.column.version, inner: number }',
      '{\n    @db.column.version\n    inner: number\n  }'
    )
    expect(await versions({ 'a.as': source })).toEqual({
      Versioned: undefined,
      With: '"version"',
      Without: undefined,
      View: '"row-rev"',
    })
  })

  it('an inherited field, from any parent', async () => {
    const tables = `
import { Versioned } from './base'
interface Named { name: string }
@db.table 'a'
export interface First extends Versioned { id: number }
@db.table 'b'
export interface Second extends Named, Versioned { id: number }
@db.table 'c'
export interface Child extends First { more: string }
`
    expect(await versions({ 'base.as': BASE, 'tables.as': tables })).toEqual({
      Versioned: undefined,
      Named: undefined,
      First: '"rev"',
      Second: '"rev"',
      Child: '"rev"',
    })
  })

  it('annotated by a block: of the same file, of another file, on a parent, on the child', async () => {
    const tables = `
export interface Parent { rev: number }
@db.table 'a'
export interface Here { id: number, v: number }
annotate Here { @db.column.version v }
@db.table 'b'
export interface There { id: number, v: number }
@db.table 'c'
export interface ByParent extends Parent { id: number }
@db.table 'd'
export interface ByChild extends Plain { id: number }
@db.table 'e'
export interface Later extends Plain { id: number }
@db.table 'f'
export interface Reset extends Parent { id: number }
@db.table 'g'
export interface Leaf extends Later { more: string }
interface Plain { rev: number }
annotate ByChild { @db.column.version rev }
`.replaceAll('@db.column.version ', '\n  @db.column.version\n  ')
    const blocks = `
import { Later, Parent, Reset, There } from './tables'
annotate There {
  @db.column.version
  v
}
annotate Parent {
  @db.column.version
  rev
}
annotate Later {
  @db.column.version
  rev
}
annotate Reset {
  @annotate.reset 'db.column.version'
  rev
}
`
    expect(await versions({ 'tables.as': tables, 'blocks.as': blocks })).toMatchObject({
      Here: '"v"',
      There: '"v"',
      ByParent: '"rev"',
      ByChild: '"rev"',
      Later: '"rev"',
      Leaf: '"rev"',
      Reset: undefined,
      Plain: undefined,
    })
  })
})
