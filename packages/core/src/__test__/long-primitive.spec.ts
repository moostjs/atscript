import { beforeAll, describe, expect, it } from 'vitest'

import type { TAtscriptDocConfig } from '../document'
import { AtscriptDoc } from '../document'
import { isPrimitive } from '../parser/nodes'
import { PluginManager } from '../plugin/plugin-manager'

/*
 * `long`: a signed 64-bit integer kept as its text. A top-level primitive with a final type of
 * its own (`long`, not `string` / `number`), so every runtime reads the same model; its name is
 * reserved like every primitive's; it takes the annotations `decimal` takes (its `value`
 * literals: value-argument.spec.ts).
 */

let docConfig: TAtscriptDocConfig

beforeAll(async () => {
  docConfig = await new PluginManager({}).getDocConfig()
})

function createDoc(source: string): AtscriptDoc {
  const doc = new AtscriptDoc('file:///proj/test.as', docConfig)
  doc.update(source)
  return doc
}

const errors = (doc: AtscriptDoc) =>
  doc
    .getDiagMessages()
    .filter(m => m.severity === 1)
    .map(m => m.message)

describe('long primitive', () => {
  // WHY: the model is language-agnostic — `long` must reach runtimes as its own final type.
  it('is a primitive of final type long, documented', () => {
    const doc = createDoc('export type L = long')
    const def = doc.unwindType('L')?.def
    expect(isPrimitive(def) && def.config.type).toBe('long')
    expect(isPrimitive(def) && def.config.documentation).toContain('Signed 64-bit integer')
  })

  // WHY: a primitive name is reserved — `type long` / `interface long` is the documented break.
  it('is a reserved name for types and interfaces', () => {
    const doc = createDoc('type long = string\ninterface long {\n  a: string\n}')
    expect(errors(doc)).toEqual(['Reserved keyword "long"', 'Reserved keyword "long"'])
  })

  // WHY: props named `long` (longitude) existed before and must keep compiling.
  it('a prop named long still compiles, whatever its type', () => {
    const doc = createDoc(`
interface Point {
  lat: number
  long: number
}
interface Row {
  long: long
  ids: long[]
  big?: long | null
}`)
    expect(errors(doc)).toEqual([])
  })

  // WHY: decimal parity — numeric bounds are JS numbers, refused rather than half-supported.
  it('refuses @expect.min / max / exclusiveMin / exclusiveMax and @expect.int', () => {
    const doc = createDoc(`
interface Row {
  @expect.min 0
  a: long
  @expect.max 10
  b: long
  @expect.exclusiveMin 0
  c: long
  @expect.exclusiveMax 10
  d: long
  @expect.int
  e: long
}`)
    expect(errors(doc)).toEqual(Array(5).fill('Expected type is (number), got "long"'))
  })

  // WHY: string-only annotations are refused on long like on decimal (its format is its own).
  it('refuses string annotations (@expect.pattern, @meta.required)', () => {
    const doc = createDoc(`
interface Row {
  @expect.pattern '^1'
  a: long
  @meta.required
  b: long
}`)
    expect(errors(doc)).toEqual([
      'Expected type is (string), got "long"',
      'Expected type is (string | boolean), got "long"',
    ])
  })

  // WHY: a long key is canonical text, so text equality is value equality; a decimal's is not
  // (`1.0` and `1.00` are one value).
  it('@expect.array.key takes a long, not a decimal', () => {
    const doc = createDoc(`
interface Row {
  items: {
    @expect.array.key
    id: long
  }[]
  prices: {
    @expect.array.key
    amount: decimal
  }[]
}`)
    expect(errors(doc)).toEqual(['@expect.array.key must be of type string, number or long'])
  })

  // WHY: long and number have no value in common (text vs JS number), as with decimal: their
  // merge is `never`; with string or decimal (both texts) it is a runtime intersection.
  it('merged with number resolves to never; merged with string or decimal it does not', () => {
    const doc = createDoc(`
type A = long & number
type B = long & string
type C = long & decimal`)
    expect(doc.getDiagMessages().map(m => m.message)).toEqual([
      'Intersection of values with nothing in common cannot be merged in "A"; the type resolves to never',
    ])
  })
})
