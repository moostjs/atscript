# Validation

`Validator` reads the runtime metadata tree (`.as.js`) and checks data against `@expect.*` constraints. Also converts to/from JSON Schema.

All APIs in `@atscript/typescript/utils` (the main entry is build-time).

## Basic use

```ts
import { User } from './models/user.as'

const validator = User.validator()

// Throwing: raises ValidatorError on failure
validator.validate({ id: '...', name: 'Ada' })

// Safe: returns boolean; errors on validator.errors
const ok = validator.validate(data, true)
if (!ok) {
  for (const err of validator.errors) console.log(err.path, err.message)
}
```

`User.validator(opts?)` constructs a fresh `Validator` each call (not cached). Reuse the instance if you call it in a hot path.

## Options (`TValidatorOptions`)

All optional — pass any subset to `.validator(opts)`:

| Option         | Values (default first)                                                                 | Effect                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `partial`      | `false` · `true` (top-level only) · `'deep'` (every level) · `(type, path) => boolean` | Allow missing required fields                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `unknownProps` | `'error'` · `'strip'` (removes — **mutates the object**) · `'ignore'`                  | How unknown properties are treated; `'strip'` deletes only once the whole value passed (a rejected union branch, a plugin `ctx.validateAnnotatedType` call returning `false`, or a failed validation strips nothing); a runtime-built `'intersection'` node (hand-built, `fromJsonSchema` `allOf`) checks each member on its own (JSON Schema `allOf`): a key only another member declares is unknown to a member — merge object types in `.as` instead. `@expect.unknownProps 'error'\|'strip'\|'ignore'` on an object (interface, alias, field with an object type) wins over the option for that object only, in every engine (not in a `CheckOnlyValidator`); objects nested in it follow the option again. Union: branches in order, so put a tolerant (`'strip'` / `'ignore'`) one last or use a discriminator |
| `errorLimit`   | `10`                                                                                   | Stop accumulating errors after N                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `replace`      | `(type, path) => TAtscriptAnnotatedType`                                               | Substitute the type validated against at a path; results cached per-type via `WeakMap`                                                                                                                                                                                                                                                                                                                                                                  |
| `skipList`     | `Set<string>` of property paths                                                        | Skip those paths entirely                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `plugins`      | `TValidatorPlugin[]`                                                                   | Custom checks (see below)                                                                                                                                                                                                                                                                                                                                                                                                                               |

## Check only: `CheckOnlyValidator`

`new CheckOnlyValidator(Type, opts?)` (`@atscript/typescript/utils`): a `Validator` (same methods, options, errors) that NEVER changes the value; a frozen one is fine. Use it for form data, "which union branch is this", any value you do not own: `@expect.unknownProps 'strip'` in the model makes a plain `Validator` delete keys even without an option.

- Keys to strip pass and stay.
- `unknownProps` given → wins over `@expect.unknownProps` at every level (`'ignore'`: unknown keys are never an error). Not given → the annotation decides, as in `Validator`.

## Compiled validators (opt-in)

