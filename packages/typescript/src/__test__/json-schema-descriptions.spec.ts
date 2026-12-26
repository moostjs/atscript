import path from 'path'

import { AnnotationSpec } from '@atscript/core'
import { beforeAll, describe, expect, it } from 'vitest'

import { prepareFixtures } from '../test-utils'
import {
  ANTHROPIC_STRICT,
  buildJsonSchema,
  fromJsonSchema,
  OPENAI_STRICT,
  type TJsonSchemaOptions,
} from '../utils'

const rootDir = path.join(__dirname, 'plugin-fixtures')

const text = (name: string, optional = false) => ({ name, type: 'string' as const, optional })

/** `@ui.literalLabel` as the UI plugin declares it. */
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
