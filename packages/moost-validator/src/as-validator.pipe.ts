import {
  isAnnotatedType,
  normalizeForType,
  type TValidatorOptions,
  type TAtscriptAnnotatedType,
  type Validator,
} from '@atscript/typescript/utils'
import { definePipeFn, getMoostMate, Pipe, type TEmpty, TPipePriority } from 'moost'

/** What {@link ValidateWith} writes into the metadata of a parameter. */
export interface TValidateWithMeta {
  /** For this parameter {@link validatorPipe} adds these options to its own. */
  validateWith?: Partial<TValidatorOptions>
}

/**
 * The options a {@link validatorPipe} checks with, and its validator of each type. The options stay
 * one object: `normalizeForType` keeps the validators of union branches by it.
 */
interface TPipeUse {
  options: Partial<TValidatorOptions> | undefined
  validators: WeakMap<TAtscriptAnnotatedType, Validator>
}

/**
 * **validatorPipe** ─ Creates a Moost *pipe* that runs atscript validation on
 * handler parameters (body, params, query, etc.).
 *
 * The pipe inspects the runtime metadata supplied by Moost; when the target
 * parameter type is an atscript‑annotated class or interface it first applies the
 * type's normalizers (`@normalize.trim` / `lowercase` / `uppercase`, see
 * `normalizeForType`, judging union branches with the same `opts`), then calls
 * `type.validator(opts).validate(value)` on the normalized value, and hands the
 * normalized value to the handler. Input without
 * normalizers is passed on as it is (the same object).
 *
 * A parameter whose metadata has `validated: true` is left alone: a decorator that
 * resolves and checks the value itself sets it with
 * `getMoostMate().decorate('validated', true)`.
 *
 * A parameter with {@link ValidateWith} is cleaned and checked with the options given there.
 *
 * The pipe is registered at {@link TPipePriority.VALIDATE}, ensuring it fires
 * before any transformation pipes and long before business logic executes.
 *
 * @param opts {@link TValidatorOptions}.
 * @returns A ready‑to‑use `PipeFn` instance.
 *
 * @example
 * ```ts
 * // for method:
 * ‎@Post()
 * ‎@Pipe(validatorPipe())
 * async create(@Body() dto: CreateUserDto) {}
 *
 * // or globally:
 * const app = new Moost();
 * app.applyGlobalPipes(validatorPipe());
 * ```
 */
export const validatorPipe = (opts?: Partial<TValidatorOptions>) => {
  // `validate()` is synchronous and resets all per-call state (a fresh `errors` array each call),
  // so a cached Validator is safe to reuse across requests.
  const ofPipe: TPipeUse = { options: opts, validators: new WeakMap() }
  /** By the options of a `@ValidateWith` (one object per use of it). */
  const ofParams = new WeakMap<object, TPipeUse>()
  const useOf = (own: Partial<TValidatorOptions>): TPipeUse => {
    let use = ofParams.get(own)
    if (!use) {
      use = { options: { ...opts, ...own }, validators: new WeakMap() }
      ofParams.set(own, use)
    }
    return use
  }
  return definePipeFn<TValidateWithMeta>((value, metas) => {
    if (metas?.targetMeta?.optional && (value === undefined || value === null)) {
      return value
    }
    // its resolver has checked it already, perhaps by a part of the type only (a draft)
    if (metas?.targetMeta?.validated) {
      return value
    }
    const type = metas?.targetMeta?.type
    if (isAnnotatedType(type) && typeof type.validator === 'function') {
      const own = metas.targetMeta?.validateWith
      const { options, validators } = own ? useOf(own) : ofPipe
      let validator = validators.get(type)
      if (!validator) {
        validator = type.validator(options)
        validators.set(type, validator)
      }
      const normalized = normalizeForType(type, value, options)
      validator.validate(normalized)
      return normalized
    }
    return value
  }, TPipePriority.VALIDATE)
}

/**
 * Syntactic sugar decorator that applies {@link validatorPipe} to a handler or
 * an entire controller class.
 *
 * @param opts {@link TValidatorOptions}.
 *
 * @example
 * ```ts
 * // for method:
 * ‎@Post()
 * ‎@UseValidatorPipe()
 * async create(@Body() dto: CreateUserDto) {}
 * ```
 */
export const UseValidatorPipe = (opts?: Partial<TValidatorOptions>) => Pipe(validatorPipe(opts))

/**
 * Gives one parameter validator options of its own: every {@link validatorPipe} that checks
 * the parameter adds them to its options, and they win. It does not check anything by itself:
 * without a `validatorPipe` nothing happens.
 *
 * @param opts {@link TValidatorOptions}.
 *
 * @example
 * ```ts
 * // the rules of Partner, but every field may be missing
 * ‎@Patch(':id')
 * change(@Param('id') id: string, @Body() @ValidateWith({ partial: true }) change: Partner) {}
 * ```
 */
export const ValidateWith = (
  opts: Partial<TValidatorOptions>
): ParameterDecorator & PropertyDecorator =>
  getMoostMate<TEmpty, TValidateWithMeta, TValidateWithMeta>().decorate('validateWith', opts)
