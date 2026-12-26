import path from 'path'

import { beforeAll, describe, expect, it } from 'vitest'

import { prepareFixtures } from '../test-utils'
import {
  ANTHROPIC_STRICT,
  buildJsonSchema,
  OPENAI_STRICT,
  type TAtscriptAnnotatedType,
  type TJsonSchemaOptions,
} from '../utils'

const rootDir = path.join(__dirname, 'plugin-fixtures')
let Search: TAtscriptAnnotatedType

beforeAll(async () => {
  await prepareFixtures({ rootDir, entries: ['json-schema-default.as'], formats: ['js'] })
  ;({ Search } = await import(path.join(rootDir, 'json-schema-default.as.js')))
})

const props = (opts?: TJsonSchemaOptions) =>
  buildJsonSchema(Search, opts).properties as Record<string, Record<string, unknown>>

describe('@meta.default in the JSON Schema', () => {
  it('is the `default` of the field, as the value that it stands for', () => {
    const fields = props()
    const defaults = Object.fromEntries(Object.entries(fields).map(([k, s]) => [k, s.default]))
    expect(defaults).toEqual({
      size: 20,
      name: '20',
      open: false,
      state: 'new',
      tags: ['a'],
      price: '1.50',
      from: { city: 'Bonn' },
    })
    expect(fields.size).toEqual({ type: ['number', 'null'], maximum: 99, default: 20 })
  })

  it('leaves another field of the same named type alone', () => {
    const { from, to } = props()
    expect(JSON.stringify(from)).toContain('#/$defs/Address')
    expect(JSON.stringify(to)).toContain('#/$defs/Address')
    expect(to).not.toHaveProperty('default')
  })

  it('is left out with `annotations: false`', () => {
    expect(JSON.stringify(props({ annotations: false }))).not.toContain('default')
  })

  it('is a keyword for Anthropic, and words for OpenAI, which refuses the keyword', () => {
    expect(props({ strict: ANTHROPIC_STRICT }).size.default).toBe(20)
    const { size, from } = props({ strict: OPENAI_STRICT })
    expect(size).not.toHaveProperty('default')
    expect(size.description).toBe('If left out: 20.')
    expect(from.description).toBe('If left out: {"city":"Bonn"}.')
  })
})
