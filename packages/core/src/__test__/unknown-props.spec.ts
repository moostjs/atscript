import { beforeAll, describe, expect, it } from 'vitest'

import type { TAtscriptDocConfig } from '../document'
import { AtscriptDoc } from '../document'
import { PluginManager } from '../plugin/plugin-manager'

let docConfig: TAtscriptDocConfig

beforeAll(async () => {
  docConfig = await new PluginManager({}).getDocConfig()
})

function messages(source: string): string[] {
  const doc = new AtscriptDoc('test.as', docConfig)
  doc.update(source)
  return doc.getDiagMessages().map(m => `${m.range.start.line} [${m.severity}] ${m.message}`)
}

const META = 'export interface Meta { a: string }\n'

describe('@expect.unknownProps', () => {
  it('is for an object: a type, a field, an entry of a block', () => {
    expect(
      messages(`${META}
@expect.unknownProps 'strip'
export interface A {
  @expect.unknownProps 'ignore'
  x: Meta
  @expect.unknownProps 'error'
  y?: { b: string }
  z: Meta
}
@expect.unknownProps 'strip'
export type B = Meta
annotate A {
  @expect.unknownProps 'strip'
  z
}
@expect.unknownProps 'strip'
annotate Meta {}
`)
    ).toEqual([])
  })

  it('refuses another value', () => {
    expect(messages("@expect.unknownProps 'drop'\nexport interface A { a: string }")).toEqual([
      '0 [1] @expect.unknownProps at argument #1 ("unknownProps") must be one of [error, ignore, strip]',
    ])
    expect(messages('@expect.unknownProps\nexport interface A { a: string }')).toHaveLength(1)
  })

  it('refuses a target that is no object', () => {
    const at = (type: string) =>
      messages(`${META}export interface A {\n  @expect.unknownProps 'strip'\n  x: ${type}\n}`)
    expect(at('string')).toEqual(['2 [1] Expected type is (object), got "string"'])
    expect(at('Meta[]')).toEqual(['2 [1] Expected type is (object), got "array"'])
    // (it would say nothing about which object is meant)
    expect(at('Meta | null')).toEqual([
      '2 [1] Expected type is (object), got union (object | null)',
    ])
    expect(
      messages(`${META}export interface A { x: Meta | null }
annotate A {
  @expect.unknownProps 'strip'
  x
}`)
    ).toEqual([expect.stringContaining('Expected type is (object), got union')])
  })
})
