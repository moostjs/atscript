/* eslint-disable @typescript-eslint/strict-boolean-expressions */
import type { AtscriptDoc } from '../../document'
import { SemanticNode } from './semantic-node'

export class SemanticConstNode extends SemanticNode {
  /** (a type of its own: the guards tell the node from other `SemanticNode`s) */
  declare entity: 'const'

  constructor() {
    super('const')
  }

  registerAtDocument(doc: AtscriptDoc): void {
    const token = this.token('identifier')
    if (token && token.type === 'text' && token.multiline) {
      doc.registerMessage(token, 'Unexpected end of string')
    }
  }
}
