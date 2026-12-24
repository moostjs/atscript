// eslint-disable max-lines
/* eslint-disable @typescript-eslint/no-non-null-assertion */
/* eslint-disable sonarjs/no-duplicate-string */
import { describe, expect, it } from 'vitest'

import { AnnotationSpec } from './annotations'
import { expectAnnotations } from './defaults/expect-annotations'
import { AtscriptDoc } from './document'
import type { SemanticAnnotateNode, SemanticGroup, SemanticInterfaceNode } from './parser/nodes'
import {
  isAnnotate,
  isGroup,
  isPrimitive,
  isStructure,
  type TAnnotationTokens,
} from './parser/nodes'
import { SemanticPrimitiveNode } from './parser/nodes/primitive-node'
import type { SemanticStructureNode } from './parser/nodes/structure-node'
import { Token } from './parser/token'

/** The `annotate` blocks of `doc` targeting `name`. */
const blocksOf = (doc: AtscriptDoc, name: string) =>
  doc.nodes.filter((n): n is SemanticAnnotateNode => isAnnotate(n) && n.targetName === name)

const primitives = new Map<string, SemanticPrimitiveNode>()
primitives.set(
  'string',
  new SemanticPrimitiveNode('string', {
    type: 'string',
    extensions: {
      email: {
        type: 'string',
        annotations: {
          'expect.pattern': {
            pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,4}$',
          },
        },
      },
    },
  })
)
primitives.set(
  'number',
  new SemanticPrimitiveNode('number', {
    type: 'number',
    extensions: {
      int: { type: 'number', annotations: { 'expect.int': true } },
      positive: { type: 'number', annotations: { 'expect.min': 0 } },
    },
  })
)
primitives.set(
  'phantom',
  new SemanticPrimitiveNode('phantom', {
    type: 'phantom',
  })
)
primitives.set(
  'ui',
  new SemanticPrimitiveNode('ui', {
    type: 'phantom',
    isContainer: true,
    extensions: {
      action: {},
      divider: {},
    },
  })
)

