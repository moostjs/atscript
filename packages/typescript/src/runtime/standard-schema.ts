import type { TAtscriptAnnotatedType, TAtscriptDataType } from './annotated-type'
import { mapEntries, mapList } from './copy-on-change'
import type { TJsonSchema } from './json-schema'
import { normalizeForType } from './normalize'
import { Validator, type TErrorInfo, type TValidatorOptions } from './validator'
import type { TError } from './validator-messages'

// The interfaces of the specification (https://standardschema.dev), as far as an implementation
// needs them: copied, so that the package gets no dependency.

/** An error of {@link toStandardSchema}: `path` holds the keys down to the value (`[]`: the root). */
export interface TStandardIssue {
  readonly message: string
  readonly path: ReadonlyArray<string | number>
}

/** The result of `validate`: the checked value, or the issues. */
export type TStandardResult<Data> =
  | { readonly value: Data; readonly issues?: undefined }
  | { readonly issues: readonly TStandardIssue[] }

/** Makes the JSON Schema of the data; throws for a `target` other than the two drafts. */
export interface TStandardJsonSchema {
  readonly input: (options: { readonly target: string }) => TJsonSchema
  readonly output: (options: { readonly target: string }) => TJsonSchema
}

/** A Standard Schema (version 1) whose input and output are `Data`. */
export interface TStandardSchema<Data = unknown> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: 'atscript'
    readonly validate: (value: unknown) => TStandardResult<Data>
    /**
     * The type's own JSON Schema (`toJsonSchema()`). `undefined` where the build has none (the
     * plugin option `jsonSchema`, `@emit.jsonSchema`) and with `partial`, `replace` or `skipList`.
     */
    readonly jsonSchema?: TStandardJsonSchema
    /** Only for type inference, never set. */
    readonly types?: { readonly input: Data; readonly output: Data }
  }
}

/** The keys down to the value of an error (its `path` text cannot tell `a.b` from `a` → `b`). */
const KEYS = Symbol('atscript.keys')
type TErrorWithKeys = TError & { [KEYS]?: string[] }

/** A validator whose errors know their {@link KEYS} and that never changes the value. */
class StandardValidator extends Validator {
  /** The keys the last call would have deleted, by object. */
  private stripped = new Map<unknown, Set<unknown>>()

  // (the pre-check deletes the unknown keys itself)
  protected get shortcuts(): boolean {
    return this.opts.unknownProps !== 'strip' && !this.hasPlugins && !this.hasReplace
  }

  // oxlint-disable-next-line max-params
  protected error(message: string, path?: string, details?: TError[], info?: TErrorInfo): TError {
    const error: TErrorWithKeys = super.error(message, path, details, info)
    // (copies of the error, made by a translation, keep the symbol)
    error[KEYS] = this.keysOf(error.path)
    return error
  }

  /** The keys of `path`: a plugin may name another path than the current one, as text only. */
  private keysOf(path: string): string[] {
    const here = this.path
    const keys = this.pathSegments.slice(0, this.depth)
    if (path === here) {
      return keys
    }
    return here && path.startsWith(`${here}.`)
      ? [...keys, ...path.slice(here.length + 1).split('.')]
      : path.split('.')
  }

  protected finishStrips(strips: unknown[], passed: boolean) {
    // (`object, key, …`)
    const count = passed ? strips.length : 0
    for (let i = 0; i < count; i += 2) {
      const keys = this.stripped.get(strips[i]) ?? new Set()
      this.stripped.set(strips[i], keys.add(strips[i + 1]))
    }
    strips.length = 0
  }

  /** `value` without the unknown keys the last call found: a copy where something is left out. */
  withoutStripped(value: unknown): unknown {
    if (this.stripped.size === 0) {
      return value
    }
    const stripped = this.stripped
    this.stripped = new Map()
    const done = new Map<unknown, unknown>()
    const copy = (from: unknown): unknown => {
      if (typeof from !== 'object' || from === null || ArrayBuffer.isView(from)) {
        return from
      }
      if (done.has(from)) {
        return done.get(from)
      }
      // (a cycle, possible below an untyped field, ends here)
      done.set(from, from)
      const keys = stripped.get(from)
      let to: unknown
      if (Array.isArray(from)) {
        to = mapList(from, copy)
      } else {
        const kept = keys
          ? Object.fromEntries(Object.entries(from).filter(([key]) => !keys.has(key)))
          : (from as Record<string, unknown>)
        to = mapEntries(kept, (_, item) => copy(item))
      }
      done.set(from, to)
      return to
    }
    return copy(value)
  }
}

