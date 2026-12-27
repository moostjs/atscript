import { describe, it, expect } from 'vitest'

import { defineAnnotatedType, type TAtscriptAnnotatedType } from './runtime/annotated-type'
import {
  Validator,
  ValidatorError,
  type TValidatorPlugin,
  type TValidatorPluginContext,
} from './runtime/validator'

describe('Validator at primitives', () => {
  it('should validate primitive string', () => {
    const validator = new Validator(defineAnnotatedType().designType('string').$type)
    expect(validator.validate('hello', true)).toBe(true)
    expect(validator.validate(123, true)).toBe(false)
    expect(validator.validate(true, true)).toBe(false)
    expect(validator.validate(undefined, true)).toBe(false)
    expect(validator.validate(null, true)).toBe(false)
  })
  it('should validate primitive number', () => {
    const validator = new Validator(defineAnnotatedType().designType('number').$type)
    expect(validator.validate('hello', true)).toBe(false)
    expect(validator.validate(123, true)).toBe(true)
    expect(validator.validate(true, true)).toBe(false)
    expect(validator.validate(undefined, true)).toBe(false)
    expect(validator.validate(null, true)).toBe(false)
  })
  it('should validate primitive boolean', () => {
    const validator = new Validator(defineAnnotatedType().designType('boolean').$type)
    expect(validator.validate('hello', true)).toBe(false)
    expect(validator.validate(123, true)).toBe(false)
    expect(validator.validate(true, true)).toBe(true)
    expect(validator.validate(undefined, true)).toBe(false)
    expect(validator.validate(null, true)).toBe(false)
  })
  it('should validate primitive string literal', () => {
    const validator = new Validator(defineAnnotatedType().designType('string').value('test').$type)
    expect(validator.validate('hello', true)).toBe(false)
    expect(validator.validate(123, true)).toBe(false)
    expect(validator.validate('test', true)).toBe(true)
  })
  it('should validate primitive number literal', () => {
    const validator = new Validator(defineAnnotatedType().designType('number').value(7).$type)
    expect(validator.validate('hello', true)).toBe(false)
    expect(validator.validate(123, true)).toBe(false)
    expect(validator.validate(7, true)).toBe(true)
  })
  it('should validate primitive decimal', () => {
    const validator = new Validator(defineAnnotatedType().designType('decimal').$type)

    // accepted
    expect(validator.validate('0', true)).toBe(true)
    expect(validator.validate('0.000', true)).toBe(true)
    expect(validator.validate('-0', true)).toBe(true)
    expect(validator.validate('123', true)).toBe(true)
    expect(validator.validate('-12.34', true)).toBe(true)
    expect(validator.validate('+5', true)).toBe(true)

    // rejected: empty / malformed strings
    expect(validator.validate('', true)).toBe(false)
    expect(validator.validate('abc', true)).toBe(false)
    expect(validator.validate('.5', true)).toBe(false)
    expect(validator.validate('5.', true)).toBe(false)
    expect(validator.validate('1.2.3', true)).toBe(false)
    expect(validator.validate(' 1.5 ', true)).toBe(false)
    expect(validator.validate('1,000', true)).toBe(false)
    expect(validator.validate('1e3', true)).toBe(false)
    expect(validator.validate('NaN', true)).toBe(false)
    expect(validator.validate('-Infinity', true)).toBe(false)

    // rejected: wrong type
    expect(validator.validate(123, true)).toBe(false)
    expect(validator.validate(0.5, true)).toBe(false)
    expect(validator.validate(true, true)).toBe(false)
    expect(validator.validate(null, true)).toBe(false)
    expect(validator.validate(undefined, true)).toBe(false)
  })
})