describe('document', () => {
  it('should register import', () => {
    const doc = new AtscriptDoc('file:///home/test.as', {})
    doc.update(`import { foo } from './bar'`)
    expect(doc.imports.get('file:///home/bar.as')?.from.text).toBe('./bar')
    expect(doc.imports.get('file:///home/bar.as')?.imports[0].text).toBe('foo')
    expect(doc.registry.definitions.has('foo')).toBeTruthy()
  })

  it('should register multiline error', () => {
    const doc = new AtscriptDoc('test', {})
    doc.update(`type Type = "text
      end"`)
    const mes = doc.getDiagMessages()
    expect(mes).toHaveLength(2)
    expect(mes).toContainEqual(expect.objectContaining({ message: 'Unexpected end of string' }))
  })

  it('should refer imports', () => {
    const doc = new AtscriptDoc('file:///home/test.as', {})
    doc.update(`
      import { foo } from './bar'
      type Type = foo
      `)
    expect(doc.imports.get('file:///home/bar.as')?.from.text).toBe('./bar')
    expect(doc.imports.get('file:///home/bar.as')?.imports[0].text).toBe('foo')
    expect(doc.referred).toHaveLength(2)
    expect(doc.referred[1].range).toEqual({
      start: {
        line: 2,
        character: 18,
      },
      end: {
        line: 2,
        character: 21,
      },
    })
  })

  it('should register bare specifier import with bare: placeholder key', () => {
    const doc = new AtscriptDoc('file:///home/test.as', {})
    doc.update(`import { User } from 'my-lib/user'`)
    expect(doc.imports.get('bare:my-lib/user.as')?.from.text).toBe('my-lib/user')
    expect(doc.imports.get('bare:my-lib/user.as')?.imports[0].text).toBe('User')
  })

  it('should register scoped bare specifier import', () => {
    const doc = new AtscriptDoc('file:///home/test.as', {})
    doc.update(`import { Model } from '@org/pkg/model'`)
    expect(doc.imports.get('bare:@org/pkg/model.as')?.from.text).toBe('@org/pkg/model')
    expect(doc.imports.get('bare:@org/pkg/model.as')?.imports[0].text).toBe('Model')
  })

  it('should rekey import from bare: to file: URI', () => {
    const doc = new AtscriptDoc('file:///home/test.as', {})
    doc.update(`import { User } from 'my-lib/user'`)
    expect(doc.imports.has('bare:my-lib/user.as')).toBe(true)

    doc.rekeyImport('bare:my-lib/user.as', 'file:///resolved/node_modules/my-lib/src/user.as')
    expect(doc.imports.has('bare:my-lib/user.as')).toBe(false)
    expect(doc.imports.get('file:///resolved/node_modules/my-lib/src/user.as')?.from.text).toBe(
      'my-lib/user'
    )
  })

  it('should resolve import ID via resolvedImports cache', () => {
    const doc = new AtscriptDoc('file:///home/test.as', {})
    doc.resolvedImports.set('bare:my-lib/user.as', 'file:///resolved/path/user.as')
    expect(doc.resolveImportId('bare:my-lib/user.as')).toBe('file:///resolved/path/user.as')
    expect(doc.resolveImportId('file:///home/bar.as')).toBe('file:///home/bar.as')
  })

  it('should clear resolvedImports on cleanup', () => {
    const doc = new AtscriptDoc('file:///home/test.as', {})
    doc.resolvedImports.set('bare:test.as', 'file:///resolved.as')
    doc.update('')
    expect(doc.resolvedImports.size).toBe(0)
  })

  it('should return local definitions 1', () => {
    const doc = new AtscriptDoc('file-1.as', {})
    doc.update(
      `type Type = string
      interface IName { prop: Type }`
    )
    const resultingRange = {
      start: {
        line: 0,
        character: 5,
      },
      end: {
        line: 0,
        character: 9,
      },
    }
    expect(doc.getToDefinitionAt(1, 32)?.[0]).toEqual(
      expect.objectContaining({
        targetUri: 'file-1.as',
        targetRange: resultingRange,
        targetSelectionRange: resultingRange,
      })
    )
  })

  it('should return local definitions 2', () => {
    const doc = new AtscriptDoc('file-1.as', {})
    doc.update(
      `
      interface IName { prop: Type }
      type Type = string
      type Type2 = IName
      `
    )
    const resultingRange1 = {
      start: {
        line: 2,
        character: 11,
      },
      end: {
        line: 2,
        character: 15,
      },
    }
    const resultingRange2 = {
      start: {
        line: 1,
        character: 16,
      },
      end: {
        line: 1,
        character: 21,
      },
    }
    expect(doc.getToDefinitionAt(1, 32)?.[0]).toEqual(
      expect.objectContaining({
        targetUri: 'file-1.as',
        targetRange: resultingRange1,
        targetSelectionRange: resultingRange1,
      })
    )
    expect(doc.getToDefinitionAt(3, 21)?.[0]).toEqual(
      expect.objectContaining({
        targetUri: 'file-1.as',
        targetRange: resultingRange2,
        targetSelectionRange: resultingRange2,
      })
    )
  })

  it('should return imported definitions', () => {
    const doc1 = new AtscriptDoc('file:///home/file-1.as', {})
    const doc2 = new AtscriptDoc('file:///home/file-2.as', {})
    doc1.update(`export type Type = string`)
    doc2.update(`import { Type } from './file-1'
      type Type2 = Type
      `)
    doc2.updateDependencies([doc1])
    const resultingRange = {
      start: {
        line: 0,
        character: 12,
      },
      end: {
        line: 0,
        character: 16,
      },
    }
    expect(doc2.getToDefinitionAt(1, 22)?.[0]).toEqual(
      expect.objectContaining({
        targetUri: 'file:///home/file-1.as',
        targetRange: resultingRange,
        targetSelectionRange: resultingRange,
      })
    )
  })

  it('should not save definitions to referred array', () => {
    const doc = new AtscriptDoc('file:///home/file-1.as', {})
    doc.update(`
      import {TName1} from './file-2'
      type TName = 'text'
      interface TName { prop: 'text' }
      `)
    expect(doc.referred).toHaveLength(1)
  })

  it('should provide local usage list', () => {
    const doc = new AtscriptDoc('file:///home/file-1.as', {})
    doc.update(`
      type Type = 'text'
      interface TName { prop: Type }
      `)
    const def = doc.registry.definitions.get('Type')!
    const refs = doc.usageListFor(def)
    expect(refs).toHaveLength(1)
  })

  it('should provide global usage list', () => {
    const doc1 = new AtscriptDoc('file:///home/file-1.as', {})
    const doc2 = new AtscriptDoc('file:///home/file-2.as', {})
    doc1.update(`export type Type = 'text'`)
    doc2.update(`import {Type} from './file-1'
      type Type2 = Type
      interface IFace { prop: Type }
      `)
    doc2.updateDependencies([doc1])
    const def = doc1.registry.definitions.get('Type')!
    const refs = doc2.usageListFor(def)
    expect(refs).toHaveLength(3)
  })

  it('should return def token at pos', () => {
    const doc = new AtscriptDoc('file:///home/file-1.as', {})
    doc.update(`
      type Type = 'text'
      interface TName { prop: Type }
      `)
    expect(doc.tokensIndex.at(1, 14)).toEqual(expect.objectContaining({ text: 'Type' }))
    expect(doc.tokensIndex.at(1, 14)).toEqual(expect.objectContaining({ text: 'Type' }))
  })

  it('should mark tokens with proper flags', () => {
    const doc = new AtscriptDoc('file:///home/file-1.as', {})
    doc.update(`
      import { Imported } from './file-2'
      type Type = 'string'
      export type Exported = Imported
      interface IFace { 
        prop: Type
        prop2: string
      }
      `)
    // Imported
    let p = [1, 20] as [number, number]
    expect(doc.tokensIndex.at(...p)).toHaveProperty('_data.text', 'Imported')
    expect(doc.tokensIndex.at(...p)).toHaveProperty('imported', true)
    expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isDefinition', true)
    expect(doc.tokensIndex.at(...p)).toHaveProperty('isReference', true)
    // './file-2'
    p = [1, 35]
    expect(doc.tokensIndex.at(...p)).toHaveProperty('_data.text', './file-2')
    expect(doc.tokensIndex.at(...p)).toHaveProperty('fromPath', './file-2')
    expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isDefinition', true)
    expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isReference', true)
    // Type
    p = [2, 14]
    expect(doc.tokensIndex.at(...p)).toHaveProperty('_data.text', 'Type')
    expect(doc.isExported(doc.tokensIndex.at(...p)!.parentNode!)).toBe(false)
    expect(doc.tokensIndex.at(...p)).toHaveProperty('isDefinition', true)
    expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isReference', true)
    // 'string'
    p = [2, 23]
    expect(doc.tokensIndex.at(...p)).toBeUndefined()
    // Exported
    p = [3, 22]
    expect(doc.tokensIndex.at(...p)).toHaveProperty('_data.text', 'Exported')
    expect(doc.isExported(doc.tokensIndex.at(...p)!.parentNode!)).toBe(true)
    expect(doc.tokensIndex.at(...p)).toHaveProperty('isDefinition', true)
    expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isReference', true)
    // IFace
    p = [4, 19]
    expect(doc.tokensIndex.at(...p)).toHaveProperty('_data.text', 'IFace')
    expect(doc.isExported(doc.tokensIndex.at(...p)!.parentNode!)).toBe(false)
    expect(doc.tokensIndex.at(...p)).toHaveProperty('isDefinition', true)
    expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isReference', true)
    // >prop<: Type
    // p = [5, 11] // todo: add isProp flag logic
    // expect(doc.tokensIndex.at(...p)).toHaveProperty('_data.text', 'prop')
    // expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isDefinition', true)
    // expect(doc.tokensIndex.at(...p)).toHaveProperty('isProp', true)
    // prop: >Type<
    p = [5, 17]
    expect(doc.tokensIndex.at(...p)).toHaveProperty('_data.text', 'Type')
    expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isDefinition', true)
    expect(doc.tokensIndex.at(...p)).toHaveProperty('isReference', true)
    // prop2: >string<
    p = [6, 17]
    expect(doc.tokensIndex.at(...p)).toHaveProperty('_data.text', 'string')
    expect(doc.tokensIndex.at(...p)).not.toHaveProperty('isDefinition', true)
    expect(doc.tokensIndex.at(...p)).toHaveProperty('isReference', true)
  })

  it('should recognize primitives', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace {prop: string}`)
    expect(doc.registry.isDefined('string')).toBeTruthy()
  })

  it('should detect duplicate props', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace {
        prop: string
        prop: number
      }`)
    expect(doc.getDiagMessages()).toMatchObject([
      {
        severity: 1,
        message: 'Duplicate prop identifier',
        range: {
          start: { character: 8, line: 2 },
          end: { character: 12, line: 2 },
        },
      },
    ])
  })

  it('should register structure block in map', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace {
        prop: string
        prop: number
      }`)
    const block = doc.blocksIndex.at(1, 2)
    expect(block).toBeDefined()
    expect(block?.blockType).toBe('structure')
  })

  it('should unwind primitive types', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace {
        prop: { nested1: { nested2: string } }
      }`)
    const str = doc.unwindType('string')
    expect(str).toBeDefined()
    expect(str?.def).toBeDefined()
    expect(str?.def.entity).toEqual('primitive')
    const num = doc.unwindType('number')
    expect(num).toBeDefined()
    expect(num?.def).toBeDefined()
    expect(num?.def.entity).toEqual('primitive')
  })

  it('should unwind extended primitive types', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace {
        prop: { nested1: { nested2: string } }
      }`)
    const str = doc.unwindType('string', ['email'])
    expect(str).toBeDefined()
    expect(str?.def).toBeDefined()
    expect(str?.def.entity).toEqual('primitive')
    if (isPrimitive(str?.def)) {
      expect(str.def.config.annotations).toHaveProperty('expect.pattern')
      expect(str.def.annotations).toHaveLength(1)
      expect(str.def.annotations?.[0]?.name).toBe('expect.pattern')
    }
    const num = doc.unwindType('number', ['int'])
    expect(num).toBeDefined()
    expect(num?.def).toBeDefined()
    expect(num?.def.entity).toEqual('primitive')
    if (isPrimitive(num?.def)) {
      expect(num.def.config.annotations).toHaveProperty('expect.int')
      expect(num.def.annotations).toHaveLength(1)
      expect(num.def.annotations?.[0]?.name).toBe('expect.int')
    }
  })

  it('must call unwind watch on every intermediate definition', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace {
        prop1: {
          prop2: string.email
        }
      }
      type Type = IFace.prop1.prop2
      interface IFace2 {
        prop: Type
      }  
      `)
    const intermediates = [] as string[]
    const n1 = doc.getDeclarationOwnerNode('Type')!.node!
    console.log('n1', n1.id)
    const unwound = doc.unwindType('IFace2', ['prop'], node => intermediates.push(node.id!))
    expect(unwound?.def?.id).toBe('email')
    expect(intermediates).toEqual(['Type', 'prop2', 'email'])
  })

  it('should unwind interfaces props in simple interface', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace {
        prop: { nested1: { nested2: string } }
      }`)
    const prop = doc.unwindType('IFace', ['prop'])?.def
    const nested1 = doc.unwindType('IFace', ['prop', 'nested1'])?.def
    // const nested2 = doc.unwindType('IFace', ['prop', 'nested1', 'nested2'])
    expect(prop).toBeDefined()
    expect(prop!.entity).toBe('structure')
    expect(nested1).toBeDefined()
    expect(nested1!.entity).toBe('structure')
    // expect(nested2).toBeDefined()
  })
  it('should unwind interfaces via type', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace {
        prop: { nested1: { nested2: string } }
      }
      type TFace1 = IFace
      type TFace2 = TFace1`)
    const type = doc.unwindType('TFace2')?.def
    const prop = doc.unwindType('TFace2', ['prop'])?.def
    const nested1 = doc.unwindType('TFace2', ['prop', 'nested1'])?.def
    // const nested2 = doc.unwindType('TFace2', ['prop', 'nested1', 'nested2'])
    expect(type).toBeDefined()
    expect(type!.entity).toBe('interface')
    expect(prop).toBeDefined()
    expect(prop!.entity).toBe('structure')
    expect(nested1).toBeDefined()
    expect(nested1!.entity).toBe('structure')
    // expect(nested2).toBeDefined()
  })
  it('should unwind interfaces with nested interfaces', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace1 {
        prop: { nested1: { nested2: string } }
      }
      interface IFace2 {
          prop1: IFace1
          prop2: IFace1.prop
          prop3: IFace1.prop.nested1
          prop4: IFace1.prop.nested1.nested2
        }
      }`)
    const prop1 = doc.unwindType('IFace2', ['prop1'])?.def
    expect(prop1).toBeDefined()
    expect(prop1?.entity).toBe('interface')
    const prop2 = doc.unwindType('IFace2', ['prop2'])?.def
    expect(prop2).toBeDefined()
    expect(prop2?.entity).toBe('structure')
    expect(Array.from((prop2 as SemanticStructureNode).props.keys())).toEqual(['nested1'])
    const prop2Nested = doc.unwindType('IFace2', ['prop2', 'nested1'])?.def
    expect(prop2Nested).toBeDefined()
    expect(prop2Nested?.entity).toBe('structure')
    expect(Array.from((prop2Nested as SemanticStructureNode).props.keys())).toEqual(['nested2'])
    const prop2Nested2 = doc.unwindType('IFace2', ['prop2', 'nested1', 'nested2'])?.def
    expect(prop2Nested2).toBeDefined()
    expect(prop2Nested2?.entity).toBe('primitive')
    expect(prop2Nested2?.id).toBe('string')
    const prop3 = doc.unwindType('IFace2', ['prop3'])?.def
    expect(prop3).toBeDefined()
    expect(prop3?.entity).toBe('structure')
    expect(Array.from((prop3 as SemanticStructureNode).props.keys())).toEqual(['nested2'])
    const prop4 = doc.unwindType('IFace2', ['prop4'])?.def
    expect(prop4).toBeDefined()
    expect(prop4?.entity).toBe('primitive')
    expect(prop4?.id).toBe('string')
  })

  it('should return definition for chained ref level 2', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(
      `
       interface IName { prop: { prop2: string } }
       interface IName2 { prop2: IName.prop.prop2 }
      `
    )
    const resultingRange = {
      start: {
        line: 1,
        character: 33,
      },
      end: {
        line: 1,
        character: 38,
      },
    }
    const def = doc.getToDefinitionAt(2, 47)?.[0]
    expect(def).toEqual(
      expect.objectContaining({
        targetUri: 'file-1.as',
        targetRange: resultingRange,
        targetSelectionRange: resultingRange,
      })
    )
  })

  it('should return definition for chained ref level 1', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(
      `
       interface IName { prop: { prop2: string } }
       interface IName2 { prop2: IName.prop.prop2 }
      `
    )
    const resultingRange = {
      start: {
        line: 1,
        character: 25,
      },
      end: {
        line: 1,
        character: 29,
      },
    }
    const def = doc.getToDefinitionAt(2, 42)?.[0]
    expect(def).toEqual(
      expect.objectContaining({
        targetUri: 'file-1.as',
        targetRange: resultingRange,
        targetSelectionRange: resultingRange,
      })
    )
  })

  it('should resolve annotation spec', () => {
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: {
        level1: {
          level2: new AnnotationSpec({}),
        },
      },
    })
    expect(doc.resolveAnnotation('level1.level2')).toBeDefined()
    expect(doc.resolveAnnotation('level1.level2.config')).toBeUndefined()
    expect(doc.resolveAnnotation('level1')).toBeUndefined()
  })

  it('should resolve annotation spec via $self', () => {
    const selfSpec = new AnnotationSpec({ description: 'self annotation' })
    const childSpec = new AnnotationSpec({ description: 'child annotation' })
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: {
        ns: {
          $self: selfSpec,
          child: childSpec,
        },
      },
    })
    // $self makes the namespace itself resolvable
    expect(doc.resolveAnnotation('ns')).toBe(selfSpec)
    // Children still resolve normally
    expect(doc.resolveAnnotation('ns.child')).toBe(childSpec)
    // Direct $self access via path is rejected
    expect(doc.resolveAnnotation('ns.$self')).toBeUndefined()
    // Non-existent children still undefined
    expect(doc.resolveAnnotation('ns.missing')).toBeUndefined()
    // Without $self, namespace is still unresolvable
    expect(doc.resolveAnnotation('other')).toBeUndefined()
  })

  it('should eval annotations for node', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`
    export interface Contact {
        label: string
        type: ContactType
        value: string
    }

    @label 'Contact Type'
    export type ContactType = 'email' | 'phone'
