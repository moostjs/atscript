import path from 'path'

import { beforeAll, describe, expect, it } from 'vitest'

import { prepareFixtures } from '../test-utils'
import {
  ANTHROPIC_STRICT,
  buildJsonSchema,
  fromJsonSchema,
  OPENAI_STRICT,
  type TJsonSchemaOptions,
} from '../utils'

const rootDir = path.join(__dirname, 'fixtures')

// string.date / string.isoDate ship alternative formats. Since every
// expect.pattern entry must match (conjunctive), the alternatives live in a
// single alternation regex — an array of patterns would be unsatisfiable.
describe('string.date / string.isoDate primitives', () => {
  let DateBox: any

  beforeAll(async () => {
    await prepareFixtures({ rootDir, entries: ['date-primitives.as'] })
    ;({ DateBox } = await import(path.join(rootDir, 'date-primitives.as.js')))
  })

  it.each([
    '2024-01-15', // YYYY-MM-DD
    '01/15/2024', // MM/DD/YYYY
    '15-01-2024', // DD-MM-YYYY
    '15 January 2024', // D Month YYYY
    '5 May 2024',
  ])('accepts date format %s', d => {
    const validator = DateBox.validator()
    expect(validator.validate({ d, iso: '2024-01-15T10:00:00Z' }, true)).toBe(true)
  })

  it.each([
    '2024-01-15T10:00:00Z',
    '2024-01-15T10:00:00.123Z',
    '2024-01-15T10:00:00+02:00',
    '2024-01-15T10:00:00.5-05:30',
  ])('accepts ISO date %s', iso => {
    const validator = DateBox.validator()
    expect(validator.validate({ d: '2024-01-15', iso }, true)).toBe(true)
  })

  it.each(['not a date', '2024-1-5', '15/01/24', ''])('rejects invalid date %j', d => {
    const validator = DateBox.validator()
    expect(validator.validate({ d, iso: '2024-01-15T10:00:00Z' }, true)).toBe(false)
    expect(validator.errors[0]).toMatchObject({ path: 'd', message: 'Invalid date format.' })
  })

  it.each(['2024-01-15', '2024-01-15 10:00:00', '2024-01-15T10:00:00'])(
    'rejects invalid ISO date %j',
    iso => {
      const validator = DateBox.validator()
      expect(validator.validate({ d: '2024-01-15', iso }, true)).toBe(false)
      expect(validator.errors[0]).toMatchObject({
        path: 'iso',
        message: 'Invalid ISO date format.',
      })
    }
  )

  it('keeps a single conjunctive pattern entry per primitive', () => {
    const dPatterns = DateBox.type.props.get('d').metadata.get('expect.pattern')
    const isoPatterns = DateBox.type.props.get('iso').metadata.get('expect.pattern')
    expect(dPatterns).toHaveLength(1)
    expect(isoPatterns).toHaveLength(1)
  })

  describe('string.day', () => {
    const accepts = (day: unknown) => {
      const validator = DateBox.validator({ partial: true })
      const ok = validator.validate({ day }, true)
      return { ok, error: validator.errors?.[0] }
    }
    const two = (n: number) => String(n).padStart(2, '0')

    // WHY: 1900 and 2100 have no 29 February, 2000 has one.
    it('takes the days that the calendar has, from 1896 to 2104, and no others', () => {
      const validator = DateBox.validator({ partial: true })
      const wrong: string[] = []
      let days = 0
      for (let year = 1896; year <= 2104; year++) {
        for (let month = 0; month <= 13; month++) {
          for (let day = 0; day <= 32; day++) {
            const text = `${year}-${two(month)}-${two(day)}`
            const date = new Date(Date.UTC(year, month - 1, day))
            const exists = date.toISOString().slice(0, 10) === text
            days += exists ? 1 : 0
            if (validator.validate({ day: text }, true) !== exists) {
              wrong.push(text)
            }
          }
        }
      }
      expect(wrong).toEqual([])
      expect(days).toBe((Date.UTC(2105, 0, 1) - Date.UTC(1896, 0, 1)) / 86_400_000)
    })

    it.each([
      '',
      '2026-3-1',
      '26-03-01',
      '12026-03-01',
      '2026/03/01',
      '03/01/2026',
      '01-03-2026',
      '1 March 2026',
      '20260301',
      ' 2026-03-01',
      '2026-03-01 ',
      '2026-03-01\n',
      '2026-03-01T00:00:00Z',
      '2026-03-01,2026-03-02',
      '٢٠٢٦-٠٣-٠١',
    ])('refuses %j', text => {
      expect(accepts(text)).toMatchObject({
        ok: false,
        error: { path: 'day', code: 'DAY', message: 'Expected a real day such as 2026-12-31.' },
      })
    })

    it('has the tag `day`, and `string.date` the tag `date`', () => {
      const tagsOf = (prop: string) => [...DateBox.type.props.get(prop).type.tags].sort()
      expect(tagsOf('day')).toEqual(['day', 'string'])
      expect(tagsOf('d')).toEqual(['date', 'string'])
    })

    it('has its pattern in the JSON Schema, also in the strict ones', () => {
      const { pattern } = DateBox.type.props.get('day').metadata.get('expect.pattern')[0]
      const dayOf = (opts?: TJsonSchemaOptions) => buildJsonSchema(DateBox, opts).properties.day
      expect(dayOf()).toEqual({ type: ['string', 'null'], pattern })
      expect(dayOf({ strict: OPENAI_STRICT })).toEqual({ type: ['string', 'null'], pattern })
      expect(dayOf({ strict: ANTHROPIC_STRICT })).toEqual({ type: ['string', 'null'], pattern })
      const back = fromJsonSchema(buildJsonSchema(DateBox)).validator({ partial: true })
      expect(back.validate({ day: '2024-02-29' }, true)).toBe(true)
      expect(back.validate({ day: '2025-02-29' }, true)).toBe(false)
    })
  })
})
