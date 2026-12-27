import { defineAnnotatedType as $ } from '@atscript/typescript/utils'
import { TPipePriority } from 'moost'
import { describe, expect, it } from 'vitest'

import { dropNullsPipe } from '../drop-nulls.pipe'

const type = $('object')
  .prop('limit', $().designType('number').optional().$type)
  .prop(
    'note',
    $('union').item($().designType('string').$type).item($().designType('null').$type).optional()
      .$type
  ).$type

const run = (pipe: any, value: unknown, targetMeta: any) => pipe(value, { targetMeta }, 'PARAM')

describe('dropNullsPipe', () => {
  it('removes the null of an optional field from the input of a tool, before the check', () => {
    const input = Object.freeze({ limit: null, note: null })
    const pipe = dropNullsPipe()
    expect(run(pipe, input, { type, paramSource: 'MCP_INPUT' })).toEqual({ note: null })
    expect(pipe.priority).toBe(TPipePriority.BEFORE_VALIDATE)
  })

  it('leaves everything else alone: there null can mean "clear this field"', () => {
    const body = { limit: null }
    expect(run(dropNullsPipe(), body, { type, paramSource: 'BODY' })).toBe(body)
    expect(run(dropNullsPipe(), body, { type })).toBe(body)
    expect(run(dropNullsPipe(), body, { type: Object, paramSource: 'MCP_INPUT' })).toBe(body)
    expect(run(dropNullsPipe(), body, undefined)).toBe(body)
  })

  it('takes other sources', () => {
    const pipe = dropNullsPipe({ sources: ['BODY'] })
    expect(run(pipe, { limit: null }, { type, paramSource: 'BODY' })).toEqual({})
  })
})
