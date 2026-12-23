import { createRequire } from 'node:module'

import { describe, expect, it } from 'vitest'

import { defineAnnotatedType as $, type TAtscriptAnnotatedType } from '../runtime/annotated-type'
import { LayerMap } from '../runtime/layers'
import { Validator } from '../runtime/validator'

// The Vue of the docs' VitePress.
const fromRoot = createRequire(import.meta.url)
const { reactive, isReactive } = createRequire(fromRoot.resolve('vitepress'))('vue') as {
  reactive: <T extends object>(value: T) => T
  isReactive: (value: unknown) => boolean
}

const meta = (n: TAtscriptAnnotatedType) => n.metadata as unknown as Map<string, unknown>

describe('a type inside a Vue reactive object', () => {
  const name = $().designType('string').tags('string').annotate('meta.label', 'Name').$type
  const Form = $('object').prop(
    'name',
    $().ref(name).annotate('expect.minLength', { length: 2 }).$type
  ).$type
  const held = reactive({ def: Form }).def as typeof Form
  const heldName = held.type.props.get('name')!

  it('has its metadata maps as they are', () => {
    expect(isReactive(held)).toBe(true)
    expect(meta(heldName)).toBeInstanceOf(LayerMap)
    expect(isReactive(meta(heldName))).toBe(false)
    expect([...meta(heldName).keys()].sort()).toEqual(['expect.minLength', 'meta.label'])
  })

  it('is a base for another type', () => {
    const derived = $().ref(heldName).annotate('meta.description', 'x').$type
    expect([...meta(derived).keys()].sort()).toEqual([
      'expect.minLength',
      'meta.description',
      'meta.label',
    ])
    expect(meta(derived).get('meta.label')).toBe('Name')
  })

  it('validates', () => {
    expect(new Validator(held).validate({ name: 'ab' }, true)).toBe(true)
    expect(new Validator(held).validate({ name: 'a' }, true)).toBe(false)
  })
})
