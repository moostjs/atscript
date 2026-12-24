# Validation Benchmark

How many checks per second the Atscript validator does, compared with twelve engines of eight other libraries. All of them check the same model: an order with nested objects, lists, rules for texts and numbers, and a payment that is one of two types.

Choose what is checked, and what happens to fields that the model does not have: **strip** removes them, **passthrough** keeps them, **strict** refuses them (the default of Atscript). Hover over a bar for the exact numbers:

<ValidatorBenchChart />

Atscript is measured twice: as it works by default, and with [compiled validators](/packages/typescript/compiled-validators).

## The numbers

Checks per second, more is better. This is passthrough mode, the only one that every engine supports.

| Engine | Valid order | 50 items | Invalid, all errors | Invalid, first error | Union, 1st branch | Union, no match |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| TypeBox `Compile()` + `Check()` | 4.79M | 1.29M | 53.3k | 158k | 24.3M | 358k |
| **Atscript `validate()`, compiled** ² | **4.41M** | **1.08M** | **391k** | **6.36M** | **14.4M** | **1.79M** |
| Zod `z.compile()` + `validate()` ¹ | 2.34M | 248k | — | 100.3M | 16.7M | — |
| Ajv (compiled) | 2.27M | 395k | 1.76M | 53.0M | 19.2M | 30.0M |
| Zod `z.compile()` + `safeParse()` | 1.76M | 249k | 107k | — | 18.5M | 556k |
| ArkType `T.allows()` ¹ | 988k | 102k | — | 17.3M | 23.5M | — |
| ArkType `T(input)` | 941k | 106k | 32.8k | — | 17.1M | 278k |
| **Atscript `validate()`** | **525k** | **93.5k** | **394k** | **5.49M** | **4.82M** | **1.44M** |
| Zod `safeParse()` | 342k | 40.8k | 105k | — | 6.98M | 513k |
| Valibot `safeParse()` | 305k | 30.7k | 359k | 13.6M | 4.55M | 2.41M |
| Joi `validate()` | 51.4k | 4.3k | 46.7k | 765k | 1.18M | 261k |
| TypeBox `Value.Check()` | 26.5k | 2.2k | 51.8k | 158k | 353k | 286k |
| Yup `validateSync()` | 18.4k | 1.9k | 9.3k | 34.0k | 220k | 52.1k |
| class-validator `validateSync()` | 16.2k | 1.6k | 23.8k | — | 196k | 112k |

¹ Returns only `true` or `false`, no errors. ² With `compileValidators: true`. — = not run, because the engine has no such mode.

"50 items" is an order with 50 lines. "Invalid" is an order with 14 wrong fields and a wrong payment. The union columns check only the payment.

## Where Atscript is faster

- **Compiled, valid orders:** in strict mode faster than every other engine, for example 1.3 to 2.0 times as fast as Zod with `z.compile()` and `safeParse()`. In passthrough mode 2.4 to 4.3 times as fast as that, and second only to TypeBox `Compile()`.
- **Not compiled, valid orders:** 1.4 to 2.3 times as fast as Zod `safeParse()` in passthrough and strict mode, 1.05 to 1.7 times in strip mode.
- **Invalid data, all errors:** 2.9 to 3.7 times as fast as Zod, compiled or not. For a payment that fits neither type, 2.6 to 4.3 times.
- **Joi, Yup, class-validator, TypeBox `Value`:** at least 10 times slower on valid orders in passthrough mode, even when Atscript is not compiled.

## Where others are faster

- **Unknown fields that must be removed:** Zod with `z.compile()` is 4.1 times as fast as compiled Atscript. Zod `safeParse()` is 1.4 times and Valibot 1.2 times as fast as Atscript without compiling. When there is nothing to remove, Zod with `z.compile()` is still 1.04 to 1.08 times as fast as compiled Atscript.
- **A small union alone:** Zod with `z.compile()` is 1.3 to 3.1 times as fast as compiled Atscript, TypeBox `Compile()` 1.7 to 2.5 times. Without compiling, Zod `safeParse()` is 1.4 to 2.0 times as fast as Atscript when the first type matches.
- **Valid orders in passthrough mode:** TypeBox `Compile()` is 1.1 to 1.2 times as fast as compiled Atscript.
- **Invalid data:** compiling does not make the list of errors faster. Ajv is 4.5 to 4.9 times as fast as Atscript here, and 13 to 21 times for a payment that fits neither type. Valibot is 1.1 to 1.3 times as fast in strip and strict mode.
- **Stop at the first error:** Valibot is 2.1 to 3.4 times as fast as Atscript, and Ajv 2.4 to 9.6 times.

## How it was measured

| | |
|---|---|
| Date | 3 November 2026 |
| Machine | laptop with Apple M4, Node.js 26.13.0 |
| Runs | 3 rounds with 25 samples each; the table shows the median |
| Versions | Atscript 0.2.1, Zod 4.6.7, Valibot 1.5.0, Yup 1.7.1, Joi 18.3.0, Ajv 8.20.0, ArkType 2.2.8, class-validator 0.15.1, TypeBox 1.4.2 |

- Other programs ran on the laptop at the same time (load average about 3). Differences below 10% mean nothing.
- Before the measurement, a test makes sure that all engines accept and refuse the same data and find the same errors.
- Atscript checks your object and returns `true` or `false`. A `safeParse()` builds a new object, which is a part of its time.
- Ajv and ArkType do not run in strip mode: they cannot remove unknown fields from the union of this model.

The [source code](https://github.com/prostojs/router-benchmark/tree/main/packages/validator-benchmark), its [method](https://github.com/prostojs/router-benchmark/blob/main/packages/validator-benchmark/README.md) and [all results](https://github.com/prostojs/router-benchmark/blob/main/packages/validator-benchmark/RESULTS.md) are public.

## Next steps

- [Compiled Validators](/packages/typescript/compiled-validators): turn them on
- [Atscript, Zod and class-validator](/packages/typescript/validation-comparison): what differs besides speed
