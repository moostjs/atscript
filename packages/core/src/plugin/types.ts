import type { TOutput } from '../build'
import type { TAtscriptConfig } from '../config'
import type { AtscriptDoc } from '../document'
import type { TMessages } from '../parser/types'
import type { AtscriptRepo } from '../repo'

export interface TPluginOutput {
  fileName: string
  content: string
}

export type TAtscriptRenderFormat = string

/**
 * Well-known render format for a plugin's primary output.
 *
 * When a `.as` file is saved in an editor (VSCode, etc.), the editor
 * passes this format to `render()` and `buildEnd()`. Plugins should
 * check for this value alongside their own format strings to produce
 * output that is essential for the development experience — typically
 * type declarations for the host language.
 *
 * @example
 * ```ts
 * render(doc, format) {
 *   if (format === 'dts' || format === DEFAULT_FORMAT) {
 *     return [{ fileName: `${doc.name}.d.ts`, content: renderTypes(doc) }]
 *   }
 * }
 * ```
 */
export const DEFAULT_FORMAT: TAtscriptRenderFormat = '__default__'

/** What the caller says about one render (see `TAtscriptPlugin.render`). */
export interface TAtscriptRenderOptions {
  /**
   * Whether the render is checked as a real build's: the TypeScript plugin loads the generated
   * modules and fails when one does not load (a one-shot bundler build, the CLI build). `true`:
   * checked, `false`: not; unset: the plugin's default (`withLoadCheck` of `@atscript/typescript`).
   */
  loadCheck?: boolean
}

export interface TAtscriptPlugin {
  name: string

  config?: (
    config: TAtscriptConfig
  ) => Promise<TAtscriptConfig | undefined> | TAtscriptConfig | undefined

  /**
   * The start of a build: runs after every plugin's `config`, before any `.as` file is
   * discovered or read — the place to write `.as` files (and other files) generated from
   * another source.
   *
   * `config` is the final config; its `rootDir` is absolute. Called by `build()` (the `asc` CLI)
   * and by the bundler plugin (each build, each watch rebuild, the dev server's start), so it may
   * run several times per process, and several runs may overlap (parallel builds, test projects
   * sharing a plugin instance): write each file atomically (a temp file renamed over it), and only
   * when its content changes. The language server never calls it (it reads what a build left on
   * disk).
   */
  buildStart?: (config: TAtscriptConfig & { rootDir: string }) => Promise<void> | void

  /**
   * Maps the ID of a document being opened (a file URL), or the specifier of an import that is not
   * a path (`@models/user`, `virtual:types`; before it is looked up as a package): for one, an
   * absolute path or a file URL names the imported document. The generated code keeps the
   * specifier as written, so the bundler needs the same alias.
   */
  resolve?: (id: string) => Promise<string | undefined> | string | undefined

  /** The source text of a document (`undefined`: the next plugin's, else the file on disk). */
  load?: (id: string) => Promise<string | undefined> | string | undefined

  /**
   * Runs after each parse of a document — when it is first opened, and again after each change
   * of its text, which makes new nodes. The place to change its nodes (`addVirtualProp`).
   */
  onDocument?: (doc: AtscriptDoc) => Promise<void> | void

  /**
   * Extra diagnostics for `doc` (errors, warnings, infos, hints; their ranges in `doc`): checks
   * an annotation's `validate` hook cannot make, as it runs only where the annotation is written
   * — a field lacking an annotation, a rule spanning several declarations.
   *
   * Part of the document's diagnostics (`doc.getDiagMessages()`): what a build, the bundler
   * plugin and the language server report — an error fails the build like any other. Called each
   * time they are computed: after the document's imports are resolved, and again after a change
   * of the document, of a document it imports (directly or not) or of an `annotate` block, so it
   * may read the declarations of other documents (`doc.unwindRef`, `doc.fieldAnnotations`).
   * Synchronous, and called often: keep it cheap, and do not change the document.
   *
   * Every plugin's messages are reported, in plugin order. A hook that throws reports the failure
   * as an error at the start of the document in place of its messages.
   */
  diagnostics?: (doc: AtscriptDoc) => TMessages | undefined

  render?: (
    doc: AtscriptDoc,
    format: TAtscriptRenderFormat,
    options?: TAtscriptRenderOptions
  ) => Promise<TPluginOutput[] | undefined> | TPluginOutput[] | undefined

  buildEnd?: (
    output: TOutput[],
    format: TAtscriptRenderFormat,
    repo: AtscriptRepo
  ) => Promise<void> | void
}

export const createAtscriptPlugin = (plugin: TAtscriptPlugin) => plugin