describe('Validator at objects', () => {
  const simpleObj = defineAnnotatedType('object')
    .prop('name', defineAnnotatedType().designType('string').$type)
    .prop('age', defineAnnotatedType().designType('number').$type)
  it('should validate object', () => {
    const t = simpleObj
    const validator = new Validator(t.$type)
    expect(validator.validate({ name: 'John', age: 30 }, true)).toBe(true)
    expect(validator.validate({ name: 'John', age: '30' }, true)).toBe(false)
    expect(validator.validate({ name: 'John', age: 30, email: 'test@test.com' }, true)).toBe(false)
  })
  it('should validate object with optional', () => {
    const t = defineAnnotatedType('object')
      .prop('name', defineAnnotatedType().designType('string').$type)
      .prop('age', defineAnnotatedType().designType('number').$type)
      .prop('email', defineAnnotatedType().optional().designType('string').$type)
    const validator = new Validator(t.$type)
    expect(validator.validate({ name: 'John', age: 30 }, true)).toBe(true)
    expect(validator.validate({ name: 'John', age: '30' }, true)).toBe(false)
    expect(validator.validate({ name: 'John', age: 30, email: 'test@test.com' }, true)).toBe(true)
  })
  const deepObjectType = defineAnnotatedType('object')
    .prop('name', defineAnnotatedType().designType('string').$type)
    .prop('age', defineAnnotatedType().designType('number').$type)
    .prop(
      'address',
      defineAnnotatedType('object')
        .prop('street', defineAnnotatedType().designType('string').$type)
        .prop('city', defineAnnotatedType().designType('string').$type)
        .prop('state', defineAnnotatedType().designType('string').$type)
        .prop('zip', defineAnnotatedType().designType('number').$type).$type
    )

  it('should validate nested objects', () => {
    const t = deepObjectType
    const validator = new Validator(t.$type)
    expect(
      validator.validate(
        {
          name: 'John',
          age: 30,
          address: { street: '123 Main St', city: 'Anytown', state: 'CA', zip: 12345 },
        },
        true
      )
    ).toBe(true)
    expect(
      validator.validate(
        {
          name: 'John',
          age: 30,
          address: { street: '123 Main St', city: 'Anytown', state: 'CA', zip: '12345' },
        },
        true
      )
    ).toBe(false)
  })

  it('should validate object with skipList', () => {
    const t = deepObjectType
    const validator = new Validator(t.$type, { skipList: new Set(['age', 'address.street']) })

    const result = validator.validate(
      {
        name: 'John',
        address: { city: 'Anytown', state: 'CA', zip: 12345 },
      },
      true
    )
    expect(result).toBe(true)
  })

  it('should validate object with partial option', () => {
    const t = deepObjectType
    const validator = new Validator(t.$type, { partial: true })
    expect(validator.validate({}, true)).toBe(true)
    expect(validator.validate({ address: {} }, true)).toBe(false)
  })

  it('should validate object with deep partial option', () => {
    const t = deepObjectType
    const validator = new Validator(t.$type, { partial: 'deep' })
    expect(validator.validate({}, true)).toBe(true)
    expect(validator.validate({ address: {} }, true)).toBe(true)
  })

  it('should validate object ignoring unknown props', () => {
    const t = simpleObj
    const validator = new Validator(t.$type, { unknownProps: 'ignore' })
    expect(validator.validate({ name: 'John', age: 25 }, true)).toBe(true)
    expect(validator.validate({ name: 'John', age: 25, dummy: true }, true)).toBe(true)
  })

  it('should validate object stripping unknown props', () => {
    const t = simpleObj
    const validator = new Validator(t.$type, { unknownProps: 'strip' })
    const o = { name: 'John', age: 25, dummy: true }
    expect(validator.validate(o, true)).toBe(true)
    expect(o.dummy).toBeUndefined()
  })

  it('should not mutate value when strip fails in union branch', () => {
    const cardType = defineAnnotatedType('object')
      .prop('number', defineAnnotatedType().designType('string').$type)
      .prop('holderName', defineAnnotatedType().designType('string').$type)
    const paypalType = defineAnnotatedType('object').prop(
      'email',
      defineAnnotatedType().designType('string').$type
    )
    const unionType = defineAnnotatedType('union').item(cardType.$type).item(paypalType.$type)
    const rootType = defineAnnotatedType('object').prop('payment', unionType.$type)
    const validator = new Validator(rootType.$type, { unknownProps: 'strip' })
    const data = { payment: { email: 'test@test.com' } }
    expect(validator.validate(data, true)).toBe(true)
    expect(data.payment.email).toBe('test@test.com')
  })

  it('should strip unknown props from the matching union branch', () => {
    const cardType = defineAnnotatedType('object').prop(
      'number',
      defineAnnotatedType().designType('string').$type
    )
    const paypalType = defineAnnotatedType('object').prop(
      'email',
      defineAnnotatedType().designType('string').$type
    )
    const unionType = defineAnnotatedType('union').item(cardType.$type).item(paypalType.$type)
    const rootType = defineAnnotatedType('object').prop('payment', unionType.$type)
    const validator = new Validator(rootType.$type, { unknownProps: 'strip' })
    const data = { payment: { email: 'test@test.com', extra: 'junk' } as any }
    expect(validator.validate(data, true)).toBe(true)
    expect(data.payment.email).toBe('test@test.com')
    expect(data.payment.extra).toBeUndefined()
  })

  it('should validate object with wildcard props', () => {
    const t = defineAnnotatedType('object').propPattern(
      /./,
      defineAnnotatedType().designType('string').$type
    )
    const validator = new Validator(t.$type)
    expect(validator.validate({ name: 'John', age: 30 }, true)).toBe(false)
    expect(validator.validate({ name: 'John', age: '30' }, true)).toBe(true)
  })

  it('should validate object with mixed wildcard and static props', () => {
    const t = defineAnnotatedType('object')
      .prop('name', defineAnnotatedType().designType('string').$type)
      .prop('age', defineAnnotatedType().designType('number').$type)
      .propPattern(/./, defineAnnotatedType().designType('boolean').$type)
    const validator = new Validator(t.$type)
    validator.validate({ name: 'John', age: 30 }, true)
    expect(validator.errors).toEqual([])
    expect(validator.validate({ name: 'John' }, true)).toBe(false)
    expect(validator.validate({ name: 'John', age: 30, str: 'str' }, true)).toBe(false)
    expect(validator.validate({ name: 'John', age: 30, bool: true }, true)).toBe(true)
    expect(validator.validate({ name: 'John', age: 30, bool: false }, true)).toBe(true)
  })

  it('should skip phantom props during validation and treat them as unknown keys', () => {
    const t = defineAnnotatedType('object')
      .prop('name', defineAnnotatedType().designType('string').$type)
      .prop('info', defineAnnotatedType().designType('phantom').$type)
      .prop('age', defineAnnotatedType().designType('number').$type)
    const validator = new Validator(t.$type)
    // Phantom props are not recognized — object with only real fields passes
    expect(validator.validate({ name: 'John', age: 30 }, true)).toBe(true)
    // Data with a phantom prop name is treated as unexpected property
    expect(validator.validate({ name: 'John', age: 30, info: 'text' }, true)).toBe(false)
  })

  it('should validate phantom designType as always passing', () => {
    const validator = new Validator(defineAnnotatedType().designType('phantom').$type)
    expect(validator.validate(undefined, true)).toBe(true)
    expect(validator.validate('anything', true)).toBe(true)
    expect(validator.validate(42, true)).toBe(true)
  })
})

