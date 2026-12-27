/* eslint-disable complexity */
/* eslint-disable sonarjs/cognitive-complexity */
import type { TAnnotationsTree } from '../config'
import type { AtscriptDoc } from '../document'
import {
  isConst,
  isGroup,
  isInterface,
  isPrimitive,
  isRef,
  isStructure,
  type SemanticGroup,
  type SemanticNode,
  type SemanticPrimitiveNode,
  type TNodeEntity,
} from '../parser/nodes'
import type { SemanticAnnotateNode } from '../parser/nodes/annotate-node'
import type { Token } from '../parser/token'
import type { TMessages } from '../parser/types'
import type { TLexicalToken } from '../tokenizer/types'

/**
 * Field scope of an annotation argument (returned by the `fieldScope` hook): which types
 * its field refs may name (`Type.field`) and which type an unqualified field belongs to.
 */
export interface TQueryScope {
  /** Type names a qualified field ref (`Type.field`) may use. Not used by `string` arguments. */
  allowedTypes: string[]
  /**
   * Type an unqualified field ref resolves against — for a `string` argument, the type
   * whose (dotted) field path the string names. `null` when unqualified refs are not allowed.
   */
  unqualifiedTarget: string | null
}

/**
 * The built-in annotation of `annotate` blocks that removes another annotation from the node
 * (`@annotate.reset 'expect.pattern'`): a directive, never written as metadata.
 */
export const ANNOTATE_RESET = 'annotate.reset'

/** Annotation argument types written in backticks, each parsed by its own grammar. */
export type TBacktickArgKind = 'query' | 'expr' | 'order'

/** Whether an annotation argument type is written in backticks (`query`, `expr`, `order`). */
export function isBacktickArgType(type: string | undefined): type is TBacktickArgKind {
  return type === 'query' || type === 'expr' || type === 'order'
}

const BACKTICK_TYPE_MESSAGES: Record<TBacktickArgKind, string> = {
  query: 'query expression expected (use backticks).',
  expr: 'expression expected (use backticks).',
  order: 'order list expected (use backticks).',
}

/** The kind of literal a `value` argument's token is. */
const VALUE_LITERAL_KINDS: Partial<Record<TLexicalToken['type'], string>> = {
  text: 'string',
  number: 'number',
  identifier: 'boolean',
}

/**
 * The text of a `decimal` (`DECIMAL_RE`) and of a `long` (`isLongText`, with its `LONG_FORMAT`
 * message's rule): the validator's formats, copied from `@atscript/typescript`, whose runtime
 * does not depend on core.
 */
const DECIMAL_TEXT_RE = /^[+-]?\d+(\.\d+)?$/
const LONG_TEXT_RE = /^(?:0|-?[1-9]\d{0,18})$/
const LONG_RULE =
  'an integer from -9223372036854775808 to 9223372036854775807, no "+" or leading zeros'

/**
 * One value a `string` / `number` annotation argument may take (returned by the `valueScope`
 * hook), for editor completion and go-to-definition.
 */
export interface TValueCandidate {
  /** The argument value as written without quotes (`open` for `'open'`). */
  value: string
  /** Where the value is declared; go-to-definition on the argument jumps there. */
  definition?: { doc: AtscriptDoc; token: Token }
  /** Shown beside the value in the completion list. */
  documentation?: string
}

