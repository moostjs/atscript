import path from 'path'

import { describe, expect, it } from 'vitest'

import { generatedMatcher } from './generated'

describe('generatedMatcher', () => {
  const root = path.resolve('/w/app')
  const at = (p: string) => path.join(root, p)

  it('no globs: no matcher', () => {
    expect(generatedMatcher(undefined, root)).toBeUndefined()
    expect(generatedMatcher([], root)).toBeUndefined()
  })

  it('globs relative to rootDir, with or without `./`', () => {
    for (const glob of ['src/generated/**', './src/generated/**']) {
      const matches = generatedMatcher([glob], root)!
      expect(matches(at('src/generated/a.as'))).toBe(true)
      expect(matches(at('src/generated/deep/b.as'))).toBe(true)
      expect(matches(at('src/a.as'))).toBe(false)
      expect(matches(at('lib/src/generated/a.as'))).toBe(false)
    }
    const flat = generatedMatcher(['src/generated/*.as'], root)!
    expect(flat(at('src/generated/a.as'))).toBe(true)
    expect(flat(at('src/generated/deep/b.as'))).toBe(false)
  })

  it('absolute globs, and globs reaching out of rootDir', () => {
    const matches = generatedMatcher([path.resolve('/w/gen/**'), '../shared/generated/**'], root)!
    expect(matches(path.resolve('/w/gen/a.as'))).toBe(true)
    expect(matches(path.resolve('/w/shared/generated/a.as'))).toBe(true)
    expect(matches(path.resolve('/w/shared/a.as'))).toBe(false)
    // (`**` stays under rootDir)
    expect(generatedMatcher(['**'], root)!(path.resolve('/w/other/a.as'))).toBe(false)
  })

  it('a leading `!` is literal, as in `include`: never a match of every other file', () => {
    expect(generatedMatcher(['!src/generated/a.as'], root)!(at('src/b.as'))).toBe(false)
  })

  it('a leading `#` is literal, as in `include`: never a comment matching nothing', () => {
    const matches = generatedMatcher(['#generated/**'], root)!
    expect(matches(at('#generated/a.as'))).toBe(true)
    expect(matches(at('generated/a.as'))).toBe(false)
  })
})
