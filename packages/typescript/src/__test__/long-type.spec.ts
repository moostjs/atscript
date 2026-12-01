import { AnnotationSpec } from '@atscript/core'
import Ajv from 'ajv'
import { describe, expect, it } from 'vitest'

import { boundCheck, compileType } from '../../test/compiled-engine'
import {
  defineAnnotatedType as $,
  type TAtscriptAnnotatedType,
  type TAtscriptTypeFinal,
  type TAtscriptTypeObject,
} from '../runtime/annotated-type'
import { coerceForType } from '../runtime/coerce'
import { createDataFromAnnotatedType } from '../runtime/default-value'
import { buildJsonSchema } from '../runtime/json-schema'
import { normalizeForType } from '../runtime/normalize'
import { deserializeAnnotatedType, serializeAnnotatedType } from '../runtime/serialize'
import { Validator } from '../runtime/validator'
import { fastCheckPasses } from '../runtime/validator-fast-check'
import { isLongText, LONG_RE } from '../runtime/validator-keys'
import { WalkValidator } from '../test-utils'
import { tmpBuilder } from './tmp-build'

/*
 * `long`: a signed 64-bit integer whose JS value is its canonical text (`0` or `-?[1-9]\d*`,
 * -2^63 … 2^63-1). Strict input: a JS number, `+`, leading zeros, `-0` and out-of-range text are
 * refused by every validator engine. It travels as designType `long` (served types, codegen).
 */

const long = () => $().designType('long').tags('long')
const obj = (props: Record<string, TAtscriptAnnotatedType>) => {
  const h = $('object')
  for (const [k, v] of Object.entries(props)) {
    h.prop(k, v)
  }
  return h
}

const ACCEPTED = [
  '0',
  '1',
  '-1',
  '42',
  '9007199254740993', // (2^53 + 1: a JS number rounds it)
  '999999999999999999', // (18 digits)
  '-999999999999999999',
  '1000000000000000000', // (19 digits)
  '9223372036854775807', // 2^63 - 1
  '-9223372036854775808', // -2^63
  '-9223372036854775807',
  '9223372036854775806',
]

const REFUSED: Array<[value: unknown, code: string]> = [
  ['9223372036854775808', 'LONG_FORMAT'], // 2^63
  ['-9223372036854775809', 'LONG_FORMAT'], // -2^63 - 1
  ['9999999999999999999', 'LONG_FORMAT'],
  ['10000000000000000000', 'LONG_FORMAT'], // (20 digits)
  ['-10000000000000000000', 'LONG_FORMAT'],
  ['+5', 'LONG_FORMAT'],
  ['+1', 'LONG_FORMAT'],
  ['007', 'LONG_FORMAT'],
  ['01', 'LONG_FORMAT'],
  ['00', 'LONG_FORMAT'],
  ['-0', 'LONG_FORMAT'],
  ['-', 'LONG_FORMAT'],
  ['1.5', 'LONG_FORMAT'],
  ['1.0', 'LONG_FORMAT'],
  ['1e3', 'LONG_FORMAT'],
  ['', 'LONG_FORMAT'],
  [' 1', 'LONG_FORMAT'],
  ['1 ', 'LONG_FORMAT'],
  ['0x10', 'LONG_FORMAT'],
  ['abc', 'LONG_FORMAT'],
  [5, 'TYPE_LONG'],
  [0, 'TYPE_LONG'],
  [9_007_199_254_740_992, 'TYPE_LONG'],
  [5n, 'TYPE_LONG'],
  [true, 'TYPE_LONG'],
  [{}, 'TYPE_LONG'],
]

