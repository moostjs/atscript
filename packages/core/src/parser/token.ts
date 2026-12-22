import type { AtscriptDoc } from '../document'
import type { TLexicalToken } from '../tokenizer/types'
import type { SemanticNode } from './nodes'

export class Token {
  constructor(protected readonly _data: TLexicalToken) {}

  toString() {
    const children = this.hasChildren ? ` (${this.children.length})` : ''
    return `[${this.type}] "${this.text}"${children}`
  }

  clone(replace: Partial<TLexicalToken>) {
    const t = { ...this._data, ...replace }
    return new Token(t)
  }

  /** The underlying lexical token (for re-iterating its children). */
  get lexicalToken(): TLexicalToken {
    return this._data
  }

  get text() {
    return this._data.text || '' // equals "text" for identifiers and operator for "punctuation"
  }

  get type() {
    return this._data.type // equals "punctuation" for operators like &, |, ...
  }

  get range() {
    return this._data.getRange()
  }

  /** The {@link range} of `text`: a string's without its quotes. */
  get nameRange() {
    const { start, end } = this.range
    return this.type === 'text' && !this.multiline && start.line === end.line
      ? {
          start: { line: start.line, character: start.character + 1 },
          end: { line: end.line, character: end.character - 1 },
        }
      : { start, end }
  }

  get children() {
    return this._data.children || []
  }

  get hasChildren() {
    return (this._data.children?.length ?? 0) > 0
  }

  /**
   * This is truth if the text token was ended with a newline character
   */
  get multiline() {
    return this._data.multiline
  }

  /**
   * Set this to file path (e.g. "./src/file.as") for path token in import statement
   */
  public fromPath?: string

  /**
   * All the definitions must be marked with this flag
   */
  public isDefinition?: boolean

  /**
   * All the references must be marked with this flag
   */
  public isReference?: boolean

  /**
   * References only: the document the reference was written in (whose imports its name
   * resolves against). A definition inlined into another document (an intersection member,
   * `extends`, `annotate … as …` of an imported type) keeps it. Unset on synthetic references.
   */
  public originDoc?: AtscriptDoc

  /**
   * All the import tokens must be marked with this flag
   */
  public imported?: boolean

  /**
   * Refs chained via . or ["propName"] are marked with this flag
   */
  public isChain?: boolean

  /**
   * Prop patterns ([*] or [regexp]) are storing patterns here
   */
  public pattern?: RegExp

  /**
   * Only for annotation arguments: the segments of a type path after its head (`a`, `b` of `T.a.b`)
   */
  public refPath?: Token[]

  public parentNode?: SemanticNode

  get isAnnotation(): boolean {
    return this._data.type === 'annotation'
  }

  /**
   * Only for annotation arguments: reference to their annotation token
   */
  annotationRef?: Token

  public index?: number

  /**
   * Block type
   */
  public blockType?: 'structure' | 'type' | 'import' | 'annotate'

  /**
   * Parsed query expression tree (for query-type annotation arguments)
   */
  public queryNode?: import('./nodes/query-nodes').SemanticQueryNode

  /** The parsed tree of a backtick argument — whichever of the three it was parsed as. */
  get backtickNode():
    | import('./nodes/query-nodes').SemanticQueryNode
    | import('./nodes/query-nodes').SemanticExprNode
    | import('./nodes/query-nodes').SemanticOrderNode
    | undefined {
    return this.queryNode ?? this.exprNode ?? this.orderNode
  }

  /**
   * Parsed arithmetic expression (for expr-type annotation arguments)
   */
  public exprNode?: import('./nodes/query-nodes').SemanticExprNode

  /**
   * Parsed ordering (for order-type annotation arguments)
   */
  public orderNode?: import('./nodes/query-nodes').SemanticOrderNode
}