describe('Validator at tuples', () => {
  it('should validate tuple', () => {
    const t = defineAnnotatedType('tuple')
      .item(defineAnnotatedType().designType('string').$type)
      .item(defineAnnotatedType().designType('number').$type)
    const validator = new Validator(t.$type)
    expect(validator.validate(['hello', 123], true)).toBe(true)
    expect(validator.validate(['hello', '123'], true)).toBe(false)
    expect(validator.validate(['hello', 123, 'test'], true)).toBe(false)
  })
})

describe('Validator at arrays', () => {
  it('should validate array', () => {
    const t = defineAnnotatedType('array').of(defineAnnotatedType().designType('string').$type)
    const validator = new Validator(t.$type)
    expect(validator.validate(['hello', 'world'], true)).toBe(true)
    expect(validator.validate(['hello', 123], true)).toBe(false)
    expect(validator.validate(['hello', {}], true)).toBe(false)
  })

  it('uniqueItems: a BigInt in the list is a wrong type, not a crash', () => {
    const item = defineAnnotatedType().designType('number')
    const t = defineAnnotatedType('array').of(item.$type).annotate('expect.array.uniqueItems', true)
    const validator = new Validator(t.$type)
    expect(validator.validate([1n, 2], true)).toBe(false)
    expect(validator.errors).toMatchObject([{ path: '0', code: 'TYPE' }])
  })

  it('unique items by key: an item without its key is reported by its own validation', () => {
    const str = () => defineAnnotatedType().designType('string')
    const item = defineAnnotatedType('object')
      .prop('id', str().annotate('expect.array.key', true).$type)
      .prop('part', str().annotate('expect.array.key', true).$type)
    const t = defineAnnotatedType('array').of(item.$type).annotate('expect.array.uniqueItems', true)
    const validator = new Validator(t.$type)
    const errorsOf = (value: unknown) => {
      validator.validate(value, true)
      return validator.errors.map(e => `${e.path}: ${e.code}`)
    }
    expect(errorsOf([null])).toEqual(['0: TYPE_OBJECT'])
    expect(errorsOf(['x', 'x'])).toEqual(['0: TYPE_OBJECT', '1: TYPE_OBJECT'])
    expect(errorsOf([{ id: 'a' }, { id: 'a' }])).toEqual(['0.part: TYPE', '1.part: TYPE'])
    expect(errorsOf([null, { id: 'a', part: 'b' }, { id: 'a', part: 'b' }])).toEqual([
      '2: UNIQUE_ITEMS',
    ])
  })

  it("unique items: the order of an object's keys does not matter, that of an array does", () => {
    const t = defineAnnotatedType('array')
      .of(defineAnnotatedType().designType('any').$type)
      .annotate('expect.array.uniqueItems', true)
    const validator = new Validator(t.$type)
    expect(
      validator.validate(
        [
          { a: 1, b: { c: 1, d: 2 } },
          { b: { d: 2, c: 1 }, a: 1 },
        ],
        true
      )
    ).toBe(false)
    expect(validator.errors[0]).toMatchObject({ path: '1', code: 'UNIQUE_ITEMS' })
    expect(
      validator.validate([{ a: [1, 2] }, { a: [2, 1] }, { a: [1] }, { b: [1, 2] }], true)
    ).toBe(true)
  })

  it('unique items: a text, a number, a date and keys that are numbers', () => {
    const t = defineAnnotatedType('array')
      .of(defineAnnotatedType().designType('any').$type)
      .annotate('expect.array.uniqueItems', true)
    const validator = new Validator(t.$type)
    const duplicateAt = (...items: unknown[]) =>
      validator.validate(items, true) ? undefined : validator.errors[0].path
    expect(duplicateAt('1', 1, true, 'true', null, 'null', '"1"')).toBeUndefined()
    expect(duplicateAt('a', 'b', 'a')).toBe('2')
    expect(duplicateAt(1, 2, 1)).toBe('2')
    // WHY: the text of an item is made from a copy: it must say what JSON.stringify would
    expect(duplicateAt({ 9: 1, 10: 2, b: 3 }, { b: 3, 10: 2, 9: 1 })).toBe('1')
    expect(duplicateAt({ a: { x: 1, y: 2 } }, { a: { y: 2, x: 1 } })).toBe('1')
    expect(duplicateAt({ a: 1, b: 2 }, { a: 2, b: 1 }, { b: 2, a: 1 })).toBe('2')
    expect(duplicateAt({ at: new Date(5) }, { at: new Date(6) }, { at: new Date(5) })).toBe('2')
    const evil = (id: number) => JSON.parse(`{ "__proto__": { "id": ${id} } }`)
    expect(duplicateAt({}, evil(1), evil(2), evil(1))).toBe('3')
    expect(duplicateAt([undefined], [], [null])).toBe('2')
    const parsed = (text: string) => ({ n: 0, toJSON: () => JSON.parse(text) })
    expect(duplicateAt(parsed('{ "a": 1, "b": 2 }'), { b: 2, a: 1 })).toBe('1')
  })
})

