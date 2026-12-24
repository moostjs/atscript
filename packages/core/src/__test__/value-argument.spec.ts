import { beforeAll, describe, expect, it } from 'vitest'

import { AnnotationSpec } from '../annotations'
import type { TAtscriptDocConfig } from '../document'
import { AtscriptDoc } from '../document'
import { PluginManager } from '../plugin/plugin-manager'

/*
 * The `value` argument kind: a string, number or boolean literal. A number / boolean must fit
 * the annotated field's type; a string fits any field. On a `decimal`-only or `long`-only field
 * either one is the value's text, so it must be valid text of that kind.
 */

const plugin = {
  name: 'value-test',
  config() {
    return {
      annotations: {
        x: {
          default: new AnnotationSpec({
            nodeType: ['prop'],
            argument: { name: 'value', type: 'value' },
          }),
        },
      },
    }
  },
}

let docConfig: TAtscriptDocConfig

beforeAll(async () => {
  docConfig = await new PluginManager({ plugins: [plugin] }).getDocConfig()
})

function errors(source: string) {
  const doc = new AtscriptDoc('file:///proj/test.as', docConfig)
  doc.update(source)
  return doc
    .getDiagMessages()
    .filter(m => m.severity === 1)
    .map(m => m.message)
}

describe('`value` annotation argument', () => {
  it('accepts a number for a number field, a boolean for a boolean field', () => {
    expect(
      errors(`interface A {
  @x.default 0
  count: number
  @x.default -1.5
  ratio: number.double
  @x.default 3
  level?: number.int | null
  @x.default true
  on: boolean
  @x.default 1
  kind: 1 | 2
}`)
    ).toEqual([])
  })

  it('accepts a string for any field', () => {
    expect(
      errors(`interface A {
  @x.default 'active'
  status: string
  @x.default '0'
  count: number
  @x.default '{"a":1}'
  data: { a: number }
}`)
    ).toEqual([])
  })

  it('accepts any literal for an `unknown` field', () => {
    expect(
      errors(`interface A {
  @x.default 0
  a: unknown
  @x.default false
  b: unknown
}`)
    ).toEqual([])
  })

  it('refuses a number or boolean that does not fit the field type', () => {
    expect(
      errors(`interface A {
  @x.default 0
  name: string
  @x.default true
  count: number
  @x.default true
  price: decimal
}`)
    ).toEqual([
      '@x.default at argument #1 ("value"): a number does not fit the field\'s type (string).',
      '@x.default at argument #1 ("value"): a boolean does not fit the field\'s type (number).',
      '@x.default at argument #1 ("value"): a boolean does not fit the field\'s type (decimal).',
    ])
  })

  it('accepts a number on a decimal field', () => {
    expect(
      errors(`interface A {
  @x.default 0
  price: decimal
  @x.default 12.50
  total?: decimal | null
}`)
    ).toEqual([])
  })

  it('names an inline object or a tuple with one member as what it is', () => {
    expect(
      errors(`interface A {
  @x.default 1
  a: { n: number }
  @x.default 1
  b: [number]
  @x.default 1
  c: (number)
}`)
    ).toEqual([
      '@x.default at argument #1 ("value"): a number does not fit the field\'s type (object).',
      '@x.default at argument #1 ("value"): a number does not fit the field\'s type (tuple).',
    ])
  })

  it('reads a scalar merge as the merged type', () => {
    expect(
      errors(`type Int = number & number.int
type Any = unknown & number
interface A {
  @x.default 1
  a: number & number.int
  @x.default 2
  b: Int
  @x.default 3
  c: Any
  @x.default 4
  d: unknown & number
  @x.default 'x'
  e: Int
}`)
    ).toEqual([])
    expect(
      errors(`interface A {
  @x.default true
  a: number & number.int
  @x.default 1
  b: unknown & string
}`)
    ).toEqual([
      '@x.default at argument #1 ("value"): a boolean does not fit the field\'s type (number).',
      '@x.default at argument #1 ("value"): a number does not fit the field\'s type (string).',
    ])
  })

  it('checks the field an annotate entry names', () => {
    expect(
      errors(`interface A { name: string, count: number }
annotate A {
  @x.default 0
  count
  @x.default 0
  name
}`)
    ).toEqual([
      '@x.default at argument #1 ("value"): a number does not fit the field\'s type (string).',
    ])
  })

  it('refuses other tokens', () => {
    expect(
      errors(`interface A {
  @x.default yes
  on: boolean
}`)
    ).toEqual(['@x.default at argument #1 ("value") must be one of [true, false]'])
  })

  describe('on a long field: right or a compile error', () => {
    const LONG_RULE =
      'an integer from -9223372036854775808 to 9223372036854775807, no "+" or leading zeros'
    const longErrors = (arg: string, type = 'long') =>
      errors(`interface A {\n  @x.default ${arg}\n  a: ${type}\n}`)

    // WHY: an ordinary small integer is a long's text as written (generators emit `"42"`).
    it('accepts 42, 0 and the safe-integer bound as numbers', () => {
      expect(longErrors('42')).toEqual([])
      expect(longErrors('0', 'long | null')).toEqual([])
      expect(longErrors('-9007199254740991')).toEqual([])
    })

    // WHY: "1.5" is no long's text — the validator would drop the default silently at runtime.
    it('refuses 1.5', () => {
      expect(longErrors('1.5')).toEqual([
        `@x.default at argument #1 ("value"): 1.5 is not a long (${LONG_RULE}).`,
      ])
    })

    // WHY: a number literal above 2^53 is rounded wherever it is read as a JS number.
    it('refuses 9007199254740993 as a number, pointing to a string literal', () => {
      expect(longErrors('9007199254740993')).toEqual([
        '@x.default at argument #1 ("value"): 9007199254740993 is beyond 2^53, where a number literal loses digits: write it as a string literal (\'9007199254740993\').',
      ])
    })

    // WHY: forms other than a long's text are emitted as written and refused by the validator.
    it('refuses -0, 01, +5, 1e3 and 1.0 as numbers', () => {
      for (const arg of ['-0', '01', '+5', '1e3', '1.0']) {
        expect(longErrors(arg), arg).toEqual([
          `@x.default at argument #1 ("value"): ${arg} is not a long (${LONG_RULE}).`,
        ])
      }
    })

    // WHY: a string literal keeps every digit — the way to write a long beyond 2^53.
    it("accepts '9007199254740993' and the int64 bounds as strings", () => {
      expect(longErrors("'9007199254740993'")).toEqual([])
      expect(longErrors("'9223372036854775807'", 'long | null')).toEqual([])
      expect(longErrors("'-9223372036854775808'")).toEqual([])
    })

    // WHY: a string on a long field is the value itself, checked by the validator's rule.
    it("refuses '-0', '01', '+1' and strings out of the int64 range", () => {
      expect(longErrors("'-0'")).toEqual([
        `@x.default at argument #1 ("value"): '-0' is not a long (${LONG_RULE}).`,
      ])
      for (const arg of ["'01'", "'+1'", "'9223372036854775808'", "'-9223372036854775809'"]) {
        expect(longErrors(arg), arg).toHaveLength(1)
      }
    })

    // WHY: a boolean is never a long.
    it('refuses a boolean', () => {
      expect(longErrors('true')).toEqual([
        '@x.default at argument #1 ("value"): a boolean does not fit the field\'s type (long).',
      ])
    })

    // WHY: a union with another member keeps its literal meaning (a string reads as JSON, a
    // number fits `number`) — only a long-only field is checked as long text.
    it('leaves unions with string / number / decimal members as before', () => {
      expect(longErrors("'auto'", "long | 'auto'")).toEqual([])
      expect(longErrors('1.5', 'long | number')).toEqual([])
      expect(longErrors('1.5', 'long | decimal')).toEqual([])
      expect(longErrors('1.5', 'long | string')).toEqual([])
    })
  })

  describe('on a decimal field: right or a compile error', () => {
    const decimalErrors = (arg: string, type = 'decimal') =>
      errors(`interface A {\n  @x.default ${arg}\n  a: ${type}\n}`)

    // WHY: a literal in the validator's decimal grammar is emitted as its text and validates.
    it('accepts 0.5, -12.30, 7 and +5 as numbers and as strings', () => {
      for (const arg of ['0.5', '-12.30', '7', '+5']) {
        expect(decimalErrors(arg, 'decimal | null'), arg).toEqual([])
        expect(decimalErrors(`'${arg}'`), arg).toEqual([])
      }
    })

    // WHY: `.5` / `1e3` are emitted as written, fail the validator's grammar and the default
    // would be dropped silently at runtime.
    it('refuses .5 and 1e3 with a hint', () => {
      expect(decimalErrors('.5')).toEqual([
        '@x.default at argument #1 ("value"): .5 is not a decimal literal: write 0.5.',
      ])
      expect(decimalErrors('-.5')).toEqual([
        '@x.default at argument #1 ("value"): -.5 is not a decimal literal: write -0.5.',
      ])
      expect(decimalErrors('1e3')).toEqual([
        '@x.default at argument #1 ("value"): 1e3 is not a decimal literal: write digits with an optional sign and fraction (-12.30).',
      ])
    })

    // WHY: a string on a decimal field is the value itself, checked by the validator's grammar.
    it("refuses '.5', '1e3' and 'abc' as strings", () => {
      expect(decimalErrors("'.5'")).toEqual([
        "@x.default at argument #1 (\"value\"): '.5' is not a decimal: write '0.5'.",
      ])
      for (const arg of ["'1e3'", "'abc'", "''"]) {
        expect(decimalErrors(arg), arg).toHaveLength(1)
      }
    })

    // WHY: a union with another member keeps its literal meaning — only a decimal-only field is
    // checked as decimal text.
    it('leaves unions with string / number / long members as before', () => {
      expect(decimalErrors("'n/a'", "decimal | 'n/a'")).toEqual([])
      expect(decimalErrors('1e3', 'decimal | number')).toEqual([])
      expect(decimalErrors('.5', 'decimal | long')).toEqual([])
      expect(decimalErrors("'abc'", 'decimal | number')).toEqual([])
    })
  })
})
