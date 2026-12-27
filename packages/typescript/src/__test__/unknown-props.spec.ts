import path from 'path'

import Ajv from 'ajv'
import { beforeAll, describe, expect, it } from 'vitest'

import { boundCheck, compileType } from '../../test/compiled-engine'
import type { TAtscriptAnnotatedType } from '../runtime/annotated-type'
import { createDataFromAnnotatedType } from '../runtime/default-value'
import { buildJsonSchema } from '../runtime/json-schema'
import { ANTHROPIC_STRICT } from '../runtime/json-schema-strict'
import { normalizeForType } from '../runtime/normalize'
import { deserializeAnnotatedType, serializeAnnotatedType } from '../runtime/serialize'
import { toStandardSchema } from '../runtime/standard-schema'
import { CheckOnlyValidator, Validator, type TValidatorOptions } from '../runtime/validator'
import { deepFreeze, prepareFixtures, rng, WalkValidator } from '../test-utils'

/*
 * `@expect.unknownProps` on one object of a model wins over the option of the validator, for that
 * object only: the objects in it without the annotation follow the option again.
 */

const rootDir = path.join(__dirname, 'fixtures/unknown-props')
const MODES = ['error', 'strip', 'ignore'] as const

let m: Record<string, any>

beforeAll(async () => {
  await prepareFixtures({
    rootDir,
    entries: ['base.as', 'models.as'],
    formats: ['js'],
    tsPluginOptions: { compileValidators: true },
  })
  m = await import(path.join(rootDir, 'models.as.js'))
})

/** The value after a call of the validator, or the paths of its errors. */
function check(type: TAtscriptAnnotatedType, value: unknown, opts?: Partial<TValidatorOptions>) {
  const data = structuredClone(value)
  const validator = new Validator(type, opts)
  return validator.validate(data, true) ? data : validator.errors.map(e => e.path)
}