describe('Validator at union', () => {
  it('should validate union', () => {
    const t = defineAnnotatedType('union')
      .item(defineAnnotatedType().designType('string').$type)
      .item(defineAnnotatedType().designType('number').$type)
    const validator = new Validator(t.$type)
    expect(validator.validate('hello', true)).toBe(true)
    expect(validator.validate(123, true)).toBe(true)
    expect(validator.validate(true, true)).toBe(false)
  })
})

describe('Validator @meta.required', () => {
  it('should reject empty string', () => {
    const t = defineAnnotatedType().designType('string').annotate('meta.required', true)
    const validator = new Validator(t.$type)
    expect(validator.validate('', true)).toBe(false)
    expect(validator.errors[0].message).toBe('Must not be empty')
  })

  it('should reject whitespace-only string', () => {
    const t = defineAnnotatedType().designType('string').annotate('meta.required', true)
    const validator = new Validator(t.$type)
    expect(validator.validate('   ', true)).toBe(false)
    expect(validator.validate(' \t\n ', true)).toBe(false)
  })

  it('should accept non-empty string', () => {
    const t = defineAnnotatedType().designType('string').annotate('meta.required', true)
    const validator = new Validator(t.$type)
    expect(validator.validate('hello', true)).toBe(true)
    expect(validator.validate(' a', true)).toBe(true)
  })

  it('should use custom error message', () => {
    const t = defineAnnotatedType()
      .designType('string')
      .annotate('meta.required', { message: 'Name is required' })
    const validator = new Validator(t.$type)
    expect(validator.validate('', true)).toBe(false)
    expect(validator.errors[0].message).toBe('Name is required')
  })

  it('should reject false for boolean', () => {
    const t = defineAnnotatedType().designType('boolean').annotate('meta.required', true)
    const validator = new Validator(t.$type)
    expect(validator.validate(false, true)).toBe(false)
    expect(validator.errors[0].message).toBe('Must be checked')
  })

  it('should accept true for boolean', () => {
    const t = defineAnnotatedType().designType('boolean').annotate('meta.required', true)
    const validator = new Validator(t.$type)
    expect(validator.validate(true, true)).toBe(true)
  })

  it('should use custom error message for boolean', () => {
    const t = defineAnnotatedType()
      .designType('boolean')
      .annotate('meta.required', { message: 'You must accept the terms' })
    const validator = new Validator(t.$type)
    expect(validator.validate(false, true)).toBe(false)
    expect(validator.errors[0].message).toBe('You must accept the terms')
  })
})

