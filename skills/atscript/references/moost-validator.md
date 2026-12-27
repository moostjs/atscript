# Moost validator

`@atscript/moost-validator` wires the atscript `Validator` into [Moost](https://moost.org) so controller params typed with atscript interfaces (or primitive aliases — see [primitives.md](primitives.md#aliases-as-decorated-param-types)) are validated automatically. Works on every Moost adapter (HTTP, CLI, workflow, …); the validator pipe is adapter-agnostic.

## Install

```bash
npm install @atscript/moost-validator @atscript/typescript @atscript/core moost @moostjs/event-http
```

Peer deps: `moost`, `@moostjs/event-http` (required even in an app without HTTP), `@atscript/core`, `@atscript/typescript`.

## Four primitives

1. **`coercionPipe(opts?)`** — Moost pipe at `TPipePriority.TRANSFORM` (runs before VALIDATE). Coerces string-transport input toward the param's declared type: annotated types via `coerceForType` (`@atscript/typescript/utils`), plain `Number`/`Boolean`/`Date` design types via direct parsing. Never throws, never validates — unparsable input passes through for the validator to report.
2. **`validatorPipe(opts?)`** — Moost pipe at `TPipePriority.VALIDATE`. Per param, checks `isAnnotatedType(targetMeta.type)`; if yes, applies the type's `@normalize.*` normalizers (`normalizeForType(type, value, opts)` — union branches judged with the pipe's own options, every param source incl. `BODY`), validates the normalized value and **returns it** to the handler (a normalized copy; the same object when nothing changed; no coercion, no narrowing). Order with `coercionPipe`: coerce → normalize → validate. Otherwise passes through. Skips validation when the param is `@Optional()` and the value is `undefined` / `null`.
3. **`validationErrorTransform()`** — Moost interceptor for **HTTP**. Catches `ValidatorError` from the pipe; raises an `HttpError` carrying the raw `error.errors` array as the 400 payload. Without it wrong input is a 500. Leave it out in non-HTTP apps.
4. **`dropNullsPipe({ sources? })`** — Moost pipe at `TPipePriority.BEFORE_VALIDATE` for `@McpInput()` (default sources `['MCP_INPUT']`): `dropOptionalNulls` on the input of a tool (`page?: number` sent as `null` → left out; `string | null` keeps it). Not for bodies by default: `null` there can mean "clear".

## Global setup

`validatorPipe()` is the same pipe on every adapter. `validationErrorTransform()` is HTTP-only. Without any transform a CLI command prints the first problem and exits `1`; a workflow's `start()` / `resume()` rejects with the `ValidatorError`.

### HTTP

```ts
import { coercionPipe, validatorPipe, validationErrorTransform } from '@atscript/moost-validator'
import { MoostHttp } from '@moostjs/event-http'
import { Moost } from 'moost'

const app = new Moost()
app.applyGlobalPipes(coercionPipe(), validatorPipe())
app.applyGlobalInterceptors(validationErrorTransform())

app.adapter(new MoostHttp())
await app.init()
await app.listen(3000)
```

Every method coerces route/query strings, then validates every atscript-typed param; every `ValidatorError` → 400.

## Coercion rules (`coercionPipe`)

Enables `@Param('offset') offset: KafkaOffset` where `KafkaOffset` is `@expect.int @expect.min 0 → number` — no manual `Number.parseInt`.