`)
    const node = doc.nodes[0].getDefinition() as SemanticInterfaceNode
    const typeProp = node.props.get('type')
    expect(typeProp).toBeDefined()
    const annotations = doc.evalAnnotationsForNode(typeProp!)
    expect(annotations).toHaveLength(1)
    expect(annotations![0].name).toBe('label')
    expect(annotations![0].args[0]!.text).toBe('Contact Type')
  })
  it('should eval annotations for node and overwrite it', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`
    export interface Contact {
        label: string
        @label 'New Contact Type'
        type: ContactType
        value: string
    }

    @label 'Contact Type'
    export type ContactType = 'email' | 'phone'
`)
    const node = doc.nodes[0].getDefinition() as SemanticInterfaceNode
    const typeProp = node.props.get('type')
    expect(typeProp).toBeDefined()
    const annotations = doc.evalAnnotationsForNode(typeProp!)
    expect(annotations).toHaveLength(1)
    expect(annotations![0].name).toBe('label')
    expect(annotations![0].args[0]!.text).toBe('New Contact Type')
  })
  it('should merge annotations from primitives', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`
    export interface Contact {
      @expect.maxLength 20
      str: string.email

      @expect.max 5
      num: number.int
    }
`)
    const node = doc.nodes[0].getDefinition() as SemanticInterfaceNode
    const typeProp = node.props.get('str')
    expect(typeProp).toBeDefined()
    const sAnnotations = doc.evalAnnotationsForNode(typeProp!)
    expect(sAnnotations).toHaveLength(2)
    expect(sAnnotations![0].name).toBe('expect.maxLength')
    expect(sAnnotations![0].args[0]!.text).toBe('20')
    expect(sAnnotations![1].name).toBe('expect.pattern')

    const numProp = node.props.get('num')
    expect(numProp).toBeDefined()
    const nAnnotations = doc.evalAnnotationsForNode(numProp!)
    expect(nAnnotations).toHaveLength(2)
    expect(nAnnotations![0].name).toBe('expect.max')
    expect(nAnnotations![0].args[0]!.text).toBe('5')
    expect(nAnnotations![1].name).toBe('expect.int')
  })

  it('should let explicit annotation override primitive annotation (replace strategy)', () => {
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { expect: expectAnnotations },
    })
    doc.update(`
    export interface Data {
      @expect.min 5
      n: number.positive
    }