`ts({ compileValidators: true })` in `atscript.config` → `asc -f js` / unplugin emit a compiled boolean check per type into `.as.js`; `validate()` uses it with no code changes.

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Off by default. Turn on for backend/server builds; keep frontend bundles interpreted (each compiled type adds code). CSP-safe (no `eval` / `new Function`).                                                                                                                                                                                                                                                                                                                                                                                           |
| 2   | Results, error messages/paths, `errorLimit` and `'strip'` deletions are identical to interpreted. Compiled check = fast path for valid input only; invalid input runs the normal error-collecting walk (no error-path speed-up).                                                                                                                                                                                                                                                                                                                      |
| 3   | Always interpreted (validator): `plugins`, `replace`, `skipList`, function `partial`, any `Validator` subclass of your own, `CheckOnlyValidator` with `unknownProps` given. Supported: `partial: true` / `'deep'`, `unknownProps: 'error'` / `'ignore'` / `'strip'`.                                                                                                                                                                                                                                                                                                                                              |
| 4   | Always interpreted (type): deserialized (`deserializeAnnotatedType`, e.g. metadata shipped to a frontend), `fromJsonSchema()`, flattened, hand-built `defineAnnotatedType()` types. Two copies of `@atscript/typescript` in the app → interpreted. Any size compiles; a same-file type over ~100 type nodes is called through its own check, not inlined (with `@emit.compiledValidator` annotate it too, else that part is interpreted). Generated by another `@atscript/typescript` version → its check is ignored (interpreted) until regenerated. |
| 5   | Walked even when compiled (correct, not accelerated): pattern properties, `@expect.array.uniqueItems` arrays.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 6   | Tracked mutations (auto re-bind): `annotate()`, `metadata` / `props` Map `set`/`delete`/`clear`, `defineAnnotatedType()` handle methods.                                                                                                                                                                                                                                                                                                                                                                                                              |
| 7   | Untracked → call `invalidateCompiledValidators()` (from `@atscript/typescript/utils`): raw writes (`node.optional = …`, `node.type = …`, `node.metadata = …`, `type.items.push(…)`), in-place edits of an annotation value. Skipping it = the old shape/values stay in force. Same rule for the interpreted engine. What a write reaches: [runtime.md](runtime.md#metadata-layers--runtime-writes).                                                                                                                                                   |
| 8   | Any mutation of a bound type makes every compiled check re-bind once on next use — mutate at startup, never per request.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 9   | Per-build override: unplugin `compileValidators: boolean \| 'ssr'` — see [unplugin.md](unplugin.md#options).                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 10  | Per-type opt-in with the option off: `@emit.compiledValidator` on an interface/type/`annotate … as`. Only that class gets a check; same-file types it uses are compiled inside it but get no check of their own (annotate them too if validated directly); imported types compile inside it only if their module compiles them. On a mutating `annotate` it compiles the target only if declared in the same file (imported target → warning, no effect). Ignored by forced-interpreted builds (unplugin `false`, client side of `'ssr'`).            |

## Non-finite numbers

Every `number` (plain, optional, `number.int`, `number.timestamp`, union branch, array/tuple item) must be finite: `NaN` / `Infinity` / `-Infinity` fail with `Expected finite number, got NaN` before `@expect.min`/`max`/`int` run. `0`, `-0`, fractions are valid. Code `NOT_FINITE` (`@expect.message` replaces its text, as for other type errors). Escape hatch: a `TValidatorPlugin` returning `true` (plugins run before the type check). For an "unlimited" sentinel use `null`, a bound, or a plugin.

Nullable constraints:

| #   | Rule                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Constraints on a nullable union (`@expect.max 10` on `number \| null`, `@meta.required` on `string \| null`) are checked on non-null values, full walk and fast path alike; `null` passes. Literal union members are exempt. `buildJsonSchema()` puts them on the matching `anyOf` member. |
| 2   | Optional `@meta.required` field: omitted / `undefined` passes, `null` fails with the `@meta.required` message. Partial modes skip omitted fields. Declare `T \| null` to allow `null`.                                                                                                     |
| 3   | Built-in primitive extensions as union members / array elements / tuple items (`number.int \| null`, `string.email[]`) keep their `expect.*` checks in generated code.                                                                                                                     |

`string.required` / `boolean.required` fields (direct, optional, or via a type alias) carry `@meta.required` — `''`/whitespace and `false` fail; JSON Schema gets `minLength: 1`. Union members / array elements are checked too. A field ref (`x: User.name`) does not inherit it: compiler warning `Type path "User.name" does not take over the @meta.required of "string.required"` (not in a `@db.view`); write `@meta.required` above the field.

`@expect.exclusiveMin n` / `@expect.exclusiveMax n` reject the bound itself (JSON Schema `exclusiveMinimum` / `exclusiveMaximum`; `fromJsonSchema()` also reads the draft-4 boolean form). Evaluation order: https://atscript.dev/plugin-development/validation-spec#number-constraints

A `0` bound is enforced: `@expect.min 0` rejects `-1`, `@expect.max 0` rejects `1`, `@expect.maxLength 0` rejects `'a'` / `['a']` — `.as`-declared or a bare-number `0` set at runtime (`annotate('expect.min', 0)`), in both `validate()` and `buildJsonSchema()`.

## `ValidatorError`

```ts
import { ValidatorError } from '@atscript/typescript/utils'

try {
  validator.validate(data)
} catch (e) {
  if (e instanceof ValidatorError) {
    e.errors // TError[]: { path, message, code, params, custom?, details? }
    e.message // first error as `path: message`
  }
}
```

Paths: always dots — `address.zip`, `items.0.name`, a pattern property's key as it is; `''` = the value itself. A value reports only the first rule it breaks; a list breaking its own rule (length, unique) is not checked inside; a tuple stops at its first wrong item.

## Error codes + translation

Key imports (`@atscript/typescript/utils`): `localizeErrors`, `messagesTranslator`, `formatValidatorMessage`, `VALIDATOR_MESSAGES`, `VALIDATOR_ERROR_CODES`, types `TError`, `TValidatorErrorCode`, `TValidatorTranslate`, `TErrorInfo`.

```ts
const de = { 'MIN_LENGTH': 'Mindestens {min} Zeichen', 'Choose a valid status': 'Status wählen' }
const errors = localizeErrors(validator.errors, messagesTranslator(de)) // per request
Product.validator({ translate: messagesTranslator(de) }) // or one validator per locale
```

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Every validator error has `code` (UPPER_SNAKE) + `params` (JSON-safe). Default `message` = `VALIDATOR_MESSAGES[code]` with `{name}` filled from `params` (English); for `null` the text says `got null`, `params.actual` is `'object'`; a `UNION` text names literals and `null` by value (first 10), or is the text of the one built-in rule broken when the value fits one branch only — `params.expected` stays `[string(0)], [null(1)]`. Full code/params table: https://atscript.dev/packages/typescript/validation-reference#error-codes |
| 2   | App text (annotation message arg, `@expect.message`, plugin `ctx.error(msg)` without info) → `custom: true`; `code`/`params` still set. Translator gets the **text** as id (gettext style); defaults → the **code**.                                                                                                                                                                                                                                                                                                                           |
| 3   | `translate(id, params, error)` returning `undefined` keeps the message. `localizeErrors` returns new objects (details too); originals untouched.                                                                                                                                                                                                                                                                                                                                                                                               |
| 4   | Branch on `code`, never on `message`. `string.email` & co. report `EMAIL`, `PHONE`, `DATE`, `DAY`, `ISO_DATE`, `UUID`, `URL`, `IPV4`, `IPV6`, `IP` (message stays the primitive's).                                                                                                                                                                                                                                                                                                                                                                   |
| 5   | Plugin errors with a code: `ctx.error(msg, path?, details?, { code, params })`; without `info` → code `CUSTOM`. A bare `return false` with no error reported anywhere → one root error `Invalid value` (`CUSTOM`).                                                                                                                                                                                                                                                                                                                             |
| 6   | Discriminated object unions (all object branches share one literal prop, distinct values; other branches scalars/arrays only, `\| null` ok): a failing object reports the picked branch's errors at their paths, or one `UNION_DISCRIMINATOR` (`params.allowed`) at the discriminator. Two literal props / an optional discriminator / an `any` branch → plain `UNION` with `details`. `partial` at the union's depth + missing tag → plain `UNION` too.                                                                                       |
| 7   | `@expect.minKeys`/`maxKeys` count kept keys: all own keys under `unknownProps: 'ignore'`, declared + pattern-matched under `'strip'`/`'error'`. A failed count is reported AND props still validated.                                                                                                                                                                                                                                                                                                                                          |
| 8   | `errorLimit` is a hard cap on `validator.errors`. Raw input in params (`LITERAL.actual`, `DECIMAL_FORMAT.value`, `LONG_FORMAT.value`, `UNION_DISCRIMINATOR.actual`, `UNEXPECTED_PROPERTY.property`) is cut at 100 chars + `…`. Format codes (`EMAIL`…) have empty params.                                                                                                                                                                                                                                                                      |
| 9   | Compiled checks stay boolean; errors always come from the interpreted walk — same codes either engine.                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 10  | A non-optional `@meta.required` field that is missing (or `null` where its type rejects `null`) reports `REQUIRED` (`REQUIRED_CHECKED` for booleans) with the `@meta.required` message (bare: the `@expect.message` text, else the default), not `TYPE` / `UNION`. Fields without it report `TYPE`; wrong-typed values report `TYPE` + `@expect.message`; optional/partial omission passes.                                                                                                                                                    |
| 11  | `T \| null` holding a value of `T`'s kind (non-array object for an object `T`, array for array/tuple `T`) that fails `T` → `T`'s own errors at their paths (`address.zip` `TYPE`, a plugin's `ctx.error`), not one `UNION`. Other kinds (`5`, `[]` for an object `T`, `{}` for `string \| null`), 2+ non-null types, a plugin's bare `false` → `UNION` + `details` (+ `@expect.message`). Don't match `UNION` on nullable object fields.                                                                                                       |

## Assertion narrowing

```ts
function assertUser(data: unknown): asserts data is User {
  User.validator().validate(data)
}
assertUser(input)
// `input` is `User` from here
```

## `coerceForType` — string-transport coercion

```ts
import { coerceForType } from '@atscript/typescript/utils'

coerceForType(KafkaOffset, '42') // → 42
coerceForType(KafkaOffset, 'abc') // → 'abc' — validate afterwards for the proper error
```

Converts string input (route params, query strings) toward the annotated type's scalar shapes. Pure, never throws, never validates — always pair with `validate()` after.

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Only strings are converted: number ← `Number()` on trimmed non-empty (finite only); boolean ← `"true"/"1"/"false"/"0"`. `string`/`decimal`/`long` input never changed (a number is never turned into a long). In a union with `number` declare `long` / `decimal` FIRST: a scalar goes to the first member that takes it, so `number \| long` turns `"9007199254740993"` into a rounded number; with `long \| number` text stays text (the number member takes JSON numbers only).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2   | Unions: ONE branch, coerced against it only (linear, no backtracking). Scalar branch takes what it parses (literal: only its literal). Object / tuple branch takes a plain object / array of its length unless a literal prop / item (`kind: 'cat'`, `kind: 'cat' \| null`, an aliased literal union) holds a value not coercing to it, strings compared after the normalizers of the literal and the unions/aliases it is in. A string coerces to a numeric literal (`"2"` → `2`), and to a boolean literal only in hand-built/deserialized types (`.as` has none). Scalar → first taker. Object/array → the only taker, else the best one, judged from own keys/items only (linear), by independent checks in weight order: props/items hold their kinds (`"3"` for `number`, `null` only where allowed; never waivable) > no undeclared key (`unknownProps` can waive) > every required prop present (`partial` can waive). A patch `{good:'true'}` → `{kind:'dog'; good:boolean}` over an earlier `{kind:'cat'; lives:number}`. Nested unions count as their leaf branches (`(A\|B)\|C` ≡ `A\|B\|C`). Ties: the branch the discriminator (over the leaves) names by the literal itself, then declared order (`{v:1,n:number} \| {v:'1',n:boolean}`: `{v:'1',n:'3'}` → `{v:1,n:3}`). No branch takes it → untouched. Non-union objects ignore literal props. |
| 3   | Objects: recurses into props for plain-object input (`@Query()` DTO case). Returns a new object — input never mutated. Arrays/tuples: per item.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 4   | Constraints (`@expect.*`) are NOT checked — coercion is representation-only; unparsable input returns unchanged for `Validator` to report.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

In Moost apps use `coercionPipe` from `@atscript/moost-validator` instead of calling this directly — see [moost-validator.md](moost-validator.md#coercion-rules-coercionpipe).

## `normalizeForType` — input normalizers

```ts
import { normalizeForType, typeHasNormalizers } from '@atscript/typescript/utils'

const input = normalizeForType(Signup, body) // @normalize.trim / lowercase / uppercase applied
Signup.validator().validate(input) // order: coerceForType → normalizeForType → validate
typeHasNormalizers(Signup) // true when normalizeForType can change a value of this type (cached, current across annotate())
// validated with options? pass the same ones: union branches are judged with them
const patch = normalizeForType(Patch, body, { partial: true })
Patch.validator({ partial: true }).validate(patch)
```

Applies `@normalize.*` ([annotations.md](annotations.md#normalize)). The validator never normalizes — every write path (HTTP pipe, DB write, form submit) must call this before `validate()`.

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Pure: returns a normalized copy, never mutates input. Copy-on-change: nothing to change → the same object back; untouched sub-objects are shared; a type without normalizers returns the input at once. Never validates. Does not throw on ordinary input (a cyclic value overflows the stack, as in `Validator`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2   | Only strings change (trim → lowercase → uppercase). Non-strings, wrong-kind values, non-plain objects (`Date`, `Buffer`, class instances) and strings without normalizers are returned as they are. Unknown props kept (an own `__proto__` key stays an own key). An object whose literal prop holds another value is left as it is.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 3   | Walks object props + pattern props, arrays, tuples, intersections, unions. A union's own normalizers apply to its string branches (`@normalize.trim x?: string \| null`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4   | Unions normalize only when unambiguous: an object union with a discriminator uses the branch it names; otherwise every branch that can take the value must give the same result (a literal branch takes a string only if the normalized string equals the literal), if they differ, the branches whose own validator accepts their result decide: one agreed result is used, else the value is returned untouched. Branch validators take the 3rd arg `opts` (pass the options you validate with; default options when omitted; `unknownProps: 'strip'` judged as `'ignore'`; `partial: true` only for a union that is the value's own type; path-dependent options see paths from the union). `contact: Email \| Digits` with `' A@B.CO '` → `'a@b.co'` (only the `Email` result validates); `Email \| Code` where both results validate → untouched. Linear in the value's size (each object is normalized once per type, recursive unions included). |
| 5   | Works on deserialized types (`normalize.*` metadata survives `serializeAnnotatedType`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## `toStandardSchema` — Standard Schema for other libraries

```ts
import { toStandardSchema } from '@atscript/typescript/utils'

@Body({ schema: toStandardSchema(User) }) user: User      // NestJS 12 + StandardSchemaValidationPipe
t.procedure.input(toStandardSchema(User))                 // tRPC
validators: { onChange: toStandardSchema(User) }          // TanStack Form
toStandardSchema<typeof User, Partial<User>>(User, { partial: true }) // state the type yourself
```

- `toStandardSchema(type, opts?)` → `{ '~standard': { version: 1, vendor: 'atscript', validate } }` ([standardschema.dev](https://standardschema.dev), v1). `opts` = `TValidatorOptions`. Input and output type = `TAtscriptDataType<typeof T>`.
- `validate(value)` is synchronous: `normalizeForType` → validator → `{ value }` or `{ issues: [{ message, path }] }`. `path` = array of keys, list positions as numbers, keys with dots whole.
- NEVER changes the input: `unknownProps: 'strip'` returns a copy without the keys (unlike `Validator`, which deletes in place). Nothing to clean → `value` is the same object.
- Does not coerce (`'2'` for a number fails: query strings, paths) and fills in no `@meta.default`.
- One issue per top-level error: union `details`, `code` and `params` are not in the issues. Own texts: annotation messages or `opts.translate`.
- `~standard.jsonSchema` (`input` / `output`, targets `draft-07` and `draft-2020-12`, others throw) = the type's `toJsonSchema()`: only with the plugin option `jsonSchema: 'lazy' | 'bundle'` or `@emit.jsonSchema` on the type, else `undefined`; also `undefined` with `partial`, `replace`, `skipList`. `@nestjs/swagger` shows the fields from it. Its type is optional, so a library that requires it needs a cast (`as StandardSchemaWithJSON<User>` for the MCP SDK; in Moost use `@moostjs/event-mcp`).
- In Moost use `validatorPipe`, not this.

## `decimal` format

`decimal` values are **strings** at runtime, validated against a strict canonical shape — `^[+-]?\d+(\.\d+)?$` — never JS number coercion:

- Pass: `"0"`, `"0.000"`, `"-12.34"`, `"+5"`.
- Fail: `""`, `".5"`, `"5."`, `"1e3"`, `"1,000"`, `" 1.5 "`, `"NaN"`, `"Infinity"`, and any actual `number` (`123`).
- The validator never normalizes — trim whitespace, strip locale separators, and expand scientific notation **before** validating.
- Two distinct messages let you tell type bugs from bad input: `Expected string (decimal), got <kind>` (wrong runtime type) vs `Invalid decimal format: "<value>"` (string, but malformed).

Sample table: https://atscript.dev/plugin-development/validation-spec#decimal-format-check

## `long` format

`long` values are **strings** holding a signed 64-bit integer; strict canonical text only (`isLongText` from `@atscript/typescript/utils` is the same rule):

- Pass: `"0"`, `"-1"`, `"9223372036854775807"`, `"-9223372036854775808"`.
- Fail: `"9223372036854775808"`, `"-9223372036854775809"`, `"+5"`, `"007"`, `"-0"`, `"1.5"`, `""`, and any `number` / `bigint`.
- Codes: `TYPE_LONG` (`Expected string (long), got <kind>`) vs `LONG_FORMAT` (`Invalid long: "<value>" (…)`, also out of range).
- JSON Schema: `{ type: 'string', pattern: '^(?:0|-?[1-9]\d{0,18})$' }` — the int64 range is a documented schema/validator difference.

Sample table: https://atscript.dev/plugin-development/validation-spec#long-format-check

## JSON Schema

### `buildJsonSchema(annotatedType, opts?)`

Options (`TJsonSchemaOptions`): `annotations` (default `true`: `@meta.description` → `description`, `@meta.label` → `title`; `@meta.default` → `default` of the field, parsed (`'20'` on a number → `20`; not written when it is no value of the field; nothing fills it in; `OPENAI_STRICT`: in words, `If left out: 20.`); a field's own description beside a `$ref` goes into `{ allOf: [{ $ref }], description }`, an inherited one stays on the `$defs` entry; an optional field keeps them beside its `anyOf: [T, null]`; `@ui.literalLabel 'v', 'Label', 'Text.'` (UI plugin) → a line `v: Label. Text.` at the end of `description`, only for values with a description; field entry over type entry, per value and per key), `describe` (runtime only: `(type) => string | undefined`, e.g. `type => type.metadata.get('shop.ask')` — a text of an app's own annotation that forms do not show; called for root, fields, list items, union members; a line after `@meta.description`, before the value lines; works with `annotations: false` and `strict`; own text per use beside a `$ref`), `enums` (default `true`: a union of literals, also with `null` → `{ type, enum }`, e.g. `{ type: ['string','null'], enum: ['x','y',null] }`; a member with other keywords keeps `anyOf`), `closed` (default `false`: `additionalProperties: false` on every object — then the schema accepts exactly what the validator accepts with its default `unknownProps: 'error'`; `@expect.unknownProps` on an object: `'ignore'` leaves it open, `'strip'` leaves it closed, `'error'` closes it without the option too). `optionalNull` (default `true`: an optional field also accepts `null`; `false`: it can only be left out, `null` just where the type names it — tool inputs; no effect with `strict`). `annotations: false, enums: false` = no title / description, literal unions as `anyOf` of `const`. `strict` (runtime only — not a plugin option): see [Strict LLM tool schemas](#strict-llm-tool-schemas-strict). The generated `toJsonSchema()` uses the plugin option `ts({ jsonSchemaOptions })` (lazy, bundle and `@emit.jsonSchema` alike, identical to `buildJsonSchema(type, jsonSchemaOptions)`).

Runtime type → JSON Schema. Accepts exactly what the validator accepts with `unknownProps: 'ignore'`: optional props also accept `null` (`type: [T, 'null']` / `anyOf: [T, {type:'null'}]`, not with `@meta.required`), tuples get `minItems`/`maxItems`, `decimal` / `long` a pattern (a long's int64 range not expressible), `never` is `{ not: {} }`, `@meta.required` strings `pattern: '\\S'` (booleans `const: true`), `@expect.array.uniqueItems` → `uniqueItems: true`, pattern props → `patternProperties` (excluding declared names). Documented differences: uniqueness by `@expect.array.key` props (no `uniqueItems`), a key matching several pattern props (validator: any; schema: all). Named nested object types (with an `id`) are extracted into `$defs` + `$ref`; types without an `id` held in several places or recursive go to `$defs` too, one entry per distinct schema (a recursive merge used at several places: one entry). The root is **not** extracted — the returned object is the schema itself (e.g. `{ type: 'object', properties, $defs? }`). No `$schema` field. Discriminated unions detected when members share a literal-valued property.

```ts
import { buildJsonSchema } from '@atscript/typescript/utils'

const schema = buildJsonSchema(User)
// { type: 'object', properties: { … }, $defs?: { … } }
```

### Strict LLM tool schemas (`strict`)

```ts
import {
  ANTHROPIC_STRICT,
  buildJsonSchema,
  dropOptionalNulls,
  OPENAI_STRICT,
} from '@atscript/typescript/utils'
import type { TStrictProfile } from '@atscript/typescript/utils'

// OpenAI `parameters` (Anthropic `input_schema`: { strict: ANTHROPIC_STRICT })
const parameters = buildJsonSchema(Ticket, { strict: OPENAI_STRICT })
// model output: drop OpenAI's null-for-omitted, then validate (the provider skips dropped constraints)
const args = dropOptionalNulls(Ticket, JSON.parse(toolCall.arguments))
Ticket.validator().validate(args)
```

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Builds `closed`, then keeps only the profile's allow-listed keywords; each dropped constraint is appended to `description` in plain words (`"Minimum 0."`, `\S` → `"Must not be blank."`). `oneOf`+`discriminator` → `anyOf`; a `$ref` with a field's title/description → the `$defs` entry inlined with them.                                                                                                                 |
| 2   | `OPENAI_STRICT`: every property `required`, optional ones (incl. `@meta.required`) made nullable; keeps patterns without lookaround / backreferences / `(?i:…)` / `(?m:…)` (first of several), numeric bounds, `minItems`/`maxItems`; recursion OK.                                                                                                                                                                            |
| 3   | `ANTHROPIC_STRICT`: optional stays optional; simple patterns only (also no `\b`, `\p{…}`, `{n,m}` > 100; several kept in `allOf`); `minItems` 0/1 only; drops numeric bounds, `maxItems`; recursion throws.                                                                                                                                                                                                                    |
| 4   | Both drop `minLength`/`maxLength`, `uniqueItems`, `@expect.minKeys`/`maxKeys`.                                                                                                                                                                                                                                                                                                                                                 |
| 5   | Throws (error names the field): non-object root, record / pattern props (use an array of key/value objects), tuple, `unknown` field, `never` field, intersection.                                                                                                                                                                                                                                                              |
| 6   | Under `OPENAI_STRICT` ALWAYS run `dropOptionalNulls(Type, value)` before validating: the validator rejects `null` on an optional `@meta.required` field. It drops a `null` only where the field is optional AND its type rejects `null` (`x?: string \| null` keeps it); unions follow the discriminator's branch, else a key drops only if every declaring branch agrees. Never mutates; same reference when nothing dropped. |
| 7   | Always re-validate model output with the atscript validator. Schema size limits of the providers are not checked.                                                                                                                                                                                                                                                                                                              |
| 8   | Own profile = a `TStrictProfile`; spread a preset: `{ ...OPENAI_STRICT, keywords: { ...OPENAI_STRICT.keywords, uniqueItems: true } }`. Fields: `name` (in errors), `keywords` (allow-list: keyword → `true` or a value check), `requireAll`, `collapseAllOf`, `describeDropped`, `allowRecursion`, `objectRoot`.                                                                                                               |

### `fromJsonSchema(schema)`

Reverse. For OpenAPI / JSON-Schema-first interop. `description` / `title` → `@meta.description` / `@meta.label`; `enum` → union of literals; `uniqueItems`, `minProperties`/`maxProperties` (beside `anyOf`/`oneOf` too) and recursive `$ref`s are kept; a `$ref` leading back to itself with no object/array between, or out of the schema (`#/components/…`), throws. Not read, without a warning: `format`, `multipleOf`, `not`, `if`, `default`, `prefixItems`, `nullable`, `additionalProperties`; a schema without `type` accepts EVERY value. For JSON Schema's own handling of unknown keys validate with `unknownProps: 'ignore'`.

```ts
const annotatedType = fromJsonSchema(mySchema)
```

### `mergeJsonSchemas(types, opts?)`

`opts`: the `buildJsonSchema` options, for every schema. Combines types into `{ schemas: Record<id, schema>, $defs: Record<id, schema> }` — every type must have an `id`. Useful for a single OpenAPI doc covering many models. Equal definitions (references compared too) are shared; a different one asking for a taken name (two `Address` types from different files) becomes `Address_1`, references renamed.

```ts
const { schemas, $defs } = mergeJsonSchemas([User, Project, Team])
```

### `detectDiscriminator(items)`

Detects the discriminator property of a union: every variant must be an object carrying the same literal-valued property with a distinct value. Returns `TUnionDiscriminator | null` (`null` when no qualifying property exists or more than one does — ambiguous). Used internally by `buildJsonSchema`; exposed for consumers (e.g. form layers) that need a fast-path for tagged unions instead of brute-forcing every variant's validator.

```ts
import { detectDiscriminator } from '@atscript/typescript/utils'
import type { TUnionDiscriminator } from '@atscript/typescript/utils'

// MediaSource = { kind: 'url', url: string } | { kind: 'upload', file: Blob }
const disc = detectDiscriminator((MediaSource.type as any).items)
// → { propertyName: 'kind', indexMapping: { url: 0, upload: 1 } }
const idx = disc?.indexMapping[value[disc.propertyName]] // O(1) variant lookup
```

## Validator plugins

Custom rules via `plugins: TValidatorPlugin[]`. A plugin is a **function** — not an object — called per visited node. Returns `boolean | undefined`: `true`/`false` = pass/fail, `undefined` = no opinion.

```ts
type TValidatorPlugin = (
  ctx: TValidatorPluginContext,
  def: TAtscriptAnnotatedType,
  value: any
) => boolean | undefined
```

```ts
import type { TValidatorPlugin } from '@atscript/typescript/utils'

const customRule: TValidatorPlugin = (ctx, def, value) => {
  const tag = def.metadata.get('business.rule')
  if (!tag) return
  if (!passes(value, tag)) {
    ctx.error('Failed business rule: ' + tag)
    return false
  }
  return true
}

const validator = User.validator({ plugins: [customRule] })
validator.validate(data, true)
```

Plugin receives:

- `ctx` — `TValidatorPluginContext` with `ctx.error(message, path?, details?)`, `ctx.path`, `ctx.opts`, `ctx.validateAnnotatedType` (with `'strip'`, a call returning `false` strips nothing — trying alternatives `a || b` strips what the union `a | b` would), `ctx.root` (the type the validator was created for — same on every node, before `replace`), `ctx.context` (user-supplied via `validate(value, safe, context)`).
- `def` — current `TAtscriptAnnotatedType`.
- `value` — actual value at this location: any type (plugins run before the type check), `undefined` for a missing required field. Not called for an omitted / `null` optional field.

With several plugins the first `true` / `false` decides; `true` accepts the value with everything inside it.

**Synchronous only** — no `Promise` support. Long-running checks (DB, HTTP) must happen outside `validate()`.

Inside plugins, rely on global `AtscriptMetadata` for typed `metadata.get(...)` — never cast to `any`. See [codegen.md](codegen.md#atscriptdts).

## See also

- [runtime.md](runtime.md) — the type tree.
- [annotations.md](annotations.md) — `@expect.*` constraints.
- [moost-validator.md](moost-validator.md) — Moost HTTP integration.
