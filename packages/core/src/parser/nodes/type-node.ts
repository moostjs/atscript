import type { AtscriptDoc } from '../../document'
import { SemanticNode } from './semantic-node'

export class SemanticTypeNode extends SemanticNode {
  /** (a type of its own: the guards tell the node from other `SemanticNode`s) */
  declare entity: 'type'

  constructor() {
    super('type')
  }

  registerAtDocument(doc: AtscriptDoc): void {
    super.registerAtDocument(doc)
    this.__typeId = doc.nextTypeId()
    const token = this.token('identifier')
    doc.registerDefinition(token)
    if (token && this.token('export')) {
      doc.registerExport(this)
    }
    if (this.definition) {
      //
    }
  }
}