describe('Validator external context', () => {
  it('should pass context to plugin and clean up after validation', () => {
    const captured: unknown[] = []
    const plugin: TValidatorPlugin = (ctx: TValidatorPluginContext) => {
      captured.push(ctx.context)
      return true
    }
    const def = defineAnnotatedType().designType('string').$type
    const validator = new Validator(def, { plugins: [plugin] })

    validator.validate('a', true, { role: 'admin' })
    expect(captured).toEqual([{ role: 'admin' }])

    validator.validate('b', true, 42)
    expect(captured).toEqual([{ role: 'admin' }, 42])

    validator.validate('c', true)
    expect(captured).toEqual([{ role: 'admin' }, 42, undefined])
  })

  it('should have context undefined when not provided', () => {
    let seen: unknown = 'NOT_SET'
    const plugin: TValidatorPlugin = (ctx: TValidatorPluginContext) => {
      seen = ctx.context
      return undefined // fall through to default validation
    }
    const def = defineAnnotatedType().designType('string').$type
    const validator = new Validator(def, { plugins: [plugin] })

    validator.validate('hello', true)
    expect(seen).toBeUndefined()
  })
})

describe('Validator plugin verdict without an error', () => {
  const str = defineAnnotatedType().designType('string').$type
  const invalid = { path: '', message: 'Invalid value', code: 'CUSTOM', params: {}, custom: true }

  it('is reported as one error at the root', () => {
    const type = defineAnnotatedType('object').prop('a', str).$type
    const reject: TValidatorPlugin = (_, def) => (def === str ? false : undefined)
    for (const [def, value] of [
      [str, 'x'],
      [type, { a: 'x' }],
    ] as const) {
      const validator = new Validator(def, { plugins: [reject] })
      expect(validator.validate(value, true)).toBe(false)
      expect(validator.errors).toEqual([invalid])
      expect(() => validator.validate(value)).toThrow(ValidatorError)
    }
  })

  it('adds nothing when an error is reported', () => {
    const type = defineAnnotatedType('object').prop('a', str).prop('b', str).$type
    const reject: TValidatorPlugin = ctx => (ctx.path === 'a' ? false : undefined)
    const validator = new Validator(type, { plugins: [reject] })
    expect(validator.validate({ a: 'x', b: 1 }, true)).toBe(false)
    expect(validator.errors.map(e => e.path)).toEqual(['b'])
  })
})