describe('@expect.unknownProps', () => {
  it.each(MODES)("on a type or a field, wins over the option '%s'", unknownProps => {
    const of = (value: unknown) => check(m.Fields, value, { unknownProps })
    expect(of({ type: { a: 1, z: 1 } })).toEqual({ type: { a: 1 } })
    expect(of({ strip: { a: 1, z: 1 } })).toEqual({ strip: { a: 1 } })
    expect(of({ open: { a: 1, z: 1 } })).toEqual({ open: { a: 1, z: 1 } })
    expect(of({ closed: { a: 1, z: 1 } })).toEqual(['closed.z'])
    expect(of({ inline: { a: 1, z: 1 } })).toEqual({ inline: { a: 1 } })
    expect(of({ list: [{ z: 1 }, { a: 1, z: 1 }] })).toEqual({ list: [{}, { a: 1 }] })
    expect(of({ imported: { a: 1, z: 1 } })).toEqual({ imported: { a: 1 } })
    expect(of({ maybe: { a: 1, z: 1 } })).toEqual({ maybe: { a: 1 } })
    // (the one of the field wins over the one of its type)
    expect(of({ other: { a: 1, z: 1 } })).toEqual(['other.z'])
  })

  it('the objects in it follow the option again', () => {
    const value = { type: { z: 1, in: { z: 1 } }, inline: { in: { z: 1 } } }
    expect(check(m.Fields, value)).toEqual(['type.in.z', 'inline.in.z'])
    expect(check(m.Fields, value, { unknownProps: 'strip' })).toEqual({
      type: { in: {} },
      inline: { in: {} },
    })
    expect(check(m.Fields, value, { unknownProps: 'ignore' })).toEqual({
      type: { in: { z: 1 } },
      inline: { in: { z: 1 } },
    })
    // (also the root itself)
    expect(check(m.Meta, { z: 1, in: { a: 1 } })).toEqual({ in: { a: 1 } })
    expect(check(m.Closed, { z: 1 }, { unknownProps: 'ignore' })).toEqual(['z'])
  })

  it('a value that fails keeps its fields', () => {
    expect(check(m.Fields, { type: { z: 1 }, plain: { z: 1 } })).toEqual(['plain.z'])
    const value = { type: { z: 1 }, plain: { a: 'x' } }
    expect(new Validator(m.Fields).validate(value, true)).toBe(false)
    expect(value).toEqual({ type: { z: 1 }, plain: { a: 'x' } })
  })

  it('&, an alias and annotate take it as other annotations', () => {
    // (`extends` takes the fields, not the annotations of the interface)
    expect(check(m.Child, { a: 1, b: 1, z: 1 })).toEqual(['z'])
    expect(check(m.Mixed, { a: 1, b: 1, z: 1 })).toEqual({ a: 1, b: 1 })
    expect(check(m.Alias, { a: 1, z: 1 })).toEqual({ a: 1 })
    expect(check(m.Edited, { x: { a: 1, z: 1 } })).toEqual({ x: { a: 1 } })
    expect(check(m.Edited, { y: { a: 1, z: 1 } })).toEqual(['y.z'])
    expect(check(m.Renamed, { z: 1 })).toEqual(['z'])
    expect(check(m.Tolerant, { a: 1, z: 1 })).toEqual({ a: 1 })
  })

  it('a prop pattern keeps its meaning', () => {
    expect(check(m.Patterned, { a: 1, x1: 1, z: 1 })).toEqual({ a: 1, x1: 1 })
    expect(check(m.Patterned, { x1: 'no', z: 1 })).toEqual(['x1'])
  })

  it('a union: the first branch that takes the value, only that one removes fields', () => {
    expect(check(m.Unions, { last: { a: 1, b: 1 } })).toEqual({ last: { a: 1, b: 1 } })
    expect(check(m.Unions, { last: { a: 1, z: 1 } })).toEqual({ last: { a: 1 } })
    expect(check(m.Unions, { first: { a: 1, b: 1 } })).toEqual({ first: { a: 1 } })
    // (the first branch removes `in.z`, then fails)
    expect(check(m.Unions, { nested: { x: { a: 1, in: { z: 1 }, c: 1 } } })).toEqual({
      nested: { x: { a: 1, c: 1 } },
    })
    expect(check(m.Unions, { kind: { kind: 'cat', z: 1 } })).toEqual({ kind: { kind: 'cat' } })
    expect(check(m.Unions, { kind: { kind: 'dog', z: 1 } })).toEqual(['kind.z'])
  })

  it('works with partial, skipList, plugins and replace', () => {
    expect(check(m.Loose, { z: 1 }, { partial: true })).toEqual({})
    expect(check(m.Fields, { type: { y: 1, z: 1 } }, { skipList: new Set(['type.y']) })).toEqual({
      type: { y: 1 },
    })
    expect(check(m.Fields, { type: { z: 1 } }, { plugins: [() => undefined] })).toEqual({
      type: {},
    })
    const replace = (t: TAtscriptAnnotatedType) => (t.id === 'Plain' ? m.Tolerant : t)
    // (the type given instead decides, also for a field with an annotation)
    const plains = { strip: {}, open: { z: 1 }, closed: { z: 1 }, plain: { z: 1 } }
    expect(check(m.Fields, plains, { replace })).toEqual({
      strip: {},
      open: {},
      closed: {},
      plain: {},
    })
  })

  it('toStandardSchema leaves the value of the caller alone', () => {
    const input = deepFreeze({ type: { a: 1, z: 1 }, list: [{ z: 1 }, { a: 1 }] })
    const schema = toStandardSchema(m.Fields as TAtscriptAnnotatedType)['~standard']
    expect(schema.validate(input)).toEqual({ value: { type: { a: 1 }, list: [{}, { a: 1 }] } })
    expect((schema.validate(input) as any).value.list[1]).toBe(input.list[1])
  })

  it('normalizeForType and default values judge a value without changing it', () => {
    const input = deepFreeze({ value: { code: 'Abc', z: 1 } })
    expect(normalizeForType(m.Codes, input)).toEqual({ value: { code: 'abc', z: 1 } })
    const given = deepFreeze({ a: 1, z: 1 })
    const data = createDataFromAnnotatedType(m.Meta, { mode: () => given })
    expect(data).toBe(given)
  })

  it('a serialized type carries it', () => {
    const back = deserializeAnnotatedType(
      JSON.parse(JSON.stringify(serializeAnnotatedType(m.Fields)))
    )
    const value = { type: { z: 1 }, strip: { z: 1 }, open: { z: 1 } }
    expect(check(back, value)).toEqual({ type: {}, strip: {}, open: { z: 1 } })
    expect(check(back, { other: { z: 1 } })).toEqual(['other.z'])
  })

  it('a change at runtime counts', () => {
    const type = deserializeAnnotatedType(serializeAnnotatedType(m.Fields)) as any
    const node = type.type.props.get('plain')
    const value = { plain: { z: 1 }, list: [{ z: 1 }] }
    for (const compiled of [false, true]) {
      if (compiled) {
        compileType(type)
        expect(boundCheck(type)).not.toBeNull()
      }
      expect(check(type, value)).toEqual(['plain.z'])
      node.metadata.set('expect.unknownProps', 'strip')
      expect(check(type, value)).toEqual({ plain: {}, list: [{}] })
      node.metadata.delete('expect.unknownProps')
    }
  })

  it('the pre-check, the compiled checks and the walk agree', () => {
    const r = rng(7)
    const pick = <T>(list: readonly T[]): T => list[Math.floor(r() * list.length)]
    const object = (keys: string[], depth: number): unknown => {
      if (r() < 0.05) {
        return pick([null, 1, 'x', []])
      }
      const out: Record<string, unknown> = {}
      for (const key of keys) {
        if (r() < 0.45) {
          out[key] = depth > 0 && r() < 0.5 ? object(keys, depth - 1) : pick([1, 1, 1, 'x'])
        }
      }
      return out
    }
    const inner = ['a', 'b', 'c', 'x', 'x1', 'z', 'in', 'strict']
    const options: Array<Partial<TValidatorOptions>> = MODES.flatMap(unknownProps => [
      { unknownProps },
      { unknownProps, partial: true },
      { unknownProps, partial: 'deep' as const },
    ])
    let passed = 0
    let bound = 0
    for (const name of Object.keys(m)) {
      const type = m[name] as TAtscriptAnnotatedType & { type: any }
      if (type.type?.kind !== 'object') {
        continue
      }
      const interpreted = deserializeAnnotatedType(serializeAnnotatedType(type))
      const bare = deserializeAnnotatedType(
        serializeAnnotatedType(type, { ignoreAnnotations: ['expect.unknownProps'] })
      )
      bound += boundCheck(type) === null ? 0 : 1
      const props = [...type.type.props.keys()] as string[]
      for (let i = 0; i < 400; i++) {
        const value: any = {}
        for (const key of [...props, 'z']) {
          if (r() < 0.4) {
            const item = () => object(inner, 2)
            value[key] =
              key === 'list'
                ? [item(), item()]
                : key === 'pair'
                  ? [item(), item()]
                  : key === 'kind'
                    ? { ...(item() as object), kind: pick(['cat', 'dog', 'cow']) }
                    : ['a', 'b', 'c', 'z', 'code'].includes(key)
                      ? 1
                      : item()
          }
        }
        for (const opts of options) {
          const results = new Set<string>()
          for (const validator of [
            new WalkValidator(interpreted, opts),
            new Validator(interpreted, opts),
            new Validator(type, opts),
          ]) {
            const data = structuredClone(value)
            const ok = validator.validate(data, true)
            passed += ok ? 1 : 0
            results.add(JSON.stringify([ok, data, validator.errors]))
          }
          const at = `${name} ${JSON.stringify([opts, value])}`
          expect(results.size, at).toBe(1)
          // The option given: as a model without the annotation, not given: as the validator
          const { unknownProps: _, ...rest } = opts
          const frozen = deepFreeze(structuredClone(value))
          for (const [askOpts, as] of [
            [opts, bare],
            [rest, interpreted],
          ] as const) {
            const answers = new Set<string>()
            for (const validator of [
              new WalkValidator(as, askOpts),
              new CheckOnlyValidator(interpreted, askOpts),
              new CheckOnlyValidator(type, askOpts),
            ]) {
              const data = validator instanceof WalkValidator ? structuredClone(value) : frozen
              answers.add(JSON.stringify([validator.validate(data, true), validator.errors]))
            }
            expect(answers.size, at).toBe(1)
          }
        }
      }
    }
    // (WHY: the comparison is worth something only when many values pass, and compiled checks run)
    expect(passed).toBeGreaterThan(5000)
    expect(bound).toBeGreaterThan(10)
  })
})

