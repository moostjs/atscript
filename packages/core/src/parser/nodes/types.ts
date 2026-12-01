import type { Token } from '../token'

export type TSemanticToken =
  | 'type'
  | 'identifier'
  | 'array'
  | 'export'
  | 'optional'
  | 'inner'
  | 'path'
  | 'from'
  | 'target'

export type TNodeEntity =
  | 'interface' //
  | 'type' //
  | 'ref' //
  | 'const' //
  | 'prop' //
  | 'structure' //
  | 'tuple' //
  | 'group' //
  | 'array' //
  | 'import'
  | 'primitive'
  | 'annotate'
  | 'query'

export interface TAnnotationTokens {
  name: string
  token: Token
  args: Token[]
  /**
   * Built into a primitive extension (`number.timestamp.created` → `@db.default.now`,
   * `string.required` → `@meta.required`). Part of the type itself, so it follows
   * type references and aliases even when its spec sets `passedWhenReferred: false`;
   * only a reference to a prop (`User.createdAt`) drops such an annotation.
   */
  intrinsic?: true
}

export type TPrimitiveAnnotationArg = string | number | boolean
export type TPrimitiveAnnotationArgs = Record<string, TPrimitiveAnnotationArg>
export type TPrimitiveAnnotationValue =
  | boolean // no-arg annotation (e.g., 'expect.int': true)
  | string // single string arg (e.g., 'db.column.collate': 'nocase')
  | number // single number arg (e.g., 'expect.min': 0)
  | TPrimitiveAnnotationArgs // multi named args (e.g., { pattern: '...', flags: 'i', message: '...' })
  | Array<TPrimitiveAnnotationArg | TPrimitiveAnnotationArgs> // multiple instances

export interface TPrimitiveBaseConfig {
  type?: TPrimitiveTypeDef
  documentation?: string
  tags?: string[]
  isContainer?: boolean
  annotations?: Record<string, TPrimitiveAnnotationValue>
}

export interface TPrimitiveConfig extends TPrimitiveBaseConfig {
  extensions?: Record<string, Partial<TPrimitiveConfig>>
}

export interface TPrimitiveTypeComplex {
  kind: 'union' | 'intersection' | 'tuple'
  items: TPrimitiveTypeDef[]
  optional?: boolean
}

export interface TPrimitiveTypeArray {
  kind: 'array'
  of: TPrimitiveTypeDef
  optional?: boolean
}

export interface TPrimitiveTypeObject {
  kind: 'object'
  props: Record<string, TPrimitiveTypeDef>
  propsPatterns: Record<string, TPrimitiveTypeDef>
  optional?: boolean
}

/**
 * A final (scalar) primitive type. `'any'`: any value, not checked (the `unknown` primitive —
 * TypeScript `unknown`, JSON Schema `{}`); `'phantom'`: no value at all (not in the data type,
 * validation or schema).
 */
export type TPrimitiveTypeFinal =
  | 'string'
  | 'number'
  | 'boolean'
  | 'void'
  | 'null'
  | 'phantom'
  | 'decimal'
  | 'long'
  | 'any'
export interface TPrimitiveTypeFinalOptional {
  kind: 'final'
  value: TPrimitiveTypeFinal
  optional: true
}

export type TPrimitiveTypeDef =
  | TPrimitiveTypeComplex
  | TPrimitiveTypeArray
  | TPrimitiveTypeObject
  | TPrimitiveTypeFinal
  | TPrimitiveTypeFinalOptional