describe('Validator plugin root', () => {
  it('exposes the type the validator was created for on every node, before replace', () => {
    const street = defineAnnotatedType().designType('string').$type
    const address = defineAnnotatedType('object').prop('street', street).$type
    const root = defineAnnotatedType('object').prop('address', address).$type
    const seen: Array<[string, unknown, unknown]> = []
    const plugin: TValidatorPlugin = (ctx, def) => {
      seen.push([ctx.path, ctx.root, def])
      return undefined
    }
    const replace = (d: TAtscriptAnnotatedType) => (d === root ? { ...root } : d)
    const validator = new Validator(root, { plugins: [plugin], replace })
    expect(validator.validate({ address: { street: 'Main' } }, true)).toBe(true)
    expect(seen.map(([path]) => path)).toEqual(['', 'address', 'address.street'])
    for (const [, r] of seen) {
      expect(r).toBe(root)
    }
    expect(seen[0][2]).not.toBe(root)
    expect(seen[2][2]).toBe(street)
  })
})

describe('Validator non-finite numbers', () => {
  const bad = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]
  const expectRejected = (validator: Validator<any>, value: unknown, msg: string) => {
    expect(validator.validate(value, true)).toBe(false)
    expect(validator.errors[0]?.message).toBe(msg)
  }
  const num = () => defineAnnotatedType().designType('number')

  it.each(bad)('rejects %s for plain number with exact message', n => {
    expectRejected(new Validator(num().$type), n, `Expected finite number, got ${n}`)
  })

  it('rejects non-finite for optional number (non-null value)', () => {
    const t = defineAnnotatedType('object').prop('n', num().optional().$type)
    const v = new Validator(t.$type)
    for (const n of bad) {
      expect(v.validate({ n }, true)).toBe(false)
      expect(v.errors[0]).toMatchObject({
        path: 'n',
        message: `Expected finite number, got ${n}`,
      })
    }
    expect(v.validate({}, true)).toBe(true)
    expect(v.validate({ n: undefined }, true)).toBe(true)
  })

  it('rejects non-finite with min, max and int', () => {
    const min = new Validator(num().annotate('expect.min', { minValue: 0 } as any).$type)
    const max = new Validator(num().annotate('expect.max', { maxValue: 10 } as any).$type)
    const int = new Validator(num().annotate('expect.int', true).$type)
    for (const n of bad) {
      for (const v of [min, max, int]) {
        expectRejected(v, n, `Expected finite number, got ${n}`)
      }
    }
  })

  it('rejects non-finite for number.timestamp-style number primitives', () => {
    const t = num().tags('number', 'timestamp', 'number.timestamp').$type
    const v = new Validator(t)
    for (const n of bad) {
      expectRejected(v, n, `Expected finite number, got ${n}`)
    }
    expect(v.validate(1_700_000_000_000, true)).toBe(true)
  })

  it('rejects non-finite in union, array and tuple items', () => {
    const union = new Validator(
      defineAnnotatedType('union')
        .item(num().$type)
        .item(defineAnnotatedType().designType('string').$type).$type
    )
    const arr = new Validator(defineAnnotatedType('array').of(num().$type).$type)
    const tuple = new Validator(
      defineAnnotatedType('tuple')
        .item(defineAnnotatedType().designType('string').$type)
        .item(num().$type).$type
    )
    for (const n of bad) {
      expect(union.validate(n, true)).toBe(false)
      expect(arr.validate([1, n], true)).toBe(false)
      expect(arr.errors[0]).toMatchObject({
        path: '1',
        message: `Expected finite number, got ${n}`,
      })
      expect(tuple.validate(['a', n], true)).toBe(false)
      expect(tuple.errors[0]?.message).toBe(`Expected finite number, got ${n}`)
    }
    expect(union.validate('x', true)).toBe(true)
  })

  it('keeps 0, -0, fractions and extremes valid', () => {
    const v = new Validator(num().$type)
    for (const n of [0, -0, 1.5, -2.25, Number.MAX_VALUE, Number.MIN_VALUE]) {
      expect(v.validate(n, true)).toBe(true)
    }
  })

  it('lets a plugin opt in to non-finite values', () => {
    const allow: TValidatorPlugin = (_ctx, _def, value) =>
      typeof value === 'number' && !Number.isFinite(value) ? true : undefined
    const v = new Validator(num().$type, { plugins: [allow] })
    expect(v.validate(Number.NaN, true)).toBe(true)
    expect(v.validate(Number.POSITIVE_INFINITY, true)).toBe(true)
  })
})

