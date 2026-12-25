import { beforeEach, describe, expect, it } from 'vitest'

import type { TAtscriptAnnotatedType } from '../runtime/annotated-type'
import { $alias, defineAnnotatedType, probedReads, staleReads } from './order-probe'

/** A class as a generated module declares it: its def is empty until its chain runs. */
const declared = (id: string) =>
  ({
    __is_atscript_annotated_type: true,
    type: {},
    metadata: new Map(),
    id,
  }) as unknown as TAtscriptAnnotatedType

describe('order probe', () => {
  beforeEach(() => {
    probedReads.length = 0
  })

  it('accepts a type read before its chain ran, which fills its def in place', () => {
    const A = declared('A')
    const B = declared('B')
    defineAnnotatedType('object', B).prop('a', defineAnnotatedType().ref(A).$type)
    expect(staleReads()).toEqual(['A (never built)'])
    defineAnnotatedType('object', A).prop('x', defineAnnotatedType().designType('string').$type)
    $alias(declared('X'), A, ['x'])
    expect(probedReads).toHaveLength(2)
    expect(staleReads()).toEqual([])
  })

  it('names a type whose def was replaced after the read', () => {
    const A = declared('A')
    defineAnnotatedType('object', A).prop('x', defineAnnotatedType().designType('string').$type)
    defineAnnotatedType().ref(A, ['x'])
    defineAnnotatedType().type(A)
    A.type = { ...A.type }
    expect(staleReads()).toEqual(['A (replaced afterwards)'])
  })
})
