import path from 'path'

import { AnnotationSpec } from '@atscript/core'
import { beforeAll, describe, expect, it } from 'vitest'

import { prepareFixtures } from '../test-utils'
import {
  ANTHROPIC_STRICT,
  buildJsonSchema,
  fromJsonSchema,
  OPENAI_STRICT,
  type TAtscriptAnnotatedType,
  type TJsonSchemaOptions,
} from '../utils'

const rootDir = path.join(__dirname, 'plugin-fixtures')

const text = (name: string, optional = false) => ({ name, type: 'string' as const, optional })

/** `@ui.literalLabel` as the UI plugin declares it, and an annotation of an app. */
const plugin = () => ({
  name: 'texts',
  config: () => ({
    annotations: {
      ui: {
        literalLabel: new AnnotationSpec({
          multiple: true,
          mergeStrategy: 'append',
          argument: [text('value'), text('label'), text('description', true)],
        }),
      },
      app: { ask: new AnnotationSpec({ argument: text('text') }) },
    },
  }),
})

let m: Record<string, any>

beforeAll(async () => {
  await prepareFixtures({
    rootDir,
    entries: ['json-schema-descriptions.as'],
    formats: ['js'],
    plugins: [plugin()],
  })
  m = await import(path.join(rootDir, 'json-schema-descriptions.as.js'))
})

const INVOICE = 'invoice: Invoice. Still to be paid.'
const RECEIPT = 'receipt: Receipt. Already paid, for example in a shop.'

describe('a line per described value (`@ui.literalLabel` with a description)', () => {
  const paper = (opts?: TJsonSchemaOptions) => buildJsonSchema(m.Paper, opts).properties

  it('from the type of the literals', () => {
    expect(paper().kind).toEqual({
      type: 'string',
      enum: ['invoice', 'receipt'],
      title: 'Kind',
      description: `${INVOICE}\n${RECEIPT}`,
    })
    expect(buildJsonSchema(m.Kind).description).toBe(`${INVOICE}\n${RECEIPT}`)
  })

  it('after the description of the field, whose entry wins per value and per key', () => {
    expect(paper().before.description).toBe(
      `What it was.\n${INVOICE}\nreceipt: Shop receipt. Already paid, for example in a shop.`
    )
    expect(paper().stamped.description).toBe(`${INVOICE}\nreceipt: Receipt. With a stamp.`)
  })

  it('no line for a value that has only a label', () => {
    expect(paper().labels).toEqual({ type: 'string', enum: ['open', 'sent'] })
    expect(paper().state).toEqual({
      type: ['string', 'null'],
      enum: ['open', 'sent', null],
      description: 'open: Open. Not sent yet.',
    })
  })

  it('in a union with null, in a list, on a boolean, in an `anyOf` of `const`', () => {
    expect(JSON.stringify(paper().maybe)).toContain(JSON.stringify(`${INVOICE}\n${RECEIPT}`))
    expect(paper().many.items.description).toBe(`${INVOICE}\n${RECEIPT}`)
    expect(paper().paid).toEqual({
      type: 'boolean',
      description: 'true: Paid. The money is there.',
    })
    expect(paper({ enums: false }).kind.description).toBe(`${INVOICE}\n${RECEIPT}`)
  })

  it('not with `annotations: false`', () => {
    expect(JSON.stringify(paper({ annotations: false }))).not.toContain('description')
  })

  it('kept by the strict profiles and by fromJsonSchema', () => {
    for (const strict of [OPENAI_STRICT, ANTHROPIC_STRICT]) {
      expect(paper({ strict }).kind.description).toBe(`${INVOICE}\n${RECEIPT}`)
      expect(paper({ strict }).before.description).toContain('receipt: Shop receipt.')
    }
    const schema = buildJsonSchema(m.Paper)
    expect(buildJsonSchema(fromJsonSchema(schema)).properties.kind).toEqual(schema.properties.kind)
  })
})

describe('a shared definition', () => {
  // WHY: `$defs` was built from the first use, so its description reached every other use.
  it('does not have the description of one of its uses', () => {
    const uses = buildJsonSchema(m.Uses)
    expect(uses.$defs.first).not.toHaveProperty('description')
    expect(uses.properties).toEqual({
      first: { allOf: [{ $ref: '#/$defs/first' }], description: 'The first box.' },
      second: { $ref: '#/$defs/first' },
      third: { allOf: [{ $ref: '#/$defs/first' }], description: 'The third box.' },
    })
    const answers = buildJsonSchema(m.Answers)
    expect(answers.$defs.Json).not.toHaveProperty('description')
    expect(answers.properties).toEqual({
      first: { allOf: [{ $ref: '#/$defs/Json' }], description: 'The first answer.' },
      second: { $ref: '#/$defs/Json' },
    })
  })
})

describe('the option `describe`: a text of the app per type', () => {
  const ask = (type: TAtscriptAnnotatedType) => type.metadata.get('app.ask') as string | undefined
  const visit = (opts?: TJsonSchemaOptions) => buildJsonSchema(m.Visit, { describe: ask, ...opts })

  it('is a line after the description and before the lines of the values', () => {
    const schema = visit()
    expect(schema.description).toBe('One visit per call.')
    expect(schema.properties.reason.description).toBe(
      'Why they came.\nUse the words of the owner.\ncheck: Check. Nothing is wrong.'
    )
    expect(schema.properties.weight).toEqual({
      type: ['number', 'null'],
      description: 'In kilograms.',
    })
    expect(schema.properties.plain).toEqual({ type: 'string' })
  })

  it('stands beside the reference where a field has a text of its own', () => {
    const { properties, $defs } = visit()
    expect($defs.Pet.description).toBe('An animal.\nAsk for the name first.')
    expect(properties.ill).toEqual({
      allOf: [{ $ref: '#/$defs/Pet' }],
      description: 'An animal.\nThe animal that is ill.',
    })
    expect(properties.other.description).toBe('An animal.\nThe animal that came along.')
    expect(properties.third).toEqual({ $ref: '#/$defs/Pet' })
    expect(properties.maybe).toEqual({
      anyOf: [{ $ref: '#/$defs/Pet' }, { type: 'null' }],
      description: 'An animal.\nOnly if the owner says so.',
    })
    expect(properties.pets.items).toEqual({ $ref: '#/$defs/Pet' })
  })

  it('does not reach other uses of a recursive or unnamed type', () => {
    const { properties } = buildJsonSchema(m.Questions, { describe: ask })
    expect(properties.first.description).toBe('The first answer.')
    expect(properties.second).toEqual({ $ref: '#/$defs/Json' })
    expect(properties.box.description).toBe('The first box.')
    expect(properties.other).toEqual({ $ref: '#/$defs/box' })
  })

  it('works alone with `annotations: false`', () => {
    const { properties, $defs } = visit({ annotations: false })
    expect(properties.reason.description).toBe('Use the words of the owner.')
    expect(properties.ill.description).toBe('The animal that is ill.')
    expect($defs.Pet.description).toBe('Ask for the name first.')
  })

  it('works with the strict profiles: each field has its own text', () => {
    for (const strict of [OPENAI_STRICT, ANTHROPIC_STRICT]) {
      const { properties } = visit({ strict })
      expect(properties.ill.description).toBe('An animal.\nThe animal that is ill.')
      expect(properties.other.description).toBe('An animal.\nThe animal that came along.')
      expect(properties.reason.description).toContain('\nUse the words of the owner.\n')
    }
  })

  it('changes nothing where it returns nothing', () => {
    expect(visit({ describe: () => undefined })).toEqual(buildJsonSchema(m.Visit))
  })
})
