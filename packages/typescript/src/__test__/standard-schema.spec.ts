import path from 'path'

import type { StandardJSONSchemaV1, StandardSchemaV1 } from '@standard-schema/spec'
import Ajv from 'ajv'
import Ajv2020 from 'ajv/dist/2020'
import ts from 'typescript'
import { beforeAll, describe, expect, it } from 'vitest'

import { defineAnnotatedType } from '../runtime/annotated-type'
import { toStandardSchema } from '../runtime/standard-schema'
import type { TValidatorPlugin } from '../runtime/validator'
import { deepFreeze, prepareFixtures } from '../test-utils'

const rootDir = path.join(__dirname, 'fixtures')

describe('toStandardSchema', () => {
  let m: Record<string, any>

  beforeAll(async () => {
    await prepareFixtures({ rootDir, entries: ['standard-schema.as'] })
    m = await import(path.join(rootDir, 'standard-schema.as.js'))
  })

  const user = (over: Record<string, unknown> = {}) => ({
    email: 'ann@b.co',
    name: 'Ann',
    lines: [{ sku: 'a', qty: 1 }],
    role: 'user',
    prices: {},
    ...over,
  })

  const validate = (type: string, value: unknown, options?: any) =>
    toStandardSchema(m[type], options)['~standard'].validate(value)

  const issues = (type: string, value: unknown, options?: any) =>
    (validate(type, value, options).issues ?? []).map(({ path: keys, message }) => [keys, message])

  it('is a Standard Schema of version 1', () => {
    // (the official type takes it)
    const schema: StandardSchemaV1<unknown, unknown> = toStandardSchema(m.User)
    expect(schema).toEqual({
      '~standard': { version: 1, vendor: 'atscript', validate: expect.any(Function) },
    })
  })

  it('returns good data as it is: the same object', () => {
    const data = user({ pair: ['x', 1], pet: { kind: 'cat', lives: 9 } })
    const result = validate('User', data)
    expect(result.issues).toBeUndefined()
    expect(result).toHaveProperty('value', data)
    expect((result as { value: unknown }).value).toBe(data)
    expect(validate('Id', 5)).toEqual({ value: 5 })
    expect(validate('Users', [])).toEqual({ value: [] })
  })

  it('reports an issue per error, its path as keys (numbers in lists)', () => {
    const data = user({
      name: 'A',
      lines: [
        { sku: 'a', qty: 1 },
        { sku: 2, qty: 0 },
      ],
      pair: ['x', 'y'],
    })
    expect(issues('User', data)).toEqual([
      [['name'], 'Expected minimum length of 2 characters, got 1 characters'],
      [['lines', 1, 'sku'], 'Expected string, got number'],
      [['lines', 1, 'qty'], 'Expected minimum 1, got 0'],
      [['pair', 1], 'Expected number, got string'],
    ])
    expect(issues('Users', [user(), user({ name: 1 })])).toEqual([
      [[1, 'name'], 'Expected string, got number'],
    ])
    expect(issues('Id', true)).toEqual([[[], expect.stringContaining('does not match any')]])
  })

  it('keeps special keys whole, and number-like keys of objects as text', () => {
    const data = user({
      'first.name': 1,
      'prices': { 'a.b': 'x', '0': 'x', '[1]': 'x', '': 'x' },
      'pet': { 'kind': 'dog', 'nick.name': 1 },
    })
    expect(issues('User', data).map(([keys]) => keys)).toEqual([
      ['prices', '0'],
      ['prices', 'a.b'],
      ['prices', '[1]'],
      ['prices', ''],
      ['first.name'],
      ['pet', 'nick.name'],
    ])
    expect(issues('TaggedOrLabeled', { 'my.kind': 'c' })).toEqual([
      [['my.kind'], 'Expected one of a, b, got c'],
    ])
  })

  it('never throws for data of the wrong kind', () => {
    for (const value of [undefined, null, 1, 'x', [], Symbol('s'), () => 1, new Date()]) {
      expect(issues('User', value).length).toBeGreaterThan(0)
    }
  })

  it('shows the errors of the chosen union branch, else one issue for the union', () => {
    expect(issues('User', user({ pet: { kind: 'cat', lives: 'x' } }))).toEqual([
      [['pet', 'lives'], 'Expected number, got string'],
    ])
    expect(issues('User', user({ pet: { kind: 'fish' } }))).toEqual([
      [['pet', 'kind'], 'Expected one of cat, dog, got fish'],
    ])
    const result = validate('User', user({ shape: { radius: 'x' } }))
    expect(result.issues).toEqual([
      { path: ['shape'], message: expect.stringContaining('does not match any') },
    ])
  })

  it('applies @normalize.*, fills in no default and leaves the input alone', () => {
    const data = deepFreeze(user({ email: '  Ann@B.CO ' }))
    expect(validate('User', data)).toEqual({ value: user() })
    expect(issues('User', { ...data, role: undefined })).toHaveLength(1)
    expect(issues('User', user({ email: ' nope ' }))).toEqual([
      [['email'], 'Invalid email format.'],
    ])
  })

  describe('unknown properties', () => {
    const data = () =>
      user({
        x: 1,
        lines: [
          { sku: 'a', qty: 1 },
          { 'sku': 'b', 'qty': 2, 'y.z': 1 },
        ],
      })

    it('are errors by default', () => {
      expect(issues('User', data())).toEqual([
        [['lines', 1, 'y.z'], 'Unexpected property'],
        [['x'], 'Unexpected property'],
      ])
    })

    it("stay with 'ignore'", () => {
      expect(validate('User', data(), { unknownProps: 'ignore' })).toEqual({ value: data() })
    })

    it("are left out of a copy with 'strip'; what does not change is not copied", () => {
      const input = deepFreeze(data())
      const { value } = validate('User', input, { unknownProps: 'strip' }) as { value: any }
      expect(value).toEqual(
        user({
          lines: [
            { sku: 'a', qty: 1 },
            { sku: 'b', qty: 2 },
          ],
        })
      )
      expect(input).toEqual(data())
      expect(value.lines[0]).toBe((input.lines as unknown[])[0])
      const clean = user()
      expect(validate('User', clean, { unknownProps: 'strip' })).toHaveProperty('value', clean)
    })

    it("'strip' takes class instances, own __proto__ keys and cycles in untyped fields", () => {
      class Entity {
        email = 'ann@b.co'
        name = 'Ann'
        lines = []
        role = 'user'
        prices = {}
        passwordHash = 'secret'
        extra: unknown
      }
      const entity = new Entity()
      const cycle: Record<string, unknown> = { bytes: new Uint8Array(2) }
      cycle.self = cycle
      entity.extra = cycle
      const { value } = validate('User', entity, { unknownProps: 'strip' }) as { value: any }
      expect(value).not.toHaveProperty('passwordHash')
      expect(value.extra).toBe(cycle)
      expect(entity.passwordHash).toBe('secret')

      const evil = JSON.parse('{ "sku": "a", "qty": 1, "__proto__": { "admin": true } }')
      const line = validate('Line', evil, { unknownProps: 'strip' }) as { value: any }
      expect(Object.keys(line.value)).toEqual(['sku', 'qty'])
      expect(line.value.admin).toBeUndefined()
    })

    it("'strip' gives the same with the pre-check and with the walk alone", () => {
      // WHY: a plugin switches the pre-check off
      const walk: TValidatorPlugin = () => undefined
      const values: Array<[string, unknown]> = [
        ['User', data()],
        ['User', user({ shape: { side: 1, radius: 2, x: 3 }, pet: { kind: 'dog', a: 1 } })],
        ['User', user({ shape: { side: 1, x: 3 }, pet: { kind: 'cat', lives: 1, a: 1 } })],
        ['User', user({ prices: { a: 1 }, pair: ['x', 1], extra: { any: 1 } })],
        ['Users', [data(), user(), { ...user(), a: 1 }]],
        ['TaggedOrLabeled', { 'my.kind': 'b', 'b': 'x', 'a': 'y' }],
        ['Line', { sku: 'a', qty: 0, a: 1 }],
      ]
      for (const [type, value] of values) {
        const input = deepFreeze(value)
        const fast = validate(type, input, { unknownProps: 'strip' })
        const slow = validate(type, input, { unknownProps: 'strip', plugins: [walk] })
        expect(fast).toEqual(slow)
      }
    })

    it('a failed call strips nothing from the next result', () => {
      const schema = toStandardSchema(m.Line, { unknownProps: 'strip' })['~standard']
      expect(schema.validate({ sku: 1, qty: 1, a: 1 }).issues).toHaveLength(1)
      expect(schema.validate({ sku: 'a', qty: 1, b: 1 })).toEqual({ value: { sku: 'a', qty: 1 } })
      expect(schema.validate({ sku: 'a', qty: 1 })).toEqual({ value: { sku: 'a', qty: 1 } })
    })
  })

  it('takes the other options of the validator', () => {
    expect(issues('User', { name: 'Ann' }, { partial: true })).toEqual([])
    expect(issues('User', {}, { errorLimit: 2 })).toHaveLength(2)
    expect(
      issues('User', user({ name: 'A', lines: [{ sku: 'a', qty: 0 }] }), {
        translate: (id: string) => `t:${id}`,
      })
    ).toEqual([
      [['name'], 't:MIN_LENGTH'],
      [['lines', 0, 'qty'], 't:MIN'],
    ])
  })

  it('reads the path a plugin names, below the current one or from the root', () => {
    const plugin =
      (at?: (here: string) => string): TValidatorPlugin =>
      (ctx, _def, value) => {
        if (value?.sku !== 'bad') {
          return undefined
        }
        ctx.error('Bad', at?.(ctx.path))
        return false
      }
    const data = user({ lines: [{ sku: 'bad', qty: 1 }] })
    const paths = (at?: (here: string) => string) =>
      issues('User', data, { plugins: [plugin(at)] }).map(([keys]) => keys)
    expect(paths()).toEqual([['lines', 0]])
    expect(paths(here => `${here}.sku`)).toEqual([['lines', 0, 'sku']])
    expect(paths(() => 'prices.x')).toEqual([['prices', 'x']])
    const silent = issues('User', user(), { plugins: [() => false] })
    expect(silent).toEqual([[[], 'Invalid value']])
  })

  describe('JSON Schema', () => {
    const jsonOf = (type: string, options?: any) =>
      toStandardSchema(m[type], options)['~standard'].jsonSchema

    const good = {
      name: 'Ann',
      line: null,
      pair: ['x', { sku: 'a', qty: 1 }],
      pet: { kind: 'cat', lives: 9 },
      items: ['a'],
      discriminator: 'x',
    }

    it.each([
      ['draft-07', () => new Ajv()],
      ['draft-2020-12', () => new Ajv2020()],
    ])('is a valid schema of %s, by the rules of the model', (target, ajv) => {
      const { input, output } = jsonOf('Described')!
      const check = ajv().compile(input({ target }))
      expect(check(good)).toBe(true)
      const wrong = [
        { name: 'A' },
        { pair: ['x', { sku: 'a', qty: 0 }] },
        { pair: ['x'] },
        { pair: ['x', { sku: 'a', qty: 1 }, 1] },
        { pet: { kind: 'cow' } },
        { items: [1] },
      ]
      expect(wrong.filter(over => check({ ...good, ...over }))).toEqual([])
      expect(output({ target })).toEqual(input({ target }))
    })

    it('has the titles, and leaves the schema of the type as it is', () => {
      const before = structuredClone(m.Described.toJsonSchema())
      const schema = jsonOf('Described')!.input({ target: 'draft-2020-12' })
      expect(schema).toMatchObject({ properties: { name: { title: 'Your name' } } })
      expect(m.Described.toJsonSchema()).toEqual(before)
    })

    it('refuses other targets, as the specification asks', () => {
      expect(() => jsonOf('Described')!.input({ target: 'openapi-3.0' })).toThrow('openapi-3.0')
    })

    it('is missing where the type has none, or an option changes the fields', () => {
      expect(jsonOf('User')).toBeUndefined()
      expect(
        toStandardSchema(defineAnnotatedType().designType('string').$type)['~standard'].jsonSchema
      ).toBeUndefined()
      expect(jsonOf('Described', { partial: true })).toBeUndefined()
      expect(jsonOf('Described', { skipList: new Set(['name']) })).toBeUndefined()
      expect(jsonOf('Described', { replace: (type: any) => type })).toBeUndefined()
      expect(jsonOf('Described', { partial: false, unknownProps: 'strip' })).toBeDefined()
    })

    it('fits the official type', () => {
      const json: StandardJSONSchemaV1.Converter = jsonOf('Described')!
      expect(json.input).toBeTypeOf('function')
    })
  })

  it('infers the data type of the model', () => {
    const use = path.join(rootDir, 'standard-schema.use.ts')
    const source = `
      import type { StandardSchemaV1 } from '@standard-schema/spec'
      import { toStandardSchema } from '@atscript/typescript/utils'
      import { Email, Id, Pet, User, Users } from './standard-schema.as'

      type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
      type In<S extends StandardSchemaV1> = StandardSchemaV1.InferInput<S>
      type Out<S extends StandardSchemaV1> = StandardSchemaV1.InferOutput<S>

      const user = toStandardSchema(User)
      const users = toStandardSchema(Users)
      const pet = toStandardSchema(Pet)
      const id = toStandardSchema(Id)
      const email = toStandardSchema(Email)
      const patch = toStandardSchema<typeof User, Partial<User>>(User, { partial: true })

      export const checks: true[] = [
        true satisfies Eq<In<typeof user>, User>,
        true satisfies Eq<Out<typeof user>, User>,
        true satisfies Eq<Out<typeof users>, Users>,
        true satisfies Eq<Out<typeof pet>, Pet>,
        true satisfies Eq<Out<typeof id>, string | number>,
        true satisfies Eq<Out<typeof email>, string>,
        true satisfies Eq<Out<typeof patch>, Partial<User>>,
      ]
      export const official: StandardSchemaV1<User, User> = user
      // @ts-expect-error (the data of another model)
      export const other: StandardSchemaV1<Pet, Pet> = user

      const result = user['~standard'].validate({})
      if (!result.issues) {
        result.value.lines[0].qty.toFixed()
      }
    `
    const options: ts.CompilerOptions = {
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022,
      types: [],
      paths: { '@atscript/typescript/utils': [path.resolve(__dirname, '../utils.ts')] },
    }
    const host = ts.createCompilerHost(options)
    const { getSourceFile, fileExists } = host
    host.fileExists = name => name === use || fileExists(name)
    host.getSourceFile = (name, target) =>
      name === use ? ts.createSourceFile(name, source, target) : getSourceFile(name, target)
    const globals = path.resolve(__dirname, '../../test/fixtures/atscript.d.ts')
    const messages = ts
      .getPreEmitDiagnostics(ts.createProgram([use, globals], options, host))
      .filter(d => d.file?.fileName === use)
      .map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
    expect(messages).toEqual([])
  }, 60_000)
})