`)
    const node = doc.nodes[0].getDefinition() as SemanticInterfaceNode
    const prop = node.props.get('n')
    expect(prop).toBeDefined()
    const annotations = doc.evalAnnotationsForNode(prop!)
    // expect.min 5 (explicit) should replace expect.min 0 (from number.positive)
    const minAnnotations = annotations!.filter(a => a.name === 'expect.min')
    expect(minAnnotations).toHaveLength(1)
    expect(minAnnotations[0].args[0]!.text).toBe('5')
  })

  it('should append primitive pattern when explicit pattern also present (append strategy)', () => {
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { expect: expectAnnotations },
    })
    doc.update(`
    export interface Data {
      @expect.pattern '[A-Z]+'
      email: string.email
    }
`)
    const node = doc.nodes[0].getDefinition() as SemanticInterfaceNode
    const prop = node.props.get('email')
    expect(prop).toBeDefined()
    const annotations = doc.evalAnnotationsForNode(prop!)
    // Both patterns should be present (append strategy)
    const patternAnnotations = annotations!.filter(a => a.name === 'expect.pattern')
    expect(patternAnnotations).toHaveLength(2)
  })

  it('should replace via mergeNodesAnnotations when annotations share a name (replace strategy)', () => {
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { expect: expectAnnotations },
    })
    doc.update('export type T = string') // just to initialize
    const mkAnnotation = (name: string, value: string): TAnnotationTokens => ({
      name,
      token: new Token({
        text: name,
        type: 'identifier',
        getRange: () => ({ start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }),
      }),
      args: [
        new Token({
          text: value,
          type: 'number',
          getRange: () => ({ start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }),
        }),
      ],
    })
    const left = [mkAnnotation('expect.min', '0')]
    const right = [mkAnnotation('expect.min', '5')]
    const merged = doc.mergeNodesAnnotations(left, right)
    expect(merged).toHaveLength(1)
    expect(merged[0].args[0]!.text).toBe('5')
  })

  it('should replace via mergeNodesAnnotations for multiple:true + replace strategy', () => {
    const mul = new AnnotationSpec({
      multiple: true,
      argument: { name: 'value', type: 'number' },
    })
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { mul },
    })
    doc.update('export type T = string')
    const mkAnnotation = (name: string, value: string): TAnnotationTokens => ({
      name,
      token: new Token({
        text: name,
        type: 'identifier',
        getRange: () => ({ start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }),
      }),
      args: [
        new Token({
          text: value,
          type: 'number',
          getRange: () => ({ start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }),
        }),
      ],
    })
    const left = [mkAnnotation('mul', '1'), mkAnnotation('mul', '2')]
    const right = [mkAnnotation('mul', '99')]
    const merged = doc.mergeNodesAnnotations(left, right)
    // Replace strategy: only right's value should survive, left's [1, 2] are dropped
    expect(merged).toHaveLength(1)
    expect(merged[0].args[0]!.text).toBe('99')
  })

  it('should append via mergeNodesAnnotations when strategy is append', () => {
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { expect: expectAnnotations },
    })
    doc.update('export type T = string') // just to initialize
    const mkAnnotation = (name: string, value: string): TAnnotationTokens => ({
      name,
      token: new Token({
        text: name,
        type: 'identifier',
        getRange: () => ({ start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }),
      }),
      args: [
        new Token({
          text: value,
          type: 'text',
          getRange: () => ({ start: { line: 0, character: 0 }, end: { line: 0, character: 0 } }),
        }),
      ],
    })
    const left = [mkAnnotation('expect.pattern', '[a-z]+')]
    const right = [mkAnnotation('expect.pattern', '[A-Z]+')]
    const merged = doc.mergeNodesAnnotations(left, right)
    // Both patterns should survive (append strategy)
    expect(merged).toHaveLength(2)
    expect(merged[0].args[0]!.text).toBe('[A-Z]+')
    expect(merged[1].args[0]!.text).toBe('[a-z]+')
  })

  it('keeps both the referenced type and the prop entries of an append annotation across a ref', () => {
    const mulAppend = new AnnotationSpec({
      multiple: true,
      mergeStrategy: 'append',
      argument: { name: 'value', type: 'string' },
    })
    const doc = new AtscriptDoc('file-1.as', { primitives, annotations: { mulAppend } })
    doc.update(`
    @mulAppend 'type-1'
    @mulAppend 'type-2'
    export type Shared = string

    export interface Holder {
      @mulAppend 'own-1'
      field: Shared
    }