export interface TAnnotationArgument {
  optional?: boolean
  name: string
  /**
   * - `query`: backtick predicate (`status = 'open' and Issue.overdue = true`)
   * - `expr`: backtick arithmetic over field refs (`openCount * 10 + coalesce(overdue, 0)`):
   *   `+ - * /`, unary `-`, parentheses, numeric literals, `coalesce(a, b, …)`
   * - `order`: backtick ordering (`raisedAt desc, id`): field refs with optional `asc` / `desc`
   * - `value`: a scalar literal — a string (`'active'`), a number (`0`, `-1.5`) or a boolean
   *   (`true`). A number or boolean must fit the annotated field's type (a number for a number
   *   field, …); a string is accepted for any field (read as text for a string field, else as
   *   JSON by convention). The value is stored as written: a string, a number or a boolean.
   */
  type: 'string' | 'number' | 'boolean' | 'ref' | 'value' | TBacktickArgKind
  description?: string
  values?: string[]
  /**
   * Editor field scope of a `query`, `expr`, `order` or `string` argument. Called with the
   * argument token and the document that holds it; return `undefined` when the scope cannot
   * be determined.
   * - `query` / `expr` / `order`: the types the backtick expression may reference (drives
   *   completion, hover, go-to-definition, find-references and rename of its field refs).
   * - `string`: the argument is a (dotted) field path of `unqualifiedTarget` (`'amount'`,
   *   `'address.city'`) — same editor features on the string; `allowedTypes` is unused.
   */
  fieldScope?: (argToken: Token, doc: AtscriptDoc) => TQueryScope | undefined
  /**
   * Editor value scope of a `string` or `number` argument that names one of a closed set of
   * values declared elsewhere in the document (the literals of the annotated field's union,
   * say). Called with the annotation's main token (its `parentNode` is the annotated node)
   * and the document that holds it; return `undefined` when the set cannot be determined.
   * Completion offers the candidates, go-to-definition on the argument follows
   * `TValueCandidate.definition`. Candidates are advisory — it does not validate.
   */
  valueScope?: (annotationToken: Token, doc: AtscriptDoc) => TValueCandidate[] | undefined
  /**
   * For a `ref` argument: filters the type names offered by completion.
   * Called with each candidate declaration and the document that declares it;
   * return `false` to hide the candidate. All declarations are offered when absent.
   */
  refFilter?: (decl: SemanticNode, doc: AtscriptDoc) => boolean
  /**
   * The argument is user-facing text (a label, a description, an error message): i18n tooling
   * and translators read the annotations holding such text through {@link userTextAnnotations}
   * (build time) and `userTextOf` / `userTextKeys` of `@atscript/typescript/utils` (runtime).
   * `'expression'`: the argument is the source of a function the client evaluates (a computed
   * label, a custom validator returning its message); the texts it writes are the string literals
   * in that source, which a translator extracts and serves next to it. A `string` argument only.
   */
  userText?: boolean | 'expression'
}

/* eslint-disable @typescript-eslint/strict-boolean-expressions */
export interface TAnnotationSpecConfig {
  multiple?: boolean
  mergeStrategy?: 'append' | 'replace' // default 'replace'
  /**
   * Whether this annotation is inherited by a field that references the annotated
   * node via a chain-ref (e.g. `ownerId: User.id`). Defaults to `true`
   * (value/presentation annotations describe the value and travel with it).
   * Set to `false` for annotations that describe the declaring scope itself
   * (indexes, storage options, primary keys) — those must not leak into
   * referring fields. Only affects ref boundaries; `extends`/intersection
   * merging always inherits.
   */
  passedWhenReferred?: boolean
  description?: string
  nodeType?: TNodeEntity[]
  defType?: Array<SemanticPrimitiveNode['type']>
  /**
   * With `defType`: a literal of an accepted type matches too (`'a'` for `string`, `1` for
   * `number`), alone or as a union member (`'a' | 'b' | null`).
   */
  defTypeLiterals?: boolean
  /**
   * With `defType`: `false` refuses a union, also `T | null` with an accepted `T` (default: a
   * union matches when every member other than `null` / `undefined` does).
   */
  defTypeNullable?: boolean
  argument?: TAnnotationArgument[] | TAnnotationArgument
  validate?: (mainToken: Token, args: Token[], doc: AtscriptDoc) => TMessages | undefined
  modify?: (mainToken: Token, args: Token[], doc: AtscriptDoc) => void
}

export class AnnotationSpec {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  public readonly __is_annotation_spec = true

  constructor(public readonly config: TAnnotationSpecConfig) {}

  get arguments(): TAnnotationArgument[] {
    if (!this.config.argument) {
      return []
    }
    return Array.isArray(this.config.argument) ? this.config.argument : [this.config.argument]
  }

