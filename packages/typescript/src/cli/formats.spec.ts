import { DEFAULT_FORMAT } from '@atscript/core'
import { describe, expect, it } from 'vitest'

import { parseFormats } from './formats'

describe('the formats of `asc -f`', () => {
  it.each([
    [undefined, [DEFAULT_FORMAT]],
    ['', [DEFAULT_FORMAT]],
    ['js', ['js']],
    ['dts,js', ['dts', 'js']],
    [' js, dts ,js,', ['js', 'dts']],
  ])('%j', (option, formats) => {
    expect(parseFormats(option)).toEqual(formats)
  })
})