`)
    const holder = doc.nodes.find(n => n.id === 'Holder')!.getDefinition() as SemanticInterfaceNode
    const merged = doc.evalAnnotationsForNode(holder.props.get('field')!)
    const values = merged!.filter(a => a.name === 'mulAppend').map(a => a.args[0]!.text)
    // Both sets survive; the order consumers see is pinned on the emitted metadata
    // (typescript plugin.spec.ts): the referenced type's entries first, then the prop's own.
    expect([...values].sort()).toEqual(['own-1', 'type-1', 'type-2'])
  })

  it('should respect append strategy when merging mutating annotate annotations', () => {
    const mulAppend = new AnnotationSpec({
      multiple: true,
      mergeStrategy: 'append',
      argument: { name: 'value', type: 'string' },
    })
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { mulAppend },
    })
    doc.update(`
    export interface User {
      @mulAppend 'abc'
      name: string
    }

    annotate User {
      @mulAppend 'abc2'
      name
    }
`)
    const iface = doc.nodes[0].getDefinition() as SemanticInterfaceNode
    const prop = iface.props.get('name')!
    const originalAnnotations = doc.evalAnnotationsForNode(prop)

    // Get mutating annotate entry annotations
    const annotateNodes = blocksOf(doc, 'User').filter(n => n.isMutating)
    expect(annotateNodes).toHaveLength(1)
    const entry = annotateNodes[0].entries.find(e => e.id === 'name')!
    const adHocAnnotations = entry.annotations!

    // Merge: original is left (lower priority), ad-hoc is right (higher priority)
    const merged = doc.mergeNodesAnnotations(originalAnnotations, adHocAnnotations)

    // With append strategy, both values should survive
    const mulAnnotations = merged.filter(a => a.name === 'mulAppend')
    expect(mulAnnotations).toHaveLength(2)
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('abc')
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('abc2')
  })

  it('should respect append strategy when merging non-mutating annotate annotations', () => {
    const mulAppend = new AnnotationSpec({
      multiple: true,
      mergeStrategy: 'append',
      argument: { name: 'value', type: 'string' },
    })
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { mulAppend },
    })
    doc.update(`
    export interface User {
      @mulAppend 'abc'
      name: string
    }

    annotate User {
      @mulAppend 'abc2'
      name
    }

    export annotate User as User2 {
      @mulAppend 'abc3'
      name
    }