  get argumentsSnippet(): string {
    if (this.arguments.length === 0) {
      return ''
    }
    return this.arguments
      .map((arg, index) => {
        const placeholderIndex = index + 1 // Snippet placeholders are 1-based
        const defaultValue = this.getDefaultValueForType(arg.name, arg.type)
        const quote =
          arg.type === 'string' || arg.type === 'value'
            ? `'`
            : isBacktickArgType(arg.type)
              ? '`'
              : ''
        return `${quote}\${${placeholderIndex}:${defaultValue}}${quote}`
      })
      .join(', ')
  }

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  private validateType(
    tokenType: TLexicalToken['type'],
    type: TAnnotationArgument['type']
  ): string | undefined {
    // tokenType:
    //   identifier
    //   text
    //   number
    switch (type) {
      case 'string': {
        return tokenType === 'text' ? undefined : 'string expected.'
      }
      case 'number': {
        return tokenType === 'number' ? undefined : 'number expected.'
      }
      case 'boolean': {
        return tokenType === 'identifier' ? undefined : 'boolean expected.'
      }
      case 'ref': {
        return tokenType === 'identifier' ? undefined : 'type reference expected.'
      }
      case 'value': {
        return tokenType === 'text' || tokenType === 'number' || tokenType === 'identifier'
          ? undefined
          : 'string, number or boolean expected.'
      }
      case 'query':
      case 'expr':
      case 'order': {
        return tokenType === 'query' ? undefined : BACKTICK_TYPE_MESSAGES[type]
      }
      default: {
        // eslint-disable-next-line @typescript-eslint/restrict-template-expressions
        return `unknown type "${type}".`
      }
    }
  }

  modify(mainToken: Token, args: Token[], doc: AtscriptDoc): void {
    if (this.config.modify) {
      this.config.modify(mainToken, args, doc)
    }
  }

  validate(mainToken: Token, args: Token[], doc: AtscriptDoc): TMessages | undefined {
    const messages: TMessages = []
    const specArgs = this.arguments

    if (!mainToken.parentNode) {
      return
    }

    // 0. Check multiple
    if (
      mainToken.parentNode.countAnnotations(mainToken.text.slice(1)) > 1 &&
      !this.config.multiple
    ) {
      messages.push({
        severity: 1,
        message: `Multiple "${mainToken.text}" annotations are not allowed.`,
        range: mainToken.range,
      })
    }

    // 1. Check node type
    // Annotate block entries are ref nodes that reference props,
    // so treat 'ref' as equivalent to 'prop' for nodeType checking. A top-level annotation of an
    // `annotate` block applies to its target: checked against the target's node type once it
    // resolves (see `validateDeferred`), unless the spec lists 'annotate' itself.
    const effectiveEntity =
      mainToken.parentNode.entity === 'ref' && this.config.nodeType?.includes('prop')
        ? 'prop'
        : mainToken.parentNode.entity
    if (
      this.config.nodeType &&
      this.config.nodeType.length > 0 &&
      !this.config.nodeType.includes(effectiveEntity) &&
      effectiveEntity !== 'annotate'
    ) {
      messages.push({
        severity: 1,
        message: `${mainToken.text} applies only to ${this.config.nodeType.join(', ')} nodes.`,
        range: mainToken.range,
      })
    }

    // 2. Check for correct number of arguments
    const requiredCount = specArgs.filter(a => !a.optional).length

    if (args.length < requiredCount) {
      messages.push({
        severity: 1,
        message: `${mainToken.text} requires at least ${requiredCount} arguments, but got ${args.length}.`,
        range: mainToken.range,
      })
    }

    if (args.length > specArgs.length) {
      // Highlight extra arguments
      const i = specArgs.length
      messages.push({
        severity: 1,
        message: `${mainToken.text} got ${args.length} arguments, expected ${specArgs.length}.`,
        range: {
          start: args[i].range.start,
          end: args[args.length - 1].range.end,
        },
      })
    }

    // 3. Validate each argument by index
    // eslint-disable-next-line unicorn/no-for-loop
    for (let i = 0; i < args.length; i++) {
      const token = args[i]
      // If no corresponding spec, it's already an error above
      if (i >= specArgs.length) {
        break
      }

      const argSpec = specArgs[i]
      const tokenType = token.type
      const valueText = token.text

      // 3a. Check type
      const typeMessage = this.validateType(tokenType, argSpec.type)
      if (typeMessage) {
        messages.push({
          severity: 1,
          message: `${mainToken.text} at argument #${i + 1}: ${typeMessage}`,
          range: token.range,
        })
        continue
      }

      // 3b. If the spec has an allowed values list, verify membership
      const values =
        argSpec.type === 'boolean' || (argSpec.type === 'value' && tokenType === 'identifier')
          ? ['true', 'false']
          : argSpec.values
      if (values && !values.includes(valueText)) {
        messages.push({
          severity: 1,
          message: `${mainToken.text} at argument #${i + 1} ("${
            argSpec.name
          }") must be one of [${values.join(', ')}]`,
          range: token.range,
        })
      }
    }

    // Type-introspecting checks (the `defType` target-type guard and the plugin
    // `validate` hook) are deferred to diagnostic time — see `validateDeferred`.

    return messages.length > 0 ? messages : undefined
  }

