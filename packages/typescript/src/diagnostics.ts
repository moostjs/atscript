import type { AtscriptDoc, SemanticNode, TMessages } from '@atscript/core'
import { isAnnotate, isArray, isGroup, isInterface, isRef, isStructure } from '@atscript/core'

/** The words a generated module (strict code) cannot name a class. */
const RESERVED_WORDS = new Set(
  (
    'arguments await break case catch class const continue debugger default delete do else enum ' +
    'eval export extends false finally for function if implements import in instanceof interface ' +
    'let new null package private protected public return static super switch this throw true try ' +
    'typeof var void while with yield'
  ).split(' ')
)

/**
 * The errors of `doc` the generated TypeScript / JavaScript and the validator add to the
 * language's own (the plugin's `diagnostics` hook).
 */
export function typeDiagnostics(doc: AtscriptDoc): TMessages {
  const messages: TMessages = []
  const error = (node: SemanticNode, message: string) => {
    const range = node.token('identifier')?.range
    if (range) {
      messages.push({ severity: 1, message, range }) // Error
    }
  }
  for (const node of doc.nodes) {
    const isType = isInterface(node) || node.entity === 'type'
    // (a mutating `annotate` block declares no name)
    const name = isType || isAnnotate(node) ? node.token('identifier')?.text : undefined
    if (name === undefined) {
      continue
    }
    if (RESERVED_WORDS.has(name)) {
      error(node, `"${name}" is a reserved word: a type cannot have this name`)
    }
    if (!isType) {
      continue
    }
    if (endless(node, doc)) {
      error(
        node,
        `Circular type "${name}": it contains itself with no object, array or tuple in between`
      )
    }
    for (const prop of inheritedNames(node.getDefinition())) {
      error(prop, `"${prop.id!}" is a name every object inherits: a prop cannot have it`)
    }
  }
  return messages
}

/**
 * The props written in `def`, at any depth, named like a member of `Object.prototype`
 * (`constructor`, `toString`): reading one missing from the data gives the inherited member.
 */
function* inheritedNames(def: SemanticNode | undefined): Generator<SemanticNode> {
  if (isStructure(def)) {
    for (const [name, prop] of def.props) {
      if (name in Object.prototype && !prop.isPattern) {
        yield prop
      }
      yield* inheritedNames(prop.getDefinition())
    }
  } else if (isGroup(def)) {
    for (const item of def.unwrap()) {
      yield* inheritedNames(item)
    }
  } else if (isArray(def)) {
    yield* inheritedNames(def.getDefinition())
  }
}

/**
 * Whether type declaration `decl` (of `doc`) is a branch of a union it is itself a branch of
 * (`type A = string | B`, `type B = number | A`): checking a value never ends. (An alias of
 * itself and an operand of its own merge, with no union in between, are core's errors.)
 */
function endless(decl: SemanticNode, doc: AtscriptDoc): boolean {
  /** The nodes visited, by whether a union was passed on the way to them. */
  const seen = [new Set<SemanticNode>(), new Set<SemanticNode>()]
  const visit = (node: SemanticNode | undefined, at: AtscriptDoc, union: boolean): boolean => {
    if (!node || isInterface(node) || isStructure(node) || seen[+union].has(node)) {
      return false
    }
    seen[+union].add(node)
    if (isAnnotate(node)) {
      const target = at.getDeclarationOwnerNode(node.targetName)
      return reaches(target?.node, target?.doc ?? at, union)
    }
    if (isGroup(node)) {
      const inUnion = union || node.op === '|'
      return node.entity !== 'tuple' && node.unwrap().some(item => visit(item, at, inUnion))
    }
    if (isRef(node)) {
      if (node.hasChain) {
        const field = at.unwindRef(node)
        return visit(field?.def, field?.doc ?? at, union)
      }
      const owner = at.resolveRefOwner(node)
      return reaches(owner?.node, owner?.doc ?? at, union)
    }
    return node.entity === 'type' && visit(node.getDefinition(), at, union)
  }
  const reaches = (node: SemanticNode | undefined, at: AtscriptDoc, union: boolean): boolean =>
    node === decl ? union : visit(node, at, union)
  return visit(decl, doc, false)
}
