# Error Handling

`validatorPipe()` throws a `ValidatorError` when the data is wrong. `validationErrorTransform()` turns it into a status 400 with a list of all errors, so that a client can show each one at its field.

```ts
app.applyGlobalPipes(validatorPipe())
app.applyGlobalInterceptors(validationErrorTransform())
```

For one controller or handler, use the decorator `@UseValidationErrorTransform()`.

## The answer

```json
{
  "message": "customer: Expected minimum length of 2 characters, got 1 characters",
  "statusCode": 400,
  "errors": [
    {
      "path": "customer",
      "message": "Expected minimum length of 2 characters, got 1 characters",
      "code": "MIN_LENGTH",
      "params": { "min": 2, "actual": 1 }
    }
  ],
  "error": "Bad Request"
}
```

- `message` is the first error, with its path.
- `errors` has all errors, at most 10 unless you set `errorLimit`. The fields are explained in [Errors and Messages](/packages/typescript/validation-errors#what-an-error-contains).
- The database controllers of `@atscript/moost-db` [answer in the same form](https://db.atscript.dev/http/errors).

With translations registered in Moost, all messages are in the language of the request; `code` and `params` stay the same. See [Error messages](https://moost.org/moost/i18n#error-messages) in the Moost docs.

The transform also catches a `ValidatorError` from your own code, for example from `Order.validator().validate(data)` in a service.

## Your own form of the answer

Use an [interceptor of your own](https://moost.org/moost/interceptor-hooks#give-all-errors-one-format) instead of `validationErrorTransform()`:

```ts
// src/validation-errors.ts
import { ValidatorError } from '@atscript/typescript/utils'
import { HttpError } from '@moostjs/event-http'
import { defineInterceptor, TInterceptorPriority } from 'moost'

export const validationErrors = () =>
  defineInterceptor(
    {
      error(error, reply) {
        if (error instanceof ValidatorError) {
          reply(
            new HttpError(422, {
              statusCode: 422,
              message: 'Please check your input',
              fields: error.errors.map(({ path, code }) => ({ path, code })),
            }),
          )
        }
      },
    },
    TInterceptorPriority.CATCH_ERROR,
  )
```

```ts
app.applyGlobalInterceptors(validationErrors())
```

A request with a wrong `customer` now gets status 422 and `"fields": [{ "path": "customer", "code": "MIN_LENGTH" }]`.

## Commands, workflows and WebSockets

`validationErrorTransform()` makes an HTTP answer, so leave it out elsewhere. What happens to the `ValidatorError` in a command or a workflow is described [on moost.org](https://moost.org/validation/#commands-and-workflows). For another format, write an interceptor as above, and pass your own value to `reply()`.

## Next steps

- [Errors and Messages](/packages/typescript/validation-errors): your own texts in the model
- [Interceptors](https://moost.org/moost/interceptors) on moost.org: what they are, and in which order they run