describe('CheckOnlyValidator', () => {
  /** Whether the frozen `value` passes, or the paths of its errors. */
  const ask = (type: TAtscriptAnnotatedType, value: unknown, opts?: Partial<TValidatorOptions>) => {
    const validator = new CheckOnlyValidator(type, opts)
    return validator.validate(deepFreeze(structuredClone(value)), true)
      ? true
      : validator.errors.map(e => e.path)
  }

  it('never changes the value', () => {
    expect(ask(m.Fields, { type: { a: 1, z: 1 }, list: [{ z: 1 }] })).toBe(true)
    expect(ask(m.Fields, { plain: { z: 1 } }, { unknownProps: 'strip' })).toBe(true)
    // (with a plugin: the walk)
    expect(ask(m.Fields, { type: { z: 1 } }, { plugins: [() => undefined] })).toBe(true)
  })

  it('without the option, the annotation decides', () => {
    expect(ask(m.Fields, { strip: { z: 1 }, open: { z: 1 } })).toBe(true)
    expect(ask(m.Fields, { closed: { z: 1 }, plain: { z: 1 } })).toEqual(['closed.z', 'plain.z'])
    expect(ask(m.Fields, { strip: { z: 1 } }, { partial: true, unknownProps: undefined })).toBe(
      true
    )
  })

  it('the option wins over the annotation, at any depth', () => {
    const value = {
      type: { z: 1, in: { z: 1 } },
      closed: { z: 1, in: { z: 1 } },
      other: { z: 1 },
      list: [{ z: 1 }],
      maybe: { z: 1 },
    }
    expect(ask(m.Fields, value, { unknownProps: 'ignore' })).toBe(true)
    expect(ask(m.Fields, value, { unknownProps: 'strip' })).toBe(true)
    expect(ask(m.Fields, { strip: { z: 1 }, open: { z: 1 } }, { unknownProps: 'error' })).toEqual([
      'strip.z',
      'open.z',
    ])
    const tree = { z: 1, in: { strict: { z: 1, strict: { z: 1 } } } }
    expect(ask(m.Tree, tree)).toEqual(['in.strict.strict.z', 'in.strict.z'])
    expect(ask(m.Tree, tree, { unknownProps: 'ignore' })).toBe(true)
  })

  it('the option decides which keys count', () => {
    const value = { strip: { a: 1, z: 1 } }
    expect(ask(m.Counted, value)).toBe(true)
    expect(ask(m.Counted, value, { unknownProps: 'ignore' })).toEqual(['strip'])
    expect(ask(m.Counted, { open: { a: 1, z: 1 } }, { unknownProps: 'strip' })).toBe(true)
  })

  it('asks which type of a union a value has', () => {
    const variantOf = (value: unknown, opts?: Partial<TValidatorOptions>) =>
      m.Unions.type.props
        .get('kind')
        .type.items.findIndex((item: TAtscriptAnnotatedType) => ask(item, value, opts) === true)
    expect(variantOf({ kind: 'cat', a: 1, note: 1 })).toBe(0)
    expect(variantOf({ kind: 'cat', a: 1, note: 1 }, { unknownProps: 'ignore' })).toBe(0)
    expect(variantOf({ kind: 'dog', note: 1 })).toBe(-1)
    expect(variantOf({ kind: 'dog', note: 1 }, { unknownProps: 'ignore' })).toBe(1)
  })

  it('normalizeForType: the annotation wins over the option of the caller', () => {
    // (both branches fit 'Ab' and disagree; as Lower alone takes `z`, it decides)
    const input = deepFreeze({ value: { code: 'Ab', z: 1 } })
    expect(normalizeForType(m.Codes, input, { unknownProps: 'error' })).toEqual({
      value: { code: 'ab', z: 1 },
    })
  })
})