describe('Validator zero bounds', () => {
  const num = (key: string, bound: unknown) =>
    defineAnnotatedType()
      .designType('number')
      .annotate(key as any, bound as any).$type
  const str = (key: string, bound: unknown) =>
    defineAnnotatedType()
      .designType('string')
      .annotate(key as any, bound as any).$type
  const arr = (key: string, bound: unknown) =>
    defineAnnotatedType('array')
      .of(defineAnnotatedType().designType('string').$type)
      .annotate(key as any, bound as any).$type

  // Both the bare-number and the object form; each type is checked at the top level and
  // nested in an object so the pre-check and the error-collecting walk are both covered.
  const cases: Array<[string, (b: unknown) => any, unknown, unknown, string]> = [
    ['expect.min 0', b => num('expect.min', b), 0, -1, 'Expected minimum 0, got -1'],
    ['expect.max 0', b => num('expect.max', b), 0, 1, 'Expected maximum 0, got 1'],
    [
      'expect.exclusiveMin 0',
      b => num('expect.exclusiveMin', b),
      0.001,
      0,
      'Expected greater than 0, got 0',
    ],
    [
      'expect.exclusiveMax 0',
      b => num('expect.exclusiveMax', b),
      -0.001,
      0,
      'Expected less than 0, got 0',
    ],
    [
      'string expect.maxLength 0',
      b => str('expect.maxLength', b),
      '',
      'a',
      'Expected maximum length of 0 characters, got 1 characters',
    ],
    [
      'array expect.maxLength 0',
      b => arr('expect.maxLength', b),
      [],
      ['a'],
      'Expected maximum length of 0 items, got 1 items',
    ],
  ]
  const fields: Record<string, string> = {
    'expect.min': 'minValue',
    'expect.max': 'maxValue',
    'expect.exclusiveMin': 'exclusiveMinValue',
    'expect.exclusiveMax': 'exclusiveMaxValue',
  }
  const forms = (name: string, bound: number) => [
    bound,
    { [fields[name.split(' ')[0]] ?? 'length']: bound },
  ]

  for (const [name, make, ok, bad, message] of cases) {
    for (const bound of forms(name, 0)) {
      it(`${name} (${typeof bound === 'number' ? 'number' : 'object'} form) is enforced`, () => {
        const t = make(bound)
        const top = new Validator(t)
        expect(top.validate(ok, true)).toBe(true)
        expect(top.validate(bad, true)).toBe(false)
        expect(top.errors).toMatchObject([{ path: '', message }])

        const nested = new Validator(defineAnnotatedType('object').prop('v', t).$type)
        expect(nested.validate({ v: ok }, true)).toBe(true)
        expect(nested.validate({ v: bad }, true)).toBe(false)
        expect(nested.errors).toMatchObject([{ path: 'v', message }])
      })
    }
  }

  it('expect.minLength 0 accepts empty strings and arrays', () => {
    expect(new Validator(str('expect.minLength', 0)).validate('', true)).toBe(true)
    expect(new Validator(arr('expect.minLength', 0)).validate([], true)).toBe(true)
  })

  it('a zero bound inside a union branch steers branch selection', () => {
    const t = defineAnnotatedType('union')
      .item(num('expect.max', 0))
      .item(defineAnnotatedType().designType('string').$type).$type
    const v = new Validator(t)
    expect(v.validate(-5, true)).toBe(true)
    expect(v.validate(5, true)).toBe(false)
  })
})