/**
 * Makes a [Standard Schema](https://standardschema.dev) of an Atscript type, for libraries that
 * take one (NestJS, tRPC, TanStack Form, …).
 *
 * `validate` applies the type's `@normalize.*` annotations, then checks the result, as
 * `validatorPipe` of `@atscript/moost-validator` does. It returns the cleaned value, never
 * changes the one it gets (`unknownProps: 'strip'` leaves the unknown keys out of a copy), and
 * reports an issue per error of the validator, without the errors of the single union branches
 * (`details`).
 *
 * @example
 * ```ts
 * ‎@Post()
 * create(@Body({ schema: toStandardSchema(User) }) user: User) {}
 * ```
 *
 * @param type - The annotated type.
 * @param options - {@link TValidatorOptions}, as for `type.validator()`.
 * @typeParam Data - The type of the data. State it when an option changes what passes:
 *   `toStandardSchema<typeof User, Partial<User>>(User, { partial: true })`.
 */
export function toStandardSchema<T extends TAtscriptAnnotatedType, Data = TAtscriptDataType<T>>(
  type: T,
  options?: Partial<TValidatorOptions>
): TStandardSchema<Data> {
  const validator = new StandardValidator(type, options)
  const sameFields = !options?.partial && !options?.replace && !options?.skipList
  return {
    '~standard': {
      version: 1,
      vendor: 'atscript',
      validate(value) {
        const cleaned = normalizeForType(type, value, options)
        return validator.validate(cleaned, true)
          ? { value: validator.withoutStripped(cleaned) as Data }
          : { issues: validator.errors.map(error => issueOf(error, cleaned)) }
      },
      // (read late: blocks of other modules may still change the type)
      get jsonSchema() {
        return sameFields && hasJsonSchema(type) ? jsonSchemaOf(type) : undefined
      },
    },
  }
}

type TWithJsonSchema = { toJsonSchema: () => TJsonSchema }

/** Whether the build gave `type` a JSON Schema: `toJsonSchema()` throws where it is switched off. */
function hasJsonSchema(type: object): type is TWithJsonSchema {
  try {
    return !!(type as Partial<TWithJsonSchema>).toJsonSchema?.()
  } catch {
    return false
  }
}

function jsonSchemaOf(type: TWithJsonSchema): TStandardJsonSchema {
  const convert = ({ target }: { readonly target: string }) => {
    if (target !== 'draft-07' && target !== 'draft-2020-12') {
      throw new Error(`No JSON Schema for the target "${target}": use draft-07 or draft-2020-12`)
    }
    return forDraft(type.toJsonSchema(), target === 'draft-2020-12') as TJsonSchema
  }
  return { input: convert, output: convert }
}

/**
 * A copy of `schema` in plain JSON Schema: without the `discriminator` of OpenAPI, and for draft
 * 2020-12 (`prefix`) with the items of a tuple in `prefixItems`.
 */
function forDraft(schema: unknown, prefix: boolean): unknown {
  if (Array.isArray(schema)) {
    return schema.map(item => forDraft(item, prefix))
  }
  if (typeof schema !== 'object' || schema === null) {
    return schema
  }
  const { ...copy } = schema as TJsonSchema
  if (Array.isArray(copy.oneOf)) {
    delete copy.discriminator
  }
  if (prefix && Array.isArray(copy.items) && copy.additionalItems === false) {
    copy.prefixItems = copy.items
    copy.items = false
    delete copy.additionalItems
  }
  return mapEntries(copy, (_, value) => forDraft(value, prefix))
}

/** The issue of `error` in `value`: a key of an array is a number. */
function issueOf(error: TErrorWithKeys, value: unknown): TStandardIssue {
  let at = value as Record<string, unknown> | undefined | null
  const path = error[KEYS]!.map(key => {
    const step = Array.isArray(at) ? Number(key) : key
    at = at?.[key] as typeof at
    return step
  })
  return { message: error.message, path }
}
