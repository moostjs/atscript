import type {
  AtscriptDoc,
  SemanticAnnotateNode,
  SemanticImportNode,
  SemanticInterfaceNode,
  SemanticNode,
  SemanticRefNode,
  SemanticTypeNode,
} from '@atscript/core'
import { getRelPath, isBareId, isGroup, isRef, withoutAsExtension } from '@atscript/core'

import { CodePrinter } from './code-printer'

export class BaseRenderer extends CodePrinter {
  protected _unused?: Set<string>
  private _ownerCache = new Map<string, ReturnType<AtscriptDoc['getDeclarationOwnerNode']>>()

  constructor(protected readonly doc: AtscriptDoc) {
    super()
  }

  protected get unused(): Set<string> {
    return (this._unused ??= new Set(this.doc.getUnusedTokens().map(t => t.text)))
  }

  // Memoize `getDeclarationOwnerNode` (each reference to a declaration resolves its owner).
  protected resolveOwner(
    fromDoc: AtscriptDoc,
    refId: string
  ): ReturnType<AtscriptDoc['getDeclarationOwnerNode']> {
    const key = `${fromDoc.id}::${refId}`
    let v = this._ownerCache.get(key)
    if (v === undefined && !this._ownerCache.has(key)) {
      v = fromDoc.getDeclarationOwnerNode(refId)
      this._ownerCache.set(key, v)
    }
    return v
  }

  /**
   * Whether `name`, written in the emitted module, names declaration `node`: it resolves to it in
   * this document — declared here, or imported under that name by an import the module keeps (an
   * unused import is not written, see {@link renderImport}). A reference written in another
   * document (an inherited prop, an annotation) may name a declaration this module does not
   * bind: not imported here, imported but unused, or shadowed by a local declaration.
   */
  protected boundHere(name: string, node: SemanticNode): boolean {
    const mine = this.resolveOwner(this.doc, name)
    return mine?.node === node && (mine.doc === this.doc || !this.unused.has(name))
  }

  pre() {}

  post() {}

  render(): string {
    this.pre()

    for (const node of this.doc.nodes) {
      this.renderNode(node)
    }

    this.post()
    return this.toString()
  }

  renderInterface(node: SemanticInterfaceNode) {}
  renderType(node: SemanticTypeNode) {}
  renderAnnotate(node: SemanticAnnotateNode) {}

  transformFromPath(path: string): string {
    return `${withoutAsExtension(path)}.as`
  }

  /**
   * The import path (without `.as`) this document reaches document `ownerDoc` by: the bare
   * specifier (`@acme/models/tables`) it is imported by, when this document or one it imports
   * (directly or not) imports it from a package; else the relative path; `undefined` for a
   * document that is not a file.
   */
  protected docImportPath(ownerDoc: AtscriptDoc): string | undefined {
    if (!ownerDoc.id.startsWith('file://')) {
      return undefined
    }
    return this.bareSpecifiers.get(ownerDoc.id) ?? getRelPath(this.doc.id, ownerDoc.id)
  }

  private _bareSpecifiers?: Map<string, string>
  /**
   * By document id, the bare specifier (`@acme/models/tables`) a package's document is imported
   * by: in this document, else in the nearest document it imports (directly or not) that imports
   * it so. Such a document's id is its real path (symlinks followed: pnpm's store, a workspace
   * package), so a relative path to it is not one the emitted module can import.
   */
  private get bareSpecifiers(): Map<string, string> {
    if (!this._bareSpecifiers) {
      this._bareSpecifiers = new Map()
      for (const d of [this.doc, ...this.doc.transitive('dependencies')]) {
        for (const [placeholder, id] of d.resolvedImports) {
          if (isBareId(placeholder) && !this._bareSpecifiers.has(id)) {
            this._bareSpecifiers.set(id, placeholder.slice('bare:'.length, -'.as'.length))
          }
        }
      }
    }
    return this._bareSpecifiers
  }

  renderImport(node: SemanticImportNode) {
    const def = node.getDefinition()
    const refs = [] as string[]
    const from = this.transformFromPath(node.token('path')!.text)
    let isUnusedImport = true
    if (isGroup(def)) {
      for (const child of def.unwrap()) {
        if (isRef(child) && !this.unused.has(child.id!)) {
          const node = child as SemanticRefNode
          refs.push(node.id!)
          isUnusedImport = false
        }
      }
    } else if (isRef(def) && !this.unused.has(def.id!)) {
      refs.push(def.id!)
      isUnusedImport = false
    }
    if (!isUnusedImport) {
      const line = `import { ${refs.join(', ')} } from "${from}"`
      this.writeln(line)
      this.importKept(node, refs, line)
    }
  }

  /** An import the rendered module keeps (`names`: those it uses; `line`: its statement). */
  protected importKept(_node: SemanticImportNode, _names: string[], _line: string) {}

  renderNode(node: SemanticNode) {
    switch (node.entity) {
      case 'interface': {
        this.renderInterface(node as SemanticInterfaceNode)
        break
      }
      case 'type': {
        this.renderType(node as SemanticTypeNode)
        break
      }
      case 'import': {
        this.renderImport(node as SemanticImportNode)
        break
      }
      case 'annotate': {
        this.renderAnnotate(node as SemanticAnnotateNode)
        break
      }
      default: {
        break
      }
    }
  }
}