describe('long: validator engines', () => {
  // WHY: the walk, the interpreted pre-check and the compiled check must not drift, and the
  // range edge (±2^63, ±1) is where a hand-written text comparison breaks.
  it('the walk, the interpreted pre-check and the compiled check accept and refuse alike', () => {
    const interpreted = obj({ v: long().$type }).$type
    const compiled = obj({ v: long().$type }).$type
    compileType(compiled)
    const check = boundCheck(compiled)
    expect(check).not.toBeNull()
    const walk = new WalkValidator(interpreted)
    const opts = new Validator(interpreted)['opts']
    const rows: unknown[] = []
    for (const [value, code] of [
      ...ACCEPTED.map(v => [v, undefined] as const),
      ...REFUSED.map(([v, c]) => [v, c] as const),
    ]) {
      const ok = walk.validate({ v: value }, true)
      rows.push([
        value,
        ok,
        ok ? undefined : walk.errors[0].code,
        fastCheckPasses(interpreted, { v: value }, opts),
        check!({ v: value }, 1, opts) === 1,
      ])
    }
    expect(rows).toEqual([
      ...ACCEPTED.map(v => [v, true, undefined, true, true]),
      ...REFUSED.map(([v, c]) => [v, false, c, false, false]),
    ])
  })

  // WHY: the codes and params are public (translations key on them); the value is clipped.
  it('reports TYPE_LONG for a non-string and LONG_FORMAT for bad text, with their messages', () => {
    const v = new Validator(long().$type)
    expect(v.validate(5, true)).toBe(false)
    expect(v.errors).toEqual([
      {
        path: '',
        code: 'TYPE_LONG',
        params: { actual: 'number' },
        message: 'Expected string (long), got number',
      },
    ])
    expect(v.validate('+5', true)).toBe(false)
    expect(v.errors[0]).toMatchObject({
      code: 'LONG_FORMAT',
      params: { value: '+5' },
      message:
        'Invalid long: "+5" (an integer from -9223372036854775808 to 9223372036854775807, no "+" or leading zeros)',
    })
    expect(v.validate('1'.repeat(150), true)).toBe(false)
    expect(v.errors[0].params).toEqual({ value: `${'1'.repeat(100)}…` })
  })

  // WHY: `@expect.message` replaces the type-mismatch messages of a long like a decimal's.
  it('@expect.message replaces both messages, keeping the code', () => {
    const v = new Validator(long().annotate('expect.message', 'Enter a whole number').$type)
    expect(v.validate(5, true)).toBe(false)
    expect(v.errors[0]).toMatchObject({ code: 'TYPE_LONG', message: 'Enter a whole number' })
    expect(v.validate('01', true)).toBe(false)
    expect(v.errors[0]).toMatchObject({ code: 'LONG_FORMAT', message: 'Enter a whole number' })
  })

  // WHY: `long | null` / optional take null / undefined like any nullable scalar (pre-check too).
  it('nullable and optional longs', () => {
    const t = obj({
      a: $('union').item(long().$type).item($().designType('null').$type).$type,
      b: long().optional().$type,
    }).$type
    const v = new Validator(t)
    expect(v.validate({ a: null }, true)).toBe(true)
    expect(v.validate({ a: '12', b: '-3' }, true)).toBe(true)
    expect(v.validate({ a: 12 }, true)).toBe(false)
  })

  // WHY: `isLongText` is exported for the DB layer (id guards, codecs): one rule everywhere.
  it('isLongText is the validator rule; LONG_RE leaves the range out', () => {
    for (const s of ACCEPTED) {
      expect(isLongText(s), s).toBe(true)
    }
    for (const [s] of REFUSED) {
      if (typeof s === 'string') {
        expect(isLongText(s), s).toBe(false)
      }
    }
    expect(LONG_RE.test('9223372036854775808')).toBe(true)
  })
})

describe('long: JSON schema', () => {
  const ajv = new Ajv({ strict: false })

  // WHY: a long is a JSON string with the validator's format (int64 range not expressible).
  it('is a string with the long pattern; the range is not in it', () => {
    const schema = buildJsonSchema(long().$type)
    expect(schema).toEqual({ type: 'string', pattern: LONG_RE.source })
    const check = ajv.compile(schema)
    for (const s of ACCEPTED) {
      expect(check(s), s).toBe(true)
    }
    for (const [value] of REFUSED) {
      if (typeof value !== 'string' || /^-?\d{19,}$/.test(value)) {
        continue
      }
      expect(check(value), String(value)).toBe(false)
    }
    // (documented gap: 19 digits out of the int64 range pass the schema, not the validator)
    expect(check('9223372036854775808')).toBe(true)
  })

  // WHY: the decimal path merges its format with `@expect.pattern` into allOf — long shares it.
  it('merges the format with an @expect.pattern into allOf', () => {
    const t = long().annotate('expect.pattern', { pattern: '^1' }, true).$type
    expect(buildJsonSchema(t)).toEqual({
      type: 'string',
      allOf: [{ pattern: LONG_RE.source }, { pattern: '^1' }],
    })
  })
})

