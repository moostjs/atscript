import { isGroup, isRef } from '.'
/* eslint-disable @typescript-eslint/no-non-null-assertion */
import type { AtscriptDoc } from '../../document'
import type { SemanticRefNode } from './ref-node'
import { SemanticNode } from './semantic-node'

export class SemanticAnnotateNode extends SemanticNode {
  constructor() {
    super('annotate')
  }

  // Entry refs are property references within the target interface,
  // similar to SomeInterface.someProp chain references.
  // They go into `referred` for navigation; getDiagMessages validates them
  // through the target interface instead of as top-level definitions.

  get isMutating(): boolean {
    return !this.token('identifier')
  }

  /**
   * `export annotate X { … }`: a mutating block that also exports its target `X` from its
   * document — the very declaration, not a copy (importers resolve `X` to it).
   */
  get isReExport(): boolean {
    return this.isMutating && !!this.token('export')
  }

  get targetName(): string {
    return this.token('target')!.text
  }

  get entries(): SemanticRefNode[] {
    if (!this.definition) {
      return []
    }
    if (isGroup(this.definition)) {
      return this.definition.unwrap().filter(n => isRef(n)) as SemanticRefNode[]
    }
    if (isRef(this.definition)) {
      return [this.definition]
    }
    return []
  }

  private _annotatedEntries?: SemanticRefNode[]

  /** The entries that carry annotations (an entry without any annotates nothing). */
  get annotatedEntries(): SemanticRefNode[] {
    this._annotatedEntries ??= this.entries.filter(e => !!e.annotations?.length)
    return this._annotatedEntries
  }

  get id() {
    return this.token('identifier')?.text ?? this.targetName
  }

  registerAtDocument(doc: AtscriptDoc): void {
    const targetToken = this.token('target')!
    targetToken.isReference = true
    doc.referred.push(targetToken)
    doc.tokensIndex.add(targetToken)

    const identifierToken = this.token('identifier')
    if (identifierToken) {
      // Non-mutating: register identifier as definition
      this.__typeId = doc.nextTypeId()
      doc.registerDefinition(identifierToken)
    }
    // (a copy exports its name; a mutating block re-exports its target, see `isReExport`)
    if (this.token('export')) {
      doc.registerExport(this)
    }

    const block = this.token('inner')
    if (block) {
      block.blockType = 'annotate'
      doc.blocksIndex.add(block)
    }

    // Detect duplicate entries (same approach as SemanticStructureNode for props)
    const seenEntries = new Set<string>()
    for (const entry of this.entries) {
      const path = entryPath(entry)
      if (seenEntries.has(path)) {
        const idRange = entry.token('identifier')!.range
        const endRange = entry.hasChain ? entry.chain[entry.chain.length - 1].range : idRange
        doc.messages.push({
          severity: 1,
          message: 'Duplicate annotate entry',
          range: { start: idRange.start, end: endRange.end },
        })
        continue
      }
      seenEntries.add(path)
    }

    // Register child refs into tokensIndex (for chain completions/hover).
    // Entry ref identifiers also go into doc.referred via referredIdentifiers
    // (inherited from SemanticNode) for navigation and find-usages.
    if (this.definition) {
      this.definition.registerAtDocument(doc)
    }
    this.annotations?.forEach(val => {
      doc.registerAnnotation(val)
    })
  }
}

/** The prop path (`['a', 'b', 'c']`) an `annotate` entry addresses. */
export function entryParts(entry: SemanticRefNode): string[] {
  return [entry.id!, ...entry.chain.map(c => c.text)]
}

/** The dotted path (`a.b.c`) an `annotate` entry addresses. */
function entryPath(entry: SemanticRefNode): string {
  return entry.hasChain ? entryParts(entry).join('.') : entry.id!
}
