import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'

import { build } from '@atscript/core'
import { afterAll, expect, it } from 'vitest'

import { tsPlugin } from '../plugin'
import { Validator } from '../runtime/validator'

/* A type path does not take over the `@meta.required` of `string.required`: a warning there. */

const dir = mkdtempSync(path.join(tmpdir(), 'atscript-path-required-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const SOURCE = `type Title = string.required
export interface C {
  name: string.required, title: Title, agree: boolean.required, n: string.required | null
  opt?: string.required, in: { x: string.required }, plain: string
  @meta.required 'Fill it'
  own: string
  @meta.required 'Fill it'
  text: string.required
}
interface D extends C { more: string }
type U = C | { name: number }
export interface A {
  direct: C.name
  texted: C.text
  checked: C.agree
  optional?: C.opt
  nested: C.in.x
  inherited: D.name
  union: U.name
  list: C.name[]
  nullable: C.name | null
  inline: { deep: C.name }
  aliased: C.title
  whole: C.in
  itself: C.n
  plain: C.plain
  own: C.own
  again: string.required
  both: C.name & string.required
  @meta.required
  repeated: C.name
  @meta.required
  repeatedNull: C.name | null
  block: C.name
  twice: A.direct
}
annotate A {
  @meta.required
  block
}
type Path = C.name
@db.view 'rows'
interface Row { name: C.name }
`

const LOST = [
  'direct',
  'texted',
  'checked',
  'optional',
  'nested',
  'inherited',
  'union',
  'list',
  'nullable',
  'inline',
]

it('warns where the @meta.required of the primitive is lost', async () => {
  writeFileSync(path.join(dir, 'm.as'), SOURCE)
  const repo = await build({
    rootDir: dir,
    entries: ['m.as'],
    plugins: [tsPlugin()],
    unknownAnnotation: 'allow', // (`@db.view`)
  })
  const lines = SOURCE.split('\n')
  const messages = [...(await repo.diagnostics()).values()].flat().filter(m => m.severity < 3)
  const named = messages.map(m => lines[m.range.start.line].trim().split(/[?: ]/)[0])
  expect(named).toEqual([...LOST, 'type'])
  expect(messages[0]).toMatchObject({
    severity: 2,
    message:
      'Type path "C.name" does not take over the @meta.required of "string.required": write @meta.required above the field, or "string.required" as its type',
  })

  // (the same fields accept an empty value)
  const [out] = await repo.generate({ format: 'js' })
  writeFileSync(path.join(dir, 'm.as.js'), out.content)
  const { A } = await import(path.join(dir, 'm.as.js'))
  const empty = Object.fromEntries(
    [...A.type.props.keys()].map(name => [name, name === 'checked' ? false : ''])
  )
  const v = new Validator(A, { errorLimit: 100 })
  v.validate({ ...empty, list: [''], inline: { deep: '' }, whole: { x: '' } }, true)
  const refused = new Set(v.errors.map(e => e.path.split('.')[0]))
  expect(LOST.filter(name => refused.has(name))).toEqual([])
  expect([...refused].sort()).toEqual(
    ['aliased', 'again', 'block', 'both', 'itself', 'repeated', 'repeatedNull', 'whole'].sort()
  )
})
