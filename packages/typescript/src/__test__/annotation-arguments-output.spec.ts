import { AnnotationSpec, build, createAtscriptPlugin } from '@atscript/core'
import { expect, it } from 'vitest'

import { tsPlugin } from '../plugin'
import type { TAtscriptAnnotatedType, TAtscriptTypeObject } from '../runtime/annotated-type'
import { buildJsonSchema, mergeJsonSchemas } from '../runtime/json-schema'
import { tmpBuilder } from './tmp-build'

const load = tmpBuilder('atscript-output-')

const text = { name: 'text', type: 'string' } as const
const plugin = createAtscriptPlugin({
  name: 'output-test',
  config: () => ({
    primitives: { geo: { type: 'number', extensions: { lat: { tags: ['angle'] } } } },
    annotations: {
      x: {
        list: new AnnotationSpec({ multiple: true, argument: text }),
        all: new AnnotationSpec({ multiple: true, mergeStrategy: 'append', argument: text }),
        where: new AnnotationSpec({ argument: { name: 'filter', type: 'query' } }),
      },
    },
  }),
})

const meta = (t: TAtscriptAnnotatedType, name: string) =>
  (t.type as TAtscriptTypeObject).props.get(name)!.metadata as unknown as Map<string, unknown>

it('a list annotation without `append`: the values of a field replace those of its type', async () => {
  const { load: imp } = await load(
    {
      'm.as': `
@x.list 'type'
@x.all 'type'
export type Name = string
@x.list 'alias 1'
@x.list 'alias 2'
export type Alias = Name
export interface Row {
  @x.list 'field 1'
  @x.list 'field 2'
  @x.all 'field'
  own: Name
  inherited: Name
  alias: Alias
}`,
    },
    [plugin]
  )
  const { Row } = await imp('m.as')
  expect(meta(Row, 'own').get('x.list')).toEqual(['field 1', 'field 2'])
  expect(meta(Row, 'own').get('x.all')).toEqual(['type', 'field'])
  expect(meta(Row, 'inherited').get('x.list')).toEqual(['type'])
  expect(meta(Row, 'alias').get('x.list')).toEqual(['alias 1', 'alias 2'])
})

it('a pattern of a condition keeps its flags', async () => {
  const { load: imp } = await load(
    {
      'm.as': `
export interface Row {
  @x.where \`name matches /^a\\/b/i\`
  flags: string
  @x.where \`name matches /^a/dg\`
  noEffect: string
  @x.where \`name matches /^a/\`
  name: string
}`,
    },
    [plugin]
  )
  const { Row } = await imp('m.as')
  const right = (name: string) => (meta(Row, name).get('x.where') as { right: unknown }).right
  expect(right('flags')).toBe('/^a\\/b/i')
  expect(right('noEffect')).toBe('^a')
  expect(right('name')).toBe('^a')
})

it('a discriminator maps unnamed members of a union in a field to nothing', async () => {
  const { load: imp } = await load({
    'm.as': `
export interface Card { kind: 'card', no: string }
export interface Order {
  inline: { kind: 'card' } | { kind: 'invoice' }
  mixed: Card | { kind: 'invoice' }
}
export type Pay = { kind: 'card' } | { kind: 'invoice' }`,
  })
  const { Order, Pay } = await imp('m.as')
  const { properties } = buildJsonSchema(Order) as any
  expect(properties.inline.discriminator).toEqual({ propertyName: 'kind' })
  expect(properties.mixed.discriminator).toEqual({
    propertyName: 'kind',
    mapping: { card: '#/$defs/Card' },
  })
  expect(buildJsonSchema(Pay).discriminator).toEqual({
    propertyName: 'kind',
    mapping: { card: '#/oneOf/0', invoice: '#/oneOf/1' },
  })
})

it('a recursive union has one definition, as the root and in a field', async () => {
  const { load: imp } = await load({
    'm.as': `
export type Expr = { op: 'and', items: Expr[] } | { op: 'eq', field: string }
export interface Rule { when: Expr }`,
  })
  const { Expr, Rule } = await imp('m.as')
  for (const types of [
    [Expr, Rule],
    [Rule, Expr],
  ]) {
    const { $defs } = mergeJsonSchemas(types)
    expect(Object.keys($defs)).toEqual(['Expr'])
    expect($defs.Expr.discriminator).toEqual({ propertyName: 'op' })
  }
})

it('the declarations: `@emit.jsonSchema` per declaration, the words of `tags`', async () => {
  const { dir } = await load({
    'm.as': `
@emit.jsonSchema
export interface On { a: string }
export interface Off { a: string }
@emit.jsonSchema
export type OnType = string
export annotate On as OffCopy { a }
@emit.jsonSchema
export annotate Off as OnCopy { a }
export annotate Off as Same { a }
export type OnAlias = On
export type OnAgain = OnAlias
@meta.label 'Own type'
export type OnLabelled = On
export type OffAlias = Off`,
  })
  const repo = await build({ rootDir: dir, entries: ['m.as'], plugins: [tsPlugin(), plugin] })
  const out = await repo.generate({ format: 'dts' })
  const dts = out.find(f => f.fileName === 'm.as.d.ts')!.content
  const states = [...dts.matchAll(/declare (?:class|namespace) (\w+)[^{]*\{([^}]*toJsonSchema)?/g)]
  const disabled = '@deprecated JSON Schema support is disabled'
  expect(states.map(([, name, body]) => [name, body && body.includes(disabled)])).toEqual([
    ['On', false],
    ['Off', true],
    ['OnType', false],
    ['OffCopy', true],
    ['OnCopy', false],
    ['Same', undefined],
    // (an alias without annotations is its target, one with some a type of its own)
    ['OnAlias', false],
    ['OnAgain', false],
    ['OnLabelled', true],
    ['OffAlias', true],
  ])
  const globals = out.find(f => f.fileName === 'atscript.d.ts')!.content
  expect(globals).toMatch(
    /AtscriptPrimitiveTags =[^\n]*"angle"|AtscriptPrimitiveTags =[^}]*'angle'/
  )
})
