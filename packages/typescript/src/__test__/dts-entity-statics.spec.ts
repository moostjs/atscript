import path from 'path'

import { build } from '@atscript/core'
import { describe, expect, it } from 'vitest'

import { tsPlugin } from '../plugin'
import type { TAtscriptAnnotatedType, TAtscriptTypeObject } from '../runtime/annotated-type'
import { tmpBuilder } from './tmp-build'

/*
 * The `.d.ts` statics naming fields by annotation (`__pk`, `__version`, `__dim`, `__measure`) are
 * those of the runtime metadata, which the DB layer reads: with every `annotate` block writing
 * into a field, wherever it is written.
 */

const compile = tmpBuilder('atscript-dts-entity-')

/** A table's fields by annotation, the empty ones left out. */
interface TStatics {
  pk?: string
  version?: string
  dim?: string[]
  measure?: string[]
}

const DIMENSION = 'db.column.dimension'
const MEASURE = 'db.column.measure'

/** The statics of class `name` in `.d.ts` text (`pk`: as written). */
function declared(dts: string, name: string): TStatics {
  const body = new RegExp(`class ${name} [^{]*\\{(.*?)\\n\\}`, 's').exec(dts)![1]
  const value = (key: string) => new RegExp(`^  static ${key}: (.*)$`, 'm').exec(body)?.[1]
  const names = (key: string) =>
    value(key)
      ?.split(' | ')
      .map(n => JSON.parse(n) as string)
  const version = names('__version')?.[0]
  return { pk: value('__pk'), version, dim: names('__dim'), measure: names('__measure') }
}

/** The same of the loaded class (`pk`: the field's type, the tables here having one key field). */
function atRuntime(type: TAtscriptAnnotatedType): TStatics {
  const { props } = type.type as TAtscriptTypeObject
  const named = (key: string) => {
    const found = [...props].filter(([, p]) => p.metadata.get(key)).map(([n]) => n)
    return found.length > 0 ? found : undefined
  }
  const id = named('meta.id')?.map(n => (props.get(n)!.type as { designType?: string }).designType)
  return {
    pk: id?.join(','),
    version: named('db.column.version')?.[0],
    dim: named(DIMENSION),
    measure: named(MEASURE),
  }
}

const FIELDS = 'id: number, rev: number, status: string, amount: number'
const ALL = `{
  @meta.id
  id
  @db.column.version
  rev
  @db.column.dimension
  status
  @db.column.measure
  amount
}`
const EXPECTED: TStatics = { pk: 'number', version: 'rev', dim: ['status'], measure: ['amount'] }
const NONE: TStatics = { pk: undefined, version: undefined, dim: undefined, measure: undefined }

const TABLES = `
@db.table 'written'
export interface Written {
  @meta.id
  id: number
  @db.column.version
  rev: number
  @db.column.dimension
  status: string
  @db.column.measure
  amount: number
}
@db.table 'same_file'
export interface SameFile { ${FIELDS} }
annotate SameFile ${ALL}
@db.table 'other_file'
export interface OtherFile { ${FIELDS} }
export interface Base { ${FIELDS} }
annotate Base ${ALL}
@db.table 'by_parent'
export interface ByParent extends Base { more: string }
interface Bare { ${FIELDS} }
@db.table 'by_child'
export interface ByChild extends Bare { more: string }
annotate ByChild ${ALL}
@db.table 'by_middle'
export interface ByMiddle extends ByChild { last: string }
@db.table 'reset'
export interface Reset extends Base { more: string }
annotate Reset {
  @annotate.reset 'meta.id'
  id
  @annotate.reset 'db.column.version'
  rev
  @annotate.reset '${DIMENSION}'
  status
  @annotate.reset '${MEASURE}'
  amount
}
`
const BLOCKS = `
import { OtherFile } from './tables'
annotate OtherFile ${ALL}
`

describe('.d.ts: the statics naming fields by annotation', () => {
  it('are those of the runtime metadata, the annotations written in place or by blocks', async () => {
    const files = { 'tables.as': TABLES, 'blocks.as': BLOCKS }
    const { dir, load } = await compileAll(files)
    await load('blocks.as')
    const tables = await load('tables.as')
    const dts = await dtsOf(dir, files)
    const expected: Record<string, TStatics> = {
      Written: EXPECTED,
      SameFile: EXPECTED,
      OtherFile: EXPECTED,
      ByParent: EXPECTED,
      ByChild: EXPECTED,
      ByMiddle: EXPECTED,
      Reset: NONE,
    }
    for (const [name, statics] of Object.entries(expected)) {
      expect(declared(dts, name), `${name} .d.ts`).toEqual(statics)
      expect(atRuntime(tables[name]), `${name} at runtime`).toEqual(statics)
      if (name !== 'OtherFile') {
        const { dimensions: dim, measures: measure } = tables[name]
        expect({ dim, measure }, `${name} arrays`).toEqual({
          dim: statics.dim,
          measure: statics.measure,
        })
      }
    }
  })

  it('the generated `.js` is the same whether a file importing it is built with it or not', async () => {
    const alone = await compileAll({ 'tables.as': TABLES })
    const both = await compileAll({ 'tables.as': TABLES, 'blocks.as': BLOCKS })
    expect(both.js['tables.as']).toBe(alone.js['tables.as'])
  })

  it('a block writing into a field with a quoted name', async () => {
    const files = {
      'tables.as': `
@db.table 'a'
export interface Quoted {
  'row-id': string
  'row-kind': string
}
annotate Quoted {
  @meta.id
  'row-id'
  @db.column.dimension
  'row-kind'
}
`,
    }
    const { dir, load } = await compileAll(files)
    const { Quoted } = await load('tables.as')
    const statics = { ...NONE, pk: 'string', dim: ['row-kind'] }
    expect(declared(await dtsOf(dir, files), 'Quoted')).toEqual(statics)
    expect(atRuntime(Quoted)).toEqual(statics)
    expect(Quoted.dimensions).toEqual(['row-kind'])
  })

  it('a field typed by reference to a key is no key', async () => {
    const files = {
      'tables.as': `
@db.table 'a'
export interface Author {
  @meta.id
  id: number
}
@db.table 'b'
export interface Book {
  @meta.id
  isbn: string
  author: Author.id
}
`,
    }
    const { dir } = await compileAll(files)
    expect(declared(await dtsOf(dir, files), 'Book').pk).toBe('string')
  })
})

/** {@link compile} with `@db.*` annotations allowed without a spec. */
function compileAll(files: Record<string, string>) {
  return compile(files, [{ name: 'db', config: () => ({ unknownAnnotation: 'allow' }) }])
}

/** The `.d.ts` of `tables.as`, built with every one of `files` (written in `dir`). */
async function dtsOf(dir: string, files: Record<string, string>): Promise<string> {
  const repo = await build({
    rootDir: dir,
    entries: Object.keys(files),
    plugins: [tsPlugin()],
    unknownAnnotation: 'allow',
  })
  const out = await repo.generate({ format: 'dts' })
  return out.find(o => path.basename(o.fileName) === 'tables.as.d.ts')!.content
}
