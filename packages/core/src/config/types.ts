import type { AnnotationSpec } from '../annotations/annotation-spec'
import type { TPrimitiveConfig } from '../parser/nodes'
import type { TAtscriptPlugin, TAtscriptRenderFormat } from '../plugin/types'

export interface TDbConfigDeclarative {
  adapter: string
  connection: string | (() => string | Promise<string>)
  options?: Record<string, unknown>
  include?: string[]
  exclude?: string[]
}

export type TDbConfig = (() => unknown | Promise<unknown>) | TDbConfigDeclarative

export interface TAtscriptConfigInput {
  rootDir: string
  entries?: string[]
  primitives?: Record<string, TPrimitiveConfig>
  annotations?: TAnnotationsTree
  unknownAnnotation?: 'allow' | 'warn' | 'error'
  plugins?: TAtscriptPlugin[]
  include?: string[]
  exclude?: string[]
  /**
   * Generated `.as` files (written by a tool or a plugin, never edited by hand): globs, like
   * `include`, relative to `rootDir` (absolute paths allowed): `['generated/**']` with `rootDir: 'src'`.
   *
   * Each entry names files (a directory needs `/**`); `**` skips dot files, as in `include`; an
   * entry is never a negation.
   *
   * A generated file cannot import the app's files, so its own uses of a type do not count for
   * the warning of a mutating `annotate` block whose file is not imported by every file using
   * the type (judged by the config of the block's file). Files of the app using the type
   * directly still do; a file using it only through generated types is not checked. A plugin's
   * `config` hook may add entries.
   */
  generated?: string[]
  db?: TDbConfig
  /**
   * Extra Atscript models to include in `asc db sync` on top of the compiled
   * `.as` files — typically models shipped by packages.
   *
   * The callback may return an array of annotated types, a module namespace
   * object (`models: () => import('some-package/models')`), or a nested
   * combination of both. Every export that `isAnnotatedType()` accepts and
   * that carries `@db.table` or `@db.view` metadata is included, deduplicated
   * by identity.
   *
   * Declared at the top level so it works with both the declarative and the
   * function form of `db`.
   */
  models?: () => unknown | Promise<unknown>
}

export interface TAtscriptConfigOutput {
  format: TAtscriptRenderFormat
  outDir?: string
}

export type TAtscriptConfig = Partial<TAtscriptConfigInput & TAtscriptConfigOutput>

export interface TAnnotationsTree {
  $self?: AnnotationSpec
  [key: string]: AnnotationSpec | TAnnotationsTree | undefined
}