describe('@expect.unknownProps in a JSON Schema', () => {
  const closedAt = (schema: any, name: string): unknown => {
    let s = schema.properties[name]
    s = s.anyOf?.[0] ?? s
    s = s.allOf?.[0] ?? s
    s = s.$ref ? schema.$defs[s.$ref.split('/').pop()] : s
    return s.additionalProperties
  }

  it("closed: 'ignore' opens the object, 'strip' and 'error' leave it closed", () => {
    const schema = buildJsonSchema(m.Fields, { closed: true })
    const at = (name: string) => closedAt(schema, name)
    expect(['type', 'strip', 'closed', 'other', 'inline', 'plain'].map(at)).toEqual(
      Array.from({ length: 6 }, () => false)
    )
    expect(at('open')).toBeUndefined()
    expect(buildJsonSchema(m.Open, { closed: true }).additionalProperties).toBeUndefined()
  })

  it("not closed: only 'error' closes the object", () => {
    const schema = buildJsonSchema(m.Fields)
    const at = (name: string) => closedAt(schema, name)
    expect(['type', 'strip', 'open', 'inline', 'plain'].map(at)).toEqual(
      Array.from({ length: 5 }, () => undefined)
    )
    expect(['closed', 'other'].map(at)).toEqual([false, false])
  })

  it('accepts what the validator accepts, of recursive and deserialized types too', () => {
    const ajv = new Ajv({ strict: false })
    const values = [
      { a: 1 },
      { z: 1 },
      { in: { z: 1 } },
      { strict: { z: 1 } },
      { in: { in: { z: 1 } } },
      { strict: { in: { z: 1 } } },
      { in: { in: { in: { z: 1 } } } },
    ]
    for (const type of [m.Tree, m.Again, m.Open, m.Closed]) {
      const back = deserializeAnnotatedType(serializeAnnotatedType(type))
      for (const [schemaOpts, unknownProps] of [
        [{}, 'ignore'],
        [{ closed: true }, 'error'],
      ] as const) {
        for (const t of [type, back]) {
          const accepts = ajv.compile(buildJsonSchema(t, schemaOpts))
          for (const value of values) {
            const ok = new Validator(t, { unknownProps }).validate(structuredClone(value), true)
            // (a closed schema refuses what 'strip' removes)
            const strips = type === m.Tree && 'closed' in schemaOpts
            const at = `${type.id} ${unknownProps} ${JSON.stringify(value)}`
            if (strips) {
              expect(accepts(value), at).toBe(!JSON.stringify(value).includes('z'))
            } else {
              expect(accepts(value), at).toBe(ok)
            }
          }
        }
      }
    }
  })

  it('a strict profile closes every object', () => {
    expect(buildJsonSchema(m.Open, { strict: ANTHROPIC_STRICT }).additionalProperties).toBe(false)
  })
})