// Default messages and both annotation forms are covered by 'Validator zero bounds'.
describe('Validator exclusive number bounds', () => {
  const num = () => defineAnnotatedType().designType('number')
  it('reports custom messages', () => {
    const t = defineAnnotatedType('object').prop(
      'p',
      num()
        .annotate('expect.exclusiveMin', { exclusiveMinValue: 0, message: 'above zero' })
        .annotate('expect.exclusiveMax', { exclusiveMaxValue: 1, message: 'below one' }).$type
    ).$type
    const v = new Validator(t)
    expect(v.validate({ p: 0.5 }, true)).toBe(true)
    expect(v.validate({ p: 0 }, true)).toBe(false)
    expect(v.errors).toMatchObject([{ path: 'p', message: 'above zero' }])
    expect(v.validate({ p: 1 }, true)).toBe(false)
    expect(v.errors).toMatchObject([{ path: 'p', message: 'below one' }])
  })

  it('combines with inclusive bounds (both enforced)', () => {
    const v = new Validator(
      num()
        .annotate('expect.min', { minValue: 0 })
        .annotate('expect.exclusiveMin', { exclusiveMinValue: 0 }).$type
    )
    expect(v.validate(0, true)).toBe(false)
    expect(v.validate(1, true)).toBe(true)
  })
})

describe('Validator union-level constraints', () => {
  const $ = defineAnnotatedType
  const nul = () => $().designType('null').$type
  const lit = (v: number) => $().designType('number').value(v).$type

  it('applies constraints annotated on a nullable union to non-null values', () => {
    const t = $('object').prop(
      'a',
      $('union')
        .item($().designType('number').$type)
        .item(nul())
        .annotate('expect.min', { minValue: 0 })
        .annotate('expect.max', { maxValue: 10, message: 'too big' }).$type
    ).$type
    const v = new Validator(t)
    expect(v.validate({ a: null }, true)).toBe(true)
    expect(v.validate({ a: 5 }, true)).toBe(true)
    expect(v.validate({ a: -5 }, true)).toBe(false)
    expect(v.errors).toMatchObject([{ path: 'a', message: 'Expected minimum 0, got -5' }])
    expect(v.validate({ a: 50 }, true)).toBe(false)
    expect(v.errors).toMatchObject([{ path: 'a', message: 'too big' }])
  })

  it('does not apply them to literal (enum) members', () => {
    const t = $('union').item(lit(1)).item(lit(5)).item(lit(9)).annotate('expect.max', {
      maxValue: 5,
    }).$type
    expect(new Validator(t).validate(9, true)).toBe(true)
  })
})

describe('Validator @meta.required on optional fields', () => {
  const $ = defineAnnotatedType
  const make = (required: unknown) =>
    $('object').prop(
      'name',
      $().designType('string').annotate('meta.required', required).optional().$type
    ).$type

  it('rejects null but allows omission', () => {
    const v = new Validator(make(true))
    expect(v.validate({}, true)).toBe(true)
    expect(v.validate({ name: undefined }, true)).toBe(true)
    expect(v.validate({ name: null }, true)).toBe(false)
    expect(v.errors).toMatchObject([{ path: 'name', message: 'Must not be empty' }])
  })

  it('uses the custom message', () => {
    const v = new Validator(make({ message: 'Name please' }))
    expect(v.validate({ name: null }, true)).toBe(false)
    expect(v.errors).toMatchObject([{ path: 'name', message: 'Name please' }])
  })

  it('accepts null when the optional type is nullable', () => {
    const t = $('object').prop(
      'name',
      $('union')
        .item($().designType('string').$type)
        .item($().designType('null').$type)
        .annotate('meta.required', true)
        .optional().$type
    ).$type
    expect(new Validator(t).validate({ name: null }, true)).toBe(true)
  })

  it('accepts null on optional fields without @meta.required', () => {
    const t = $('object').prop('name', $().designType('string').optional().$type).$type
    expect(new Validator(t).validate({ name: null }, true)).toBe(true)
  })
})