`)
    const iface = doc.nodes[0].getDefinition() as SemanticInterfaceNode
    const prop = iface.props.get('name')!
    const originalAnnotations = doc.evalAnnotationsForNode(prop)

    // First: merge mutating annotate (abc2) with original (abc)
    const mutatingNodes = blocksOf(doc, 'User').filter(n => n.isMutating)
    const mutatingEntry = mutatingNodes[0].entries.find(e => e.id === 'name')!
    const afterMutating = doc.mergeNodesAnnotations(originalAnnotations, mutatingEntry.annotations!)

    // Then: merge non-mutating annotate (abc3) on top
    const nonMutatingNodes = blocksOf(doc, 'User').filter(n => !n.isMutating)
    expect(nonMutatingNodes).toHaveLength(1)
    const nonMutatingEntry = nonMutatingNodes[0].entries.find(e => e.id === 'name')!
    const afterAll = doc.mergeNodesAnnotations(afterMutating, nonMutatingEntry.annotations!)

    // With append strategy, all three values should survive
    const mulAnnotations = afterAll.filter(a => a.name === 'mulAppend')
    expect(mulAnnotations).toHaveLength(3)
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('abc')
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('abc2')
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('abc3')
  })

  it('should respect append strategy when merging top-level annotate annotations', () => {
    const mulAppend = new AnnotationSpec({
      multiple: true,
      mergeStrategy: 'append',
      argument: { name: 'value', type: 'string' },
    })
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { mulAppend },
    })
    doc.update(`
    @mulAppend 'original'
    export interface User {
      name: string
    }

    @mulAppend 'mutated'
    annotate User {
    }
`)
    const iface = doc.nodes[0]
    const originalAnnotations = doc.evalAnnotationsForNode(iface)

    const annotateNodes = blocksOf(doc, 'User').filter(n => n.isMutating)
    expect(annotateNodes).toHaveLength(1)
    const adHocAnnotations = annotateNodes[0].annotations!

    const merged = doc.mergeNodesAnnotations(originalAnnotations, adHocAnnotations)

    // With append strategy, both top-level values should survive
    const mulAnnotations = merged.filter(a => a.name === 'mulAppend')
    expect(mulAnnotations).toHaveLength(2)
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('original')
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('mutated')
  })

  it('should replace when merging top-level annotate annotations with replace strategy', () => {
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: {
        label: new AnnotationSpec({
          argument: { name: 'value', type: 'string' },
        }),
      },
    })
    doc.update(`
    @label 'original'
    export interface User {
      name: string
    }

    @label 'mutated'
    annotate User {
    }
`)
    const iface = doc.nodes[0]
    const originalAnnotations = doc.evalAnnotationsForNode(iface)

    const annotateNodes = blocksOf(doc, 'User').filter(n => n.isMutating)
    const adHocAnnotations = annotateNodes[0].annotations!

    const merged = doc.mergeNodesAnnotations(originalAnnotations, adHocAnnotations)

    // Replace strategy: only the mutated value should survive
    const labelAnnotations = merged.filter(a => a.name === 'label')
    expect(labelAnnotations).toHaveLength(1)
    expect(labelAnnotations[0].args[0]!.text).toBe('mutated')
  })

  it('should respect append strategy when merging top-level non-mutating annotate annotations', () => {
    const mulAppend = new AnnotationSpec({
      multiple: true,
      mergeStrategy: 'append',
      argument: { name: 'value', type: 'string' },
    })
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: { mulAppend },
    })
    doc.update(`
    @mulAppend 'original'
    export interface User {
      name: string
    }

    @mulAppend 'aliased'
    export annotate User as User2 {
    }
`)
    const iface = doc.nodes[0]
    const originalAnnotations = doc.evalAnnotationsForNode(iface)

    const nonMutatingNodes = blocksOf(doc, 'User').filter(n => !n.isMutating)
    expect(nonMutatingNodes).toHaveLength(1)
    const annotateAnnotations = nonMutatingNodes[0].annotations!

    const merged = doc.mergeNodesAnnotations(originalAnnotations, annotateAnnotations)

    // With append strategy, both top-level values should survive
    const mulAnnotations = merged.filter(a => a.name === 'mulAppend')
    expect(mulAnnotations).toHaveLength(2)
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('original')
    expect(mulAnnotations.map(a => a.args[0]!.text)).toContain('aliased')
  })

  it('should replace when merging annotate annotations with replace strategy', () => {
    const doc = new AtscriptDoc('file-1.as', {
      primitives,
      annotations: {
        label: new AnnotationSpec({
          argument: { name: 'value', type: 'string' },
        }),
      },
    })
    doc.update(`
    export interface User {
      @label 'original'
      name: string
    }

    annotate User {
      @label 'mutated'
      name
    }
`)
    const iface = doc.nodes[0].getDefinition() as SemanticInterfaceNode
    const prop = iface.props.get('name')!
    const originalAnnotations = doc.evalAnnotationsForNode(prop)

    const annotateNodes = blocksOf(doc, 'User').filter(n => n.isMutating)
    const entry = annotateNodes[0].entries.find(e => e.id === 'name')!
    const merged = doc.mergeNodesAnnotations(originalAnnotations, entry.annotations!)

    // Replace strategy: only the ad-hoc value should survive
    const labelAnnotations = merged.filter(a => a.name === 'label')
    expect(labelAnnotations).toHaveLength(1)
    expect(labelAnnotations[0].args[0]!.text).toBe('mutated')
  })

  it('a NESTED-field mutating annotate is a layer of the base, which an extends child references', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`
    export interface Base {
      username: string
      account: {
        active: boolean
        other: string
      }
    }

    export interface Child extends Base {
      extra: string
    }

    annotate Base {
      @label 'Top'
      username

      @label 'Nested'
      account.active
    }