  /**
   * Cross-file-dependent validation, deferred to diagnostic time
   * (`AtscriptDoc.getDiagMessages`) where imported target types finally resolve.
   *
   * Runs the `defType` target-type guard for inline props and the
   * plugin-provided `validate` hook. Both introspect the field's resolved type
   * via `doc.unwindType`, so running them at parse time — before cross-file
   * dependencies are wired — yielded unresolved imports and spurious
   * diagnostics. Annotate-block entries' `defType` guard is handled separately
   * by `getDiagMessages` (the `referred` loop) and is skipped here.
   */
  validateDeferred(mainToken: Token, args: Token[], doc: AtscriptDoc): TMessages | undefined {
    if (!mainToken.parentNode) {
      return undefined
    }
    const messages: TMessages = []

    const nodeType = this.config.nodeType
    if (
      nodeType &&
      nodeType.length > 0 &&
      mainToken.parentNode.entity === 'annotate' &&
      !nodeType.includes('annotate')
    ) {
      const entity = annotateTargetEntity(mainToken.parentNode as SemanticAnnotateNode, doc)
      if (entity && !nodeType.includes(entity as TNodeEntity)) {
        messages.push({
          severity: 1,
          message: `${mainToken.text} applies only to ${nodeType.join(', ')} nodes.`,
          range: mainToken.range,
        })
      }
    }

    if (this.config.defType?.length) {
      const parentNode = mainToken.parentNode
      const idToken = isRef(parentNode) ? parentNode.token('identifier') : undefined
      const isAnnotateEntry =
        !!idToken && !!doc.annotateBlockAt(idToken.range.start.line, idToken.range.start.character)
      if (parentNode.entity === 'annotate') {
        // A top-level annotation of an `annotate` block applies to its target: checked against
        // the type the target resolves to (through aliases and `annotate … as` aliases), like
        // the same annotation written on the target's declaration.
        const unwound = doc.unwindType((parentNode as SemanticAnnotateNode).targetName)
        if (unwound?.def) {
          messages.push(
            ...(this.validateTargetType(unwound.def, mainToken.range, unwound.doc) || [])
          )
        }
      } else if (!isAnnotateEntry) {
        let def = parentNode.getDefinition()
        let defDoc = doc
        if (isRef(def)) {
          const unwound = doc.unwindRef(def)
          def = unwound?.def || def
          defDoc = unwound?.doc || doc
        }
        messages.push(...(this.validateTargetType(def, mainToken.range, defDoc) || []))
      }
    }

    messages.push(...this.validateValueArgs(mainToken, args, doc))

    if (this.config.validate) {
      messages.push(...(this.config.validate(mainToken, args, doc) || []))
    }

    return messages.length > 0 ? messages : undefined
  }

  /** `value` arguments must fit the annotated field's type (see `valueProblem`). */
  private validateValueArgs(mainToken: Token, args: Token[], doc: AtscriptDoc): TMessages {
    const messages: TMessages = []
    const specArgs = this.arguments
    // (`null`: not looked up yet; `undefined`: the field does not resolve)
    let kinds: Set<string> | undefined | null = null
    for (let i = 0; i < args.length && i < specArgs.length; i++) {
      const token = args[i]
      const kind = VALUE_LITERAL_KINDS[token.type]
      if (specArgs[i].type !== 'value' || !kind) {
        continue
      }
      if (kinds === null) {
        kinds = annotatedValueKinds(mainToken, doc)
      }
      if (!kinds) {
        return messages
      }
      const problem = valueProblem(kind, token.text, kinds)
      if (problem) {
        messages.push({
          severity: 1,
          message: `${mainToken.text} at argument #${i + 1} ("${specArgs[i].name}"): ${problem}.`,
          range: token.range,
        })
      }
    }
    return messages
  }

