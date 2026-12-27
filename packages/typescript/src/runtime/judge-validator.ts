import type { TAtscriptAnnotatedType } from './annotated-type'
import { CheckOnlyValidator, type TValidatorOptions } from './validator'

/**
 * The {@link CheckOnlyValidator} of `normalizeForType` and default values: `@expect.unknownProps`
 * wins over the option, as in the {@link Validator} that takes the value afterwards. (With the
 * options of a caller, a union would else be normalized by another branch than the one that
 * accepts it.)
 */
export class JudgeValidator extends CheckOnlyValidator {
  constructor(def: TAtscriptAnnotatedType, opts?: Partial<TValidatorOptions>) {
    super(def, opts)
    this.optionWins = false
  }
}