`)
    const childNode = doc.nodes[1] as SemanticInterfaceNode
    const resolved = doc.resolveInterfaceExtends(childNode) as SemanticStructureNode
    expect(resolved).toBeDefined()
    // (MODEL §3: blocks are metadata — the child's inherited props are the base's nodes, and the
    // blocks' entries are layers of the base at their paths)
    const baseNode = doc.nodes[0].getDefinition() as SemanticStructureNode
    expect(resolved.props.get('username')).toBe(baseNode.props.get('username'))
    expect(resolved.props.get('account')).toBe(baseNode.props.get('account'))
    const m = doc.structure()
    const base = m.declOf(doc, 'Base')!
    const label = (path: string[]) =>
      m.layersAt(base, path).flatMap(l => l.entry.ref.annotations ?? [])[0]?.args[0]?.text
    expect(label(['username'])).toBe('Top')
    expect(label(['account', 'active'])).toBe('Nested')
    expect(m.layersAt(m.declOf(doc, 'Child')!, ['account', 'active'])).toEqual([])
  })

  it('a prop keeps the structure that declares it as its owner when a merge carries it', () => {
    // (plugins walk prop → structure → interface to find the interface a field is written in:
    // a merged structure carries the nodes of the props only one side has, and is not their owner)
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`
    export interface Base {
      id: string
    }

    export interface Child extends Base {
      extra: string
    }

    export interface Grandchild extends Child {
      more: string
    }

    type Both = Child & { other: string }
`)
    const [base, child, grandchild] = doc.nodes as SemanticInterfaceNode[]
    const owned = [base, child, grandchild].map(
      node => [node, [...(node.getDefinition() as SemanticStructureNode).props.values()]] as const
    )
    const resolved = doc.resolveInterfaceExtends(grandchild) as SemanticStructureNode
    expect([...resolved.props.keys()]).toEqual(['id', 'extra', 'more'])
    doc.mergeIntersection(doc.nodes[3].getDefinition() as SemanticGroup)
    for (const [node, props] of owned) {
      for (const prop of props) {
        expect(prop.ownerNode).toBe(node.getDefinition())
        expect(prop.ownerNode!.ownerNode).toBe(node)
      }
    }
  })

  it('an annotate alias copy and a merge with it leave the source as it was written', () => {
    // (a copy carries the props it does not touch, and the tokens and definitions of those it
    // does: they stay the source's — its fields are found from their tokens and their nested
    // fields reach the interface)
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`
    export interface Source {
      username: string
      email?: string
      address: {
        city: string
        zip: string
      }
      contact: {
        phone: string
      }
    }

    export annotate Source as Copy {
      @label 'Name'
      username

      @label 'Mail'
      email

      @label 'Home'
      address

      @label 'Phone'
      contact.phone
    }

    type Both = Source & Copy