  /**
   * Checks an already-resolved target node against this annotation's `defType`
   * guard (e.g. `@expect.minLength` requires `string | array`). Returns a
   * diagnostic when the type doesn't match, or `undefined` when it matches or no
   * guard is configured. Shared by the parse-time check (for inline props) and
   * the deferred annotate-entry check in `AtscriptDoc.getDiagMessages`, where
   * imported target types finally resolve.
   *
   * A union also matches when every member other than `null` / `undefined`
   * matches (`number | null`, `string[] | null`, an alias of such a union).
   * Union members are refs, so `doc` (the document the union is declared in) is
   * needed to resolve them; without it a union never matches.
   */
  validateTargetType(
    def: SemanticNode | undefined,
    range: Token['range'],
    doc?: AtscriptDoc
  ): TMessages | undefined {
    const defType = this.config.defType
    if (!defType?.length) {
      return undefined
    }
    const literals = this.config.defTypeLiterals
    if (matchesDefType(def, defType, literals)) {
      return undefined
    }
    let got: string
    if (isGroup(def) && describeNode(def) === 'union') {
      const members =
        doc && this.config.defTypeNullable !== false ? nonNullishMembers(def, doc) : undefined
      if (members?.length && members.every(m => matchesDefType(m, defType, literals))) {
        return undefined
      }
      got = `union (${describeUnionMembers(def, doc)})`
    } else {
      got = `"${describeNode(def)}"`
    }
    return [
      {
        message: `Expected type is (${defType.join(' | ')}), got ${got}`,
        severity: 1,
        range,
      },
    ]
  }