| #   | Rule                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Gates on `paramSource`, not value shape. Default sources: `ROUTE` (`@Param`), `QUERY` (`@Query()`), `QUERY_ITEM` (`@Query('x')`). `BODY` excluded — coercing JSON bodies silently loosens the API.                                                                                                                                                                                               |
| 2   | `coercionPipe({ sources: [...] })` **replaces** the default list (add `'BODY'` explicitly to opt in). Params with no `paramSource` (DI injections) are never touched.                                                                                                                                                                                                                            |
| 3   | number ← trimmed non-empty string via `Number()`, finite only. boolean ← `"true"/"1"/"false"/"0"`. string/decimal/long never changed. Unions: a scalar goes to the first member that takes it, an object to the best fit ([validation.md](validation.md#coercefortype--string-transport-coercion) rule 2). Objects (`@Query()` DTOs): recurse into props, input never mutated. Arrays: per item. |
| 4   | Coercion converts representation only — constraints (`@expect.*`) remain `validatorPipe`'s job. Unparsable input passes through unchanged so the validator reports the proper error.                                                                                                                                                                                                             |
| 5   | Adoption order: `coercionPipe()` globally is safe anywhere (never rejects); adding `validatorPipe()` globally to an existing app is behavior-tightening (newly enforces every annotated param) — roll it out per-controller or behind a smoke test.                                                                                                                                              |
| 6   | Use **value imports** for `.as` types in handler signatures — `import type` erases the runtime class and silently disables both pipes (watch `verbatimModuleSyntax`).                                                                                                                                                                                                                            |
| 7   | tsc `emitDecoratorMetadata` collapses scalar aliases to `Number` — coercion still works (design-type fallback), constraints don't validate. Portable fix: group params into an `.as` interface DTO (`@Query()`); interfaces survive tsc. Bundler builds (Vite/rolldown, swc) preserve alias identity — both work.                                                                                |

`@UseCoercionPipe(opts?)` — per controller/method sugar, like `@UseValidatorPipe`.

### CLI: all errors in a format of your own

```ts
import { validatorPipe } from '@atscript/moost-validator'
import { ValidatorError } from '@atscript/typescript/utils'
import { CliApp } from '@moostjs/event-cli'
import { defineErrorInterceptor } from 'moost'

const cliErrorTransform = () =>
  defineErrorInterceptor((err, reply) => {
    if (err instanceof ValidatorError) {
      const msg = err.errors.map(e => (e.path ? `${e.path}: ${e.message}` : e.message)).join('\n')
      reply(new Error(msg))
    }
  })

const app = new CliApp()
app.applyGlobalPipes(validatorPipe())
app.applyGlobalInterceptors(cliErrorTransform())
app.controllers(DeployController).start()
```

`reply(new Error(…))` (HTTP: `HttpError`) replaces the error: the command still fails with exit `1`. `reply('text')` makes it a normal result: printed, exit `0`.

## Per-handler decorators

- `@UseValidatorPipe(opts?)` — apply `validatorPipe(opts)` to a controller / method / param.
- `@ValidateWith(opts)` — options for ONE param, added to the pipe's ([below](#options-for-one-param-validatewith)).
- `@UseValidationErrorTransform()` — apply the error interceptor to a single handler.

```ts
import { UseValidatorPipe } from '@atscript/moost-validator'
import { Post, Body } from '@moostjs/event-http'
import { Controller } from 'moost'

import { User } from './models/user.as'

@Controller('users')
@UseValidatorPipe({ unknownProps: 'strip' })
export class UsersController {
  @Post('')
  create(@Body() user: User) {
    // `user` is validated (and stripped in-place when unknownProps: 'strip') before this line
  }
}
```

## Pipe options

Same [`ValidatorOptions`](validation.md) as `Validator`:

```ts
validatorPipe({
  partial: 'deep',
  unknownProps: 'strip',
  errorLimit: 10,
  plugins: [myCustomPlugin],
})
```

Pipes add up: `@UseValidatorPipe({ partial: true })` does NOT relax a global `validatorPipe()` — both check the value. Options for one param → `@ValidateWith`.

## Options for one param (`@ValidateWith`)

```ts
import { ValidateWith } from '@atscript/moost-validator'

@Patch(':id')
change(@Param('id') id: string, @Body() @ValidateWith({ partial: true }) change: Partner) {}
```

- The param's options are merged over the options of every `validatorPipe` that checks it (global, controller, handler); the param's win per option. Normalizers use them too.
- Checks nothing by itself: needs a `validatorPipe` somewhere. Decorator order is free. Other params and handlers of the same type keep the pipe's options.
- Type the param with the model, not `Partial<Model>` (erased at runtime → not validated); treat fields as possibly missing in the handler.
- Metadata: `validateWith` on the param (type `TValidateWithMeta`).

## Error shape

The `HttpError(400)` body carries the raw `ValidatorError.errors` array under `errors` (same envelope as `@atscript/moost-db`); `message` = first error as `path: message` (root error: just `message`) = `ValidatorError.message`:

```json
{
  "statusCode": 400,
  "message": "email: Invalid email format.",
  "error": "Bad Request",
  "errors": [
    { "path": "email", "message": "Invalid email format.", "code": "EMAIL", "params": {} },
    {
      "path": "age",
      "message": "Too young",
      "code": "MIN",
      "params": { "min": 18, "actual": 3 },
      "custom": true
    }
  ]
}
```

Clients branch on `code` / `params`, never on `message` (custom or translated text). Codes table + `localizeErrors`: [validation.md](validation.md#error-codes--translation). A `moost` translator (`setTranslator()`) translates the body per request: [i18n.md](i18n.md). Want another shape? Write a thin post-interceptor.

Interceptor does **not** swallow other errors — only `ValidatorError` is converted; everything else propagates.

## Custom plugins

Pass `TValidatorPlugin` via `validatorPipe({ plugins: [...] })`. See [validation.md](validation.md#validator-plugins).

Validators are **synchronous** — plugins return `boolean | undefined`, not `Promise`. Long-running checks (DB, HTTP) must live in a separate interceptor or the handler body, not a validator plugin.

## Optional params

`@Optional()` params (typical for `@CliOption()` flags, optional `@Query()` strings) skip validation when the value is `undefined` / `null`. A required `WikiName` parameter on a CLI flag declared as `@CliOption('wiki') @Optional() wiki: WikiName` works as expected — no manual wrapper needed. Validation still runs when a value **is** provided.

## Params checked by their decorator

`validatorPipe` skips a param whose metadata has `validated: true` (set by `@WfInput()` of `@atscript/moost-wf`). A custom param decorator that validates by itself: `getMoostMate().decorate('validated', true)`.

## See also

- [validation.md](validation.md) — `Validator`, `ValidatorError`, options.
- [runtime.md](runtime.md) — how the pipe recognizes atscript-typed params.
- Moost: https://moost.org.