describe('long: coercion, normalization, default data', () => {
  // WHY: `@Query` values are text and stay text; a JS number is not turned into a long (strict).
  it('coerce keeps text and leaves numbers for the validator to refuse', () => {
    const t = obj({ id: long().$type, n: $().designType('number').$type }).$type
    expect(coerceForType(t, { id: '9223372036854775807', n: '5' })).toEqual({
      id: '9223372036854775807',
      n: 5,
    })
    expect(coerceForType(long().$type, 42)).toBe(42)
  })

  // WHY: a long must take its text, or an intersection with a normalized string member
  // (`long & string.trimmed`) is left unnormalized.
  it('normalize: a long member takes text, the other member normalizes it', () => {
    const t = $('intersection')
      .item(long().$type)
      .item($().designType('string').annotate('normalize.trim', true).$type).$type
    expect(normalizeForType(t, ' 5 ')).toBe('5')
    expect(new Validator(t).validate(normalizeForType(t, ' 5 '), true)).toBe(true)
  })
})

describe('long: generated code and served types', () => {
  const load = tmpBuilder('atscript-long-')
  const plugin = {
    name: 'long-test',
    config() {
      return {
        annotations: {
          db: {
            default: new AnnotationSpec({
              nodeType: ['prop'],
              argument: { name: 'value', type: 'value' },
            }),
          },
        },
      }
    },
  }
  const source = `export interface Row {
  @db.default '9223372036854775807'
  big: long
  @db.default 0
  zero?: long | null
  @db.default -9007199254740991
  min: long
  @db.default 5
  either: long | number
  id: long
  ids: long[]
}`

  // WHY: a long's value argument reaches the runtime as its exact text (a number literal as its
  // quoted digits, a string literal beyond 2^53 as is), and the designType is `long`.
  it('emits designType long and value arguments as quoted digits', async () => {
    const { js, load: imp } = await load({ 'm.as': source }, [plugin])
    expect(js['m.as']).toContain('.designType("long")')
    expect(js['m.as']).toContain('"9223372036854775807"')
    expect(js['m.as']).not.toMatch(/[^"]9223372036854775807[^"]/)
    const { Row } = await imp('m.as')
    const prop = (name: string) => (Row.type as TAtscriptTypeObject).props.get(name)!
    expect(prop('big').metadata.get('db.default')).toBe('9223372036854775807')
    expect(prop('zero').metadata.get('db.default')).toBe('0')
    expect(prop('min').metadata.get('db.default')).toBe('-9007199254740991')
    // (a field that also holds numbers keeps the number)
    expect(prop('either').metadata.get('db.default')).toBe(5)
    expect((prop('id').type as TAtscriptTypeFinal).designType).toBe('long')
    expect([...(prop('id').type as TAtscriptTypeFinal).tags]).toEqual(['long'])
    // (default data: the defaults, exact; a required long without one stays out, like decimal)
    expect(createDataFromAnnotatedType(Row, { mode: 'db' })).toEqual({
      big: '9223372036854775807',
      zero: '0',
      min: '-9007199254740991',
      either: 5,
      ids: [],
    })
  })

  // WHY: served types carry designType `long` for every runtime; the deserialized type
  // validates the same (an older runtime would throw `Unknown type "long"`: upgrade together).
  it('serializes as designType long and round-trips', async () => {
    const { load: imp } = await load({ 'm.as': source }, [plugin])
    const { Row } = await imp('m.as')
    const served = JSON.parse(JSON.stringify(serializeAnnotatedType(Row)))
    expect(served.type.props.id.type).toMatchObject({ kind: '', designType: 'long' })
    const back = deserializeAnnotatedType(served)
    const id = (back.type as TAtscriptTypeObject).props.get('id')!
    expect((id.type as TAtscriptTypeFinal).designType).toBe('long')
    const v = new Validator(back)
    const row = {
      big: '1',
      min: '-1',
      either: 1,
      id: '9223372036854775807',
      ids: ['0', '-9223372036854775808'],
    }
    expect(v.validate(row, true)).toBe(true)
    expect(v.validate({ ...row, id: '9223372036854775808' }, true)).toBe(false)
    expect(v.errors[0]).toMatchObject({ path: 'id', code: 'LONG_FORMAT' })
    expect(v.validate({ ...row, ids: [1] }, true)).toBe(false)
    expect(v.errors[0]).toMatchObject({ path: 'ids.0', code: 'TYPE_LONG' })
  })
})