  renderDocs(index: number | string) {
    if (typeof index === 'number') {
      const a = this.arguments[index]
      if (a) {
        const values = a.values ? `\n\nValues:\n${a.values.join(', ')}` : ''
        return `### \`${a.name}${a.optional ? '?' : ''}: ${argTypeLabel(a)}\`${a.description ? `\n\n${a.description}` : ''}${values}`
      }
    } else {
      const args = this.arguments
      return `### ${index} ${args
        .map(a => `\`${a.name}${a.optional ? '?' : ''}: ${argTypeLabel(a)}\``)
        .join(', ')}${this.config.description ? `\n\n${this.config.description}` : ''}`
    }
  }

  // eslint-disable-next-line @typescript-eslint/class-methods-use-this
  protected getDefaultValueForType(name: string, type: TAnnotationArgument['type']): string {
    switch (type) {
      case 'string': {
        return name
      }
      case 'number': {
        return '0'
      }
      case 'boolean': {
        return 'true'
      }
      case 'ref': {
        return 'TypeName'
      }
      case 'query': {
        return 'field = value'
      }
      case 'expr': {
        return 'field + 1'
      }
      case 'order': {
        return 'field asc'
      }
      case 'value': {
        return name
      }
      default: {
        return ''
      }
    }
  }
}

/** An argument's type as the docs show it (`value`: the literals it takes). */
function argTypeLabel(a: TAnnotationArgument): string {
  return a.type === 'value' ? 'string | number | boolean' : a.type
}

export function isAnnotationSpec(a?: TAnnotationsTree | AnnotationSpec): a is AnnotationSpec {
  return Boolean(a) && (a as AnnotationSpec).__is_annotation_spec
}

/**
 * Calls `cb` with the full name (`db.table`, `$self` entries as their parent's name) of every
 * annotation spec in `tree`. A tree reaching itself stops there; a spec several names share is
 * reported under each.
 */
export function forEachAnnotationSpec(
  tree: TAnnotationsTree,
  cb: (name: string, spec: AnnotationSpec) => void
): void {
  const above = new Set<object>()
  const walk = (node: TAnnotationsTree, prefix?: string) => {
    if (above.has(node)) {
      return
    }
    above.add(node)
    if (node.$self && prefix) {
      cb(prefix, node.$self)
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === '$self' || !value || typeof value !== 'object') {
        continue
      }
      const name = prefix ? `${prefix}.${key}` : key
      if (isAnnotationSpec(value)) {
        cb(name, value)
      } else {
        walk(value, name)
      }
    }
    above.delete(node)
  }
  walk(tree)
}

/**
 * Where annotation `spec` holds user-facing text (arguments flagged `userText`): `true` — its
 * value itself (a spec with one argument, not a list: the value is the string; for a `multiple`
 * annotation, each value); `'expression'` — likewise, but the value is function source whose string
 * literals are the texts; a list — those fields of its value object (a spec with an argument
 * list), an expression field's name ending in `()`. `undefined`: no user-facing text.
 */
export function userTextFields(spec: AnnotationSpec): true | 'expression' | string[] | undefined {
  const arg = spec.config.argument
  if (!arg) {
    return undefined
  }
  if (!Array.isArray(arg)) {
    return arg.userText || undefined
  }
  const fields = arg
    .filter(a => a.userText)
    .map(a => (a.userText === 'expression' ? `${a.name}()` : a.name))
  return fields.length > 0 ? fields : undefined
}

/**
 * Every annotation of `tree` (core and plugins) holding user-facing text, by full name (see
 * {@link userTextFields}): what i18n tooling extracts and a translator translates.
 */
export function userTextAnnotations(
  tree: TAnnotationsTree
): Map<string, true | 'expression' | string[]> {
  const out = new Map<string, true | 'expression' | string[]>()
  forEachAnnotationSpec(tree, (name, spec) => {
    const fields = userTextFields(spec)
    if (fields) {
      out.set(name, fields)
    }
  })
  return out
}

export function resolveAnnotation(
  name: string,
  annotationsTree?: TAnnotationsTree
): AnnotationSpec | undefined {
  const parts = name.split('.')
  let current: TAnnotationsTree | AnnotationSpec | undefined = annotationsTree
  for (const part of parts) {
    if (part === '$self') {
      return undefined
    }
    if (!current || isAnnotationSpec(current)) {
      return undefined
    }
    current = current[part]
  }
  if (isAnnotationSpec(current)) {
    return current
  }
  if (current && !isAnnotationSpec(current) && current.$self) {
    return current.$self
  }
  return undefined
}

/** `null` / `undefined` / `void` primitive. */
function isNullishPrimitive(node: SemanticNode | undefined): boolean {
  return isPrimitive(node) && (node.type === 'null' || node.type === 'void')
}

/**
 * Whether a resolved node satisfies a `defType` guard (a union as a whole, not its members);
 * `literals`: a literal of an accepted type does too (see `defTypeLiterals`).
 */
function matchesDefType(
  def: SemanticNode | undefined,
  defType: Array<SemanticPrimitiveNode['type']>,
  literals?: boolean
): boolean {
  if (defType.includes(describeNode(def) as SemanticPrimitiveNode['type'])) {
    return true
  }
  // (the `unknown` primitive, whose type is `any`)
  if (isPrimitive(def) && def.type === 'any' && defType.includes('any')) {
    return true
  }
  return !!literals && isConst(def) && defType.includes(literalType(def))
}

/**
 * The `defType` vocabulary name of a literal's value (`'a'` → `string`, `1` → `number`; atscript
 * literals are strings and numbers).
 */
function literalType(def: SemanticNode): 'number' | 'string' {
  return def.token('identifier')?.type === 'number' ? 'number' : 'string'
}

/** The `defType` vocabulary name of a resolved node (`string`, `object`, `union`, `array`, …). */
function describeNode(def: SemanticNode | undefined): string {
  if (isPrimitive(def)) {
    // (the `unknown` primitive: final type `any`)
    return def.type === 'any' ? 'unknown' : def.type || 'unknown'
  }
  if (isInterface(def) || isStructure(def)) {
    return 'object'
  }
  if (isGroup(def) && def.entity !== 'tuple') {
    return def.op === '&' ? 'intersection' : 'union'
  }
  return def?.entity || 'unknown'
}

/** A `|` group (not a tuple, an inline object `{ … }` or a `&` group). */
function isUnionGroup(node: SemanticNode | undefined): node is SemanticGroup {
  return node?.entity === 'group' && (node as SemanticGroup).op !== '&'
}

/** Walks a `|` union (flattening nested unions and union aliases), resolving member refs. */
function walkUnionMembers(
  def: SemanticNode,
  doc: AtscriptDoc | undefined,
  cb: (member: SemanticNode | undefined) => void,
  seen = new Set<SemanticNode>()
): void {
  if (seen.has(def)) {
    return
  }
  seen.add(def)
  for (const item of (def as SemanticGroup).unwrap()) {
    let member: SemanticNode | undefined = item
    let memberDoc = doc
    if (isRef(member)) {
      const unwound = doc?.unwindRef(member)
      member = unwound?.def
      memberDoc = unwound?.doc || doc
    }
    // (an inline object `{ … }` is a member: its props are not)
    if (isUnionGroup(member)) {
      walkUnionMembers(member, memberDoc, cb, seen)
    } else {
      cb(member)
    }
  }
}

function describeUnionMembers(def: SemanticNode, doc: AtscriptDoc | undefined): string {
  const names: string[] = []
  walkUnionMembers(def, doc, m => {
    const name = describeNode(m)
    if (!names.includes(name)) {
      names.push(name)
    }
  })
  return names.join(' | ')
}

/**
 * Resolved members of a union other than `null` / `undefined`, or `undefined`
 * when `def` is not a union. Nested unions and union aliases are flattened and
 * member refs are resolved through `doc` (the document `def` is declared in);
 * members that can't be resolved are left out (they are reported as unknown
 * identifiers elsewhere).
 *
 * Use it in an annotation's `validate` hook to accept nullable targets, e.g.
 * treat `string | null` like `string`:
 *
 * ```ts
 * const members = nonNullishMembers(def, doc)
 * const ok = members ? members.length > 0 && members.every(isWanted) : isWanted(def)
 * ```
 */
export function nonNullishMembers(
  def: SemanticNode | undefined,
  doc: AtscriptDoc
): SemanticNode[] | undefined {
  if (!isUnionGroup(def)) {
    return undefined
  }
  const members: SemanticNode[] = []
  walkUnionMembers(def, doc, m => {
    if (m && !isNullishPrimitive(m)) {
      members.push(m)
    }
  })
  return members
}

/**
 * The resolved type of the field (or type) an annotation is written on: an inline prop's, the
 * prop an `annotate` block entry names, an `annotate` block's target. `undefined` when it does
 * not resolve (reported elsewhere).
 */
function annotatedFieldType(
  mainToken: Token,
  doc: AtscriptDoc
): { def: SemanticNode; doc: AtscriptDoc } | undefined {
  const parent = mainToken.parentNode
  if (!parent) {
    return undefined
  }
  const at =
    parent.entity === 'annotate'
      ? doc.unwindType((parent as SemanticAnnotateNode).targetName)
      : doc.annotatedDefinition(parent)
  if (!at?.def) {
    return undefined
  }
  if (isRef(at.def)) {
    const unwound = at.doc.unwindRef(at.def)
    return unwound?.def ? { def: unwound.def, doc: unwound.doc } : undefined
  }
  return { def: at.def, doc: at.doc }
}

/**
 * The scalar kinds a resolved type holds (`string`, `number`, `boolean`, `decimal`, `long`;
 * `unknown`: any value), through references and aliases: a union's members' (not `null` /
 * `undefined`), a scalar merge's kinds every member has (`unknown` takes no part:
 * `unknown & number` is a number), a literal's.
 */
function valueKinds(
  def: SemanticNode,
  doc: AtscriptDoc,
  seen = new Set<SemanticNode>()
): Set<string> {
  let node: SemanticNode | undefined = def
  let at = doc
  // (parentheses: an inline object or a tuple with one member is no such group)
  while (node?.entity === 'group' && isGroup(node) && !node.op && node.unwrap().length === 1) {
    node = node.unwrap()[0]
  }
  if (isRef(node)) {
    const unwound = at.unwindRef(node)
    node = unwound?.def
    at = unwound?.doc ?? at
  }
  if (!node || seen.has(node)) {
    return new Set()
  }
  seen.add(node)
  if (node.entity === 'const') {
    return new Set([literalType(node)])
  }
  if (isGroup(node) && node.entity !== 'tuple' && node.op === '&') {
    let out: Set<string> | undefined
    for (const m of node.unwrap()) {
      const ks = valueKinds(m, at, seen)
      if (ks.size === 1 && ks.has('unknown')) {
        continue
      }
      out = out ? new Set([...out].filter(k => ks.has(k))) : ks
    }
    return out ?? new Set(['unknown'])
  }
  const members = nonNullishMembers(node, at)
  if (members) {
    const out = new Set<string>()
    for (const m of members) {
      for (const k of valueKinds(m, at, seen)) {
        out.add(k)
      }
    }
    return out
  }
  return new Set([describeNode(node)])
}

/**
 * The scalar kinds the field (or type) annotation `mainToken` is written on holds (see
 * `valueKinds`): `string`, `number`, `boolean`, `decimal`, `long`, `unknown` (any value), or
 * another kind name (`object`, `array`, …). `undefined` when the field does not resolve. Code
 * generators use it for `value` arguments (see `numberLiteralIsText`).
 */
export function annotatedValueKinds(mainToken: Token, doc: AtscriptDoc): Set<string> | undefined {
  const target = annotatedFieldType(mainToken, doc)
  return target ? valueKinds(target.def, target.doc) : undefined
}

/**
 * Whether a number literal in a `value` argument on a field of `kinds` (see
 * `annotatedValueKinds`) is written as its text, digit for digit: the field holds a `decimal` or
 * a `long` (text at runtime) and no number.
 */
export function numberLiteralIsText(kinds: Set<string>): boolean {
  return (
    (kinds.has('decimal') || kinds.has('long')) && !kinds.has('number') && !kinds.has('unknown')
  )
}

/**
 * Why a `value` literal of `kind` written as `text` does not fit a field of `kinds` (see
 * `valueKinds`); `undefined` when it fits. On a field of one exact kind (`decimal`, `long`) the
 * literal's text is the value itself (see `numberLiteralIsText`), so it must be that kind's text
 * (see `exactTextProblem`); in a union with another member it keeps its meaning (elsewhere, by
 * convention, a string on a non-string field is JSON).
 */
function valueProblem(kind: string, text: string, kinds: Set<string>): string | undefined {
  if (kinds.has('unknown') || kinds.has(kind)) {
    return undefined
  }
  const exact = kinds.size === 1 && numberLiteralIsText(kinds) ? [...kinds][0] : undefined
  if (kind === 'string' || (kind === 'number' && numberLiteralIsText(kinds))) {
    return exact ? exactTextProblem(exact, text, kind === 'string') : undefined
  }
  return `a ${kind} does not fit the field's type (${[...kinds].join(' | ') || 'unknown'})`
}