`)
    const source = doc.nodes[0] as SemanticInterfaceNode
    const struct = source.getDefinition() as SemanticStructureNode
    const written = (s: SemanticStructureNode): Array<() => void> =>
      [...s.props.values()].flatMap(prop => {
        const def = prop.getDefinition()!
        const tokens = (['identifier', 'optional'] as const).flatMap(t => prop.token(t) ?? [])
        return [
          () => expect(prop.ownerNode).toBe(s),
          () => expect(def.ownerNode).toBe(prop),
          ...tokens.map(token => () => expect(token.parentNode).toBe(prop)),
          ...(isStructure(def) ? written(def) : []),
        ]
      })
    const checks = written(struct)
    expect(checks.length).toBeGreaterThan(20)
    expect(doc.unwindType('Copy')?.def).toBeDefined()
    doc.mergeIntersection(doc.nodes[2].getDefinition() as SemanticGroup)
    expect(struct.ownerNode).toBe(source)
    for (const check of checks) {
      check()
    }
    // (find-usages of a field starts from its token's prop)
    const username = struct.props.get('username')!.token('identifier')!
    expect(doc.usageListFor(username)).toBeDefined()
  })
})

describe('document/merging intersections', () => {
  it('must merge two structures', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`type MyType = {a: string} & {b: number}`)
    const def = doc.nodes[0].getDefinition()
    expect(isGroup(def)).toBeTruthy()
    expect(doc.mergeIntersection(def as SemanticGroup).toString()).toMatchInlineSnapshot(`
      "
      ● [structure] ""  (
          ● [prop] "a": [ref] "string" <>
          ● [prop] "b": [ref] "number"
        )"
    `)
  })
  it('must merge two intersected structures', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`type MyType = {a: string; c: string} & {b: number, c: string}`)
    const def = doc.nodes[0].getDefinition()
    expect(isGroup(def)).toBeTruthy()
    expect(doc.mergeIntersection(def as SemanticGroup).toString()).toMatchInlineSnapshot(`
      "
      ● [structure] ""  (
          ● [prop] "a": [ref] "string" <>
          
          ● [prop] "c": [ref] "string" <>
          ● [prop] "b": [ref] "number"
        )"
    `)
  })
  it('must merge two intersected structures with conflicting prop type', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`type MyType = {a: string; c: string} & {b: number, c: number}`)
    const def = doc.nodes[0].getDefinition()
    expect(isGroup(def)).toBeTruthy()
    expect(doc.mergeIntersection(def as SemanticGroup).toString()).toMatchInlineSnapshot(`
      "
      ● [structure] ""  (
          ● [prop] "a": [ref] "string" <>
          
          ● [prop] "c": [ref] "never" <>
          ● [prop] "b": [ref] "number"
        )"
    `)
  })
  it('must merge two deep objects', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`type MyType = {a: string; b: { c: number }} & {b: { c: number, d: string }}`)
    const def = doc.nodes[0].getDefinition()
    expect(isGroup(def)).toBeTruthy()
    expect(doc.mergeIntersection(def as SemanticGroup).toString()).toMatchInlineSnapshot(`
      "
      ● [structure] ""  (
          ● [prop] "a": [ref] "string" <>
          
          ● [prop] "b"
            = [group] ""  (
                ● [structure] "{"  (
                    ● [prop] "c": [ref] "number"
                  ) <&>
                ● [structure] "{"  (
                    ● [prop] "c": [ref] "number" <>
                    ● [prop] "d": [ref] "string"
                  )
              )
          
        )"
    `)
  })
  it('must merge object and non-object', () => {
    const doc = new AtscriptDoc('file-1.as', { primitives })
    doc.update(`type MyType = {a: string } & number`)
    const def = doc.nodes[0].getDefinition()
    expect(isGroup(def)).toBeTruthy()
    expect(doc.mergeIntersection(def as SemanticGroup).toString()).toMatchInlineSnapshot(
      `"● [ref] "never""`
    )
  })
  it('should error when container primitive is used without extension', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace { prop: ui }`)
    const messages = doc.getDiagMessages()
    expect(messages).toContainEqual(
      expect.objectContaining({
        severity: 1,
        message: expect.stringContaining('container type'),
      })
    )
  })
  it('should allow container primitive with extension', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace { prop: ui.action }`)
    const messages = doc.getDiagMessages()
    expect(messages).not.toContainEqual(
      expect.objectContaining({
        message: expect.stringContaining('container type'),
      })
    )
  })
  it('should allow non-container primitive without extension', () => {
    const doc = new AtscriptDoc('file:///home/test.as', { primitives })
    doc.update(`interface IFace { prop: phantom }`)
    const messages = doc.getDiagMessages()
    expect(messages).not.toContainEqual(
      expect.objectContaining({
        message: expect.stringContaining('container type'),
      })
    )
  })
})

describe('document/go-to-definition through a merge (GD-MERGE)', () => {
  it('a merged field lands in the document of the node it is', () => {
    const a = new AtscriptDoc('file:///p/a.as', { primitives })
    a.update(`export interface A {\n  x?: string | number\n  y?: string\n}`)
    const b = new AtscriptDoc('file:///p/b.as', { primitives })
    b.update(`export interface B {\n  x?: 'a' | 'b'\n}`)
    const h = new AtscriptDoc('file:///p/h.as', { primitives })
    h.update(
      `import { A } from './a'\nimport { B } from './b'\nexport type M = A & B\nexport interface H {\n  v?: M.x\n  w?: M.y\n}`
    )
    h.updateDependencies([a, b])
    // (\`M.x\`: both members have it — the merged field's first contributor; \`M.y\`: A's own node)
    expect(h.getToDefinitionAt(4, 8)?.[0]).toMatchObject({
      targetUri: 'file:///p/a.as',
      targetRange: { start: { line: 1, character: 2 } },
    })
    expect(h.getToDefinitionAt(5, 8)?.[0]).toMatchObject({
      targetUri: 'file:///p/a.as',
      targetRange: { start: { line: 2, character: 2 } },
    })
  })
})

describe('document/annotate blocks with query args and leaf unions', () => {
  const queryAnn = new AnnotationSpec({
    argument: [
      { name: 'target', type: 'ref' },
      {
        name: 'filter',
        type: 'query',
        optional: true,
        fieldScope: () => ({ allowedTypes: ['Dict'], unqualifiedTarget: 'Dict' }),
      },
    ],
  })
  const cfg = { primitives, annotations: { some: { q: queryAnn } } } as never
  const DICT = 'export interface Dict {\n  code: string\n  active: string\n}\n'

  it('does not validate a qualified query field ref as an annotate entry', () => {
    const doc = new AtscriptDoc('file:///p/q.as', cfg)
    doc.update(
      `${DICT}interface Host {\n  name: string\n}\nannotate Host {\n  @some.q Dict, \`Dict.active = 'x'\`\n  name\n}`
    )
    expect(doc.getDiagMessages().map(m => m.message)).toEqual([])
  })

  it('still reports an unknown qualifier type in a query inside an annotate block', () => {
    const doc = new AtscriptDoc('file:///p/q2.as', cfg)
    doc.update(
      `${DICT}interface Host {\n  name: string\n}\nannotate Host {\n  @some.q Dict, \`Nope.active = 'x'\`\n  name\n}`
    )
    expect(doc.getDiagMessages().some(m => m.message.includes('Nope'))).toBe(true)
    expect(doc.getDiagMessages().some(m => m.message.includes('Unknown property "Nope"'))).toBe(
      false
    )
  })

  it('refuses a primitive as a `ref` argument or as the type of a query field', () => {
    const doc = new AtscriptDoc('file:///p/q3.as', cfg)
    doc.update(
      `${DICT}interface Host {\n  @some.q string.email\n  a: string\n  @some.q number\n  b: string\n  @some.q Dict.code, \`string.active = 'x'\`\n  c: string\n}`
    )
    const message = (name: string) => `"${name}" is a primitive: a declared type is expected here`
    const messages = doc.getDiagMessages().map(m => m.message)
    expect(messages.filter(m => m.includes('is a primitive'))).toEqual([
      message('string'),
      message('number'),
      message('string'),
    ])
  })

  it('annotatedDefinition keeps the declaring doc of a leaf union across files', () => {
    const model = new AtscriptDoc('file:///p/model.as', cfg)
    model.update(`export interface Host {\n  name: string\n  st: 'aa' | 'bb'\n}`)
    const main = new AtscriptDoc('file:///p/main.as', cfg)
    main.update(`import { Host } from './model'\nannotate Host {\n  @some.q Host\n  st\n}`)
    main.updateDependencies([model])
    const host = main.annotatedDefinition(main.annotations[0].token.parentNode)
    expect(host?.doc.id).toBe('file:///p/model.as')
    expect(isGroup(host!.def)).toBe(true)
  })

  const NESTED = `type Status = 'open' | 'closed'
interface Addr {
  status: Status
  city: string
}
interface Host {
  addr: Addr
  inline: { st: Status }
}
`

  it('resolves an annotate entry on a nested union leaf', () => {
    const doc = new AtscriptDoc('file:///p/n1.as', cfg)
    doc.update(
      `${NESTED}annotate Host {\n  @some.q Host\n  addr.status\n  @some.q Host\n  inline.st\n}`
    )
    expect(doc.getDiagMessages().map(m => m.message)).toEqual([])
  })

  it('still reports an unknown nested property behind a ref', () => {
    const doc = new AtscriptDoc('file:///p/n2.as', cfg)
    doc.update(`${NESTED}annotate Host {\n  addr.nope\n}`)
    expect(
      doc.getDiagMessages().some(m => m.message.includes('Unknown property "addr.nope"'))
    ).toBe(true)
  })

  it('annotatedDefinition resolves a nested union leaf entry', () => {
    const doc = new AtscriptDoc('file:///p/n3.as', cfg)
    doc.update(`${NESTED}annotate Host {\n  @some.q Host\n  addr.status\n}`)
    const host = doc.annotatedDefinition(doc.annotations[0].token.parentNode)
    expect(isGroup(host!.def)).toBe(true)
  })
})
