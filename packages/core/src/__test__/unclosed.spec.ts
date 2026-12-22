import { describe, expect, it } from 'vitest'

import { getDefaultAtscriptConfig } from '../default-atscript-config'
import { AtscriptDoc } from '../document'
import { PluginManager } from '../plugin/plugin-manager'
import { tokenize } from '../tokenizer'

/* A block or a comment with no closing delimiter before the end of the file. */

async function unclosed(text: string) {
  const manager = new PluginManager(getDefaultAtscriptConfig())
  const doc = new AtscriptDoc('file:///m.as', await manager.getDocConfig(), manager)
  doc.update(text)
  return doc
    .getDiagMessages()
    .filter(m => m.message.startsWith('Unclosed'))
    .map(m => {
      const { start, end } = m.range
      return `${start.line}:${start.character}-${end.character} ${m.message}`
    })
}

describe('unclosed delimiters', () => {
  it('are reported at the opening delimiter', async () => {
    expect(await unclosed('export interface M {\n  a: string\n')).toEqual(['0:19-20 Unclosed "{"'])
    expect(await unclosed('export type M = (string | number\n')).toEqual(['0:16-17 Unclosed "("'])
    expect(
      await unclosed(
        'export interface M { a: string }\n/* note\nexport interface K { a: string }\n'
      )
    ).toEqual(['1:0-2 Unclosed "/*"'])
    expect(await unclosed('/*')).toEqual(['0:0-2 Unclosed "/*"'])
  })

  it('an outer block whose text ends with the closing of an inner one', async () => {
    expect(await unclosed('export interface M { a: { b: string }')).toEqual([
      '0:19-20 Unclosed "{"',
    ])
    expect(await unclosed('export interface M { a: (string')).toEqual([
      '0:19-20 Unclosed "{"',
      '0:24-25 Unclosed "("',
    ])
  })

  it('closed ones, and a line comment at the end of the file, are not', async () => {
    expect(
      await unclosed(
        "/* a */\nexport interface M { a: (string | number)[] /* b */\n '[': string }\n// c {"
      )
    ).toEqual([])
  })
})

describe('a pattern key being typed', () => {
  it('is read in linear time', () => {
    const started = performance.now()
    tokenize(`export interface M {\n  [/^${'[a-z]'.repeat(26)}\n}`)
    expect(performance.now() - started).toBeLessThan(500)
  })

  it.each(['/^[a-z]+$/i', '/[/]/', '/[\\]/]x/', '/a\\/b/', '/[^\\]]*/u', '/x[[]/'])(
    'reads %s whole',
    literal => {
      const [, , , block] = tokenize(`export interface M { [${literal}]: string }`)
      expect(block.children![0].children).toEqual([
        expect.objectContaining({ type: 'regexp', text: literal }),
      ])
    }
  )
})