/**
 * Why `text`, a number literal or the content of a string one (`quoted`), is not a value of
 * exact kind `exact` (`decimal`, `long`). A number literal of a long must also be a safe integer:
 * other runtimes read a number literal as a number.
 */
function exactTextProblem(exact: string, text: string, quoted: boolean): string | undefined {
  const q = (t: string) => (quoted ? `'${t}'` : t)
  if (exact === 'decimal') {
    if (DECIMAL_TEXT_RE.test(text)) {
      return undefined
    }
    const what = `${q(text)} is not a decimal${quoted ? '' : ' literal'}`
    // (`.5`, `-.5`: the validator wants a digit before the point)
    return /^[+-]?\.\d+$/.test(text)
      ? `${what}: write ${q(text.replace('.', '0.'))}`
      : `${what}: write digits with an optional sign and fraction (${q('-12.30')})`
  }
  if (!isLongText(text)) {
    return `${q(text)} is not a long (${LONG_RULE})`
  }
  // (a long's text above 2^53 parses to 2^53 or more: exact for the text written)
  return quoted || Number.isSafeInteger(Number(text))
    ? undefined
    : `${text} is beyond 2^53, where a number literal loses digits: write it as a string literal ('${text}')`
}

/** Whether `text` is a `long` value: the canonical text of a signed 64-bit integer. */
function isLongText(text: string): boolean {
  if (!LONG_TEXT_RE.test(text)) {
    return false
  }
  const negative = text[0] === '-'
  if (text.length < (negative ? 20 : 19)) {
    return true
  }
  // (19 digits: compared as text — texts of the same length order as their values)
  return negative ? text <= '-9223372036854775808' : text <= '9223372036854775807'
}

/**
 * The node type an `annotate` block's top-level annotations apply to: its target's (`interface`
 * or `type`; through an `annotate … as` alias, the alias's target's). `undefined` while the
 * target does not resolve (reported elsewhere).
 */
function annotateTargetEntity(
  node: SemanticAnnotateNode,
  doc: AtscriptDoc,
  seen = new Set<SemanticNode>()
): string | undefined {
  const owner = doc.getDeclarationOwnerNode(node.targetName)
  const target = owner?.node
  if (!target || seen.has(target)) {
    return undefined
  }
  seen.add(target)
  return target.entity === 'annotate'
    ? annotateTargetEntity(target as SemanticAnnotateNode, owner.doc, seen)
    : target.entity
}
