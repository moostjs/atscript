import { expect, it } from 'vitest'

import { AnnotationSpec } from '../annotations'
import { AtscriptDoc } from '../document'
import { createAtscriptPlugin } from '../plugin'
import { PluginManager } from '../plugin/plugin-manager'

/* What a plugin's primitives and annotations promise. */

async function messages(source: string, config: object) {
  const plugin = createAtscriptPlugin({ name: 'p', config: () => config })
  const docConfig = await new PluginManager({ plugins: [plugin] }).getDocConfig()
  const doc = new AtscriptDoc('file:///proj/test.as', docConfig)
  doc.update(source)
  return doc.getDiagMessages().map(m => m.message)
}

it('an extension that is a container cannot be a type itself', async () => {
  const config = {
    primitives: {
      geo: {
        type: 'string',
        extensions: { area: { isContainer: true, extensions: { city: {} } } },
      },
    },
  }
  expect(await messages('interface A {\n  y: geo.area\n}', config)).toEqual([
    '"geo.area" is a container type — use one of its extensions',
  ])
  expect(await messages('interface A {\n  x: geo\n  y: geo.area.city\n}', config)).toEqual([])
})

it('defType "any" accepts the `unknown` primitive, and nothing else', async () => {
  const config = { annotations: { x: { any: new AnnotationSpec({ defType: ['any'] }) } } }
  expect(await messages('interface A {\n  @x.any\n  a: unknown\n}', config)).toEqual([])
  expect(await messages('interface A {\n  @x.any\n  a: string\n}', config)).toHaveLength(1)
})

it('the docs of an annotation without a description say nothing', () => {
  const spec = new AnnotationSpec({ argument: { name: 'a', type: 'string' } })
  expect(spec.renderDocs('@x.y')).not.toContain('undefined')
  expect(spec.renderDocs(0)).not.toContain('undefined')
})
