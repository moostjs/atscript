# Validation in Moost

`@atscript/moost-validator` checks the arguments of your [Moost](https://moost.org/moost/what) handlers against `.as` models. The handler runs only with valid data, and a wrong request gets a status 400 with the list of errors.

Without it, `@Body() order: CreateOrder` is only a promise: TypeScript types are gone at runtime, and nobody checks what the client has sent.

```atscript
// src/create-order.as
export interface CreateOrder {
    @expect.minLength 2
    product: string

    @expect.min 1
    quantity: number.int
}
```

```ts
// src/orders.controller.ts
import { Body, Post } from '@moostjs/event-http'
import { Controller } from 'moost'
import { CreateOrder } from './create-order.as'

@Controller('orders')
export class OrdersController {
  @Post('')
  create(@Body() order: CreateOrder) {
    return { created: order.product } // order is valid here
  }
}
```

```ts
// src/main.ts
import { coercionPipe, validationErrorTransform, validatorPipe } from '@atscript/moost-validator'
import { MoostHttp } from '@moostjs/event-http'
import { Moost } from 'moost'
import { OrdersController } from './orders.controller'

const app = new Moost()
const http = app.adapter(new MoostHttp())
app.applyGlobalPipes(coercionPipe(), validatorPipe())
app.applyGlobalInterceptors(validationErrorTransform())
app.registerControllers(OrdersController)
await app.init()
await http.listen(3000)
```

::: tip Start on moost.org
[Validation](https://moost.org/validation/) in the Moost docs leads you through the installation and the build, and shows bodies, paths, queries and partial updates. The pages here cover what is special to this package.
:::

## What is in the package

| For the whole app | For one controller or handler | What it does |
|---|---|---|
| `coercionPipe(options?)` | `@UseCoercionPipe(options?)` | turns texts from the path and the query into numbers and booleans |
| `validatorPipe(options?)` | `@UseValidatorPipe(options?)` | cleans the value, then checks it |
| `dropNullsPipe(options?)` | `@Pipe(dropNullsPipe())` | removes the `null` that an AI assistant sends for a field it leaves out, see [Input of a tool](#drop-nulls) |
| `validationErrorTransform()` | `@UseValidationErrorTransform()` | turns a failed check into a status 400 |

- `validatorPipe()` accepts all [options of the validator](/packages/typescript/validation-reference#options), for example `unknownProps`.
- It checks only arguments whose type comes from an `.as` file. All others pass unchecked.
- An argument with `@Optional()` is not checked when it is missing or `null`. Any other value is, also the empty text of `?email=`.
- An argument that its decorator has checked already is left alone, for example `@WfInput()` in a [workflow step](https://ui.atscript.dev/workflows/form-input#ask-for-a-form). A [decorator of your own](https://moost.org/moost/custom-decorators#write-and-read-a-setting) says so with `getMoostMate().decorate('validated', true)`.
- [Pipes](https://moost.org/moost/pipes/) add up. `@UseValidatorPipe({ partial: true })` does not switch off a `validatorPipe()` of the whole app: both check the value. For options of one argument, use [`@ValidateWith()`](#validate-with).
- Without `validationErrorTransform()`, the client gets a 500 for wrong data.
- The package needs `@moostjs/event-http` even in an app without HTTP. There, use only the pipes.

## Input of a tool for AI assistants {#drop-nulls}

An assistant can call [methods of your app as tools](https://moost.org/mcp/). Some assistants send `null` for an optional field instead of leaving it out. The check allows it, but in `const { page = 1 } = input` a `null` stays `null`. `dropNullsPipe()` removes it:

```ts
import { dropNullsPipe, validatorPipe } from '@atscript/moost-validator'

app.applyGlobalPipes(dropNullsPipe(), validatorPipe())
```

- `page?: number` loses its `null`. `note?: string | null` keeps it, because your model names it.
- It works on `@McpInput()` only. In the body of a request, `null` can mean "clear this field". Other sources are possible with `dropNullsPipe({ sources: ['MCP_INPUT', 'BODY'] })`.

## Other options for one argument {#validate-with}

A request that changes something sends only the fields that change. The rules are those of the model, but every field may be missing. `@ValidateWith(options)` says so for one argument:

```ts
// src/orders.controller.ts
import { ValidateWith } from '@atscript/moost-validator'
import { Body, Param, Patch, Post } from '@moostjs/event-http'
import { Controller } from 'moost'
import { CreateOrder } from './create-order.as'

@Controller('orders')
export class OrdersController {
  @Post('')
  create(@Body() order: CreateOrder) {
    return { created: order.product }
  }

  @Patch(':id')
  change(@Param('id') id: string, @Body() @ValidateWith({ partial: true }) change: CreateOrder) {
    return { id, changed: Object.keys(change) }
  }
}
```

`PATCH /orders/7` with `{ "quantity": 3 }` now passes. `{ "quantity": 0 }` is still refused, and so is `POST /orders` without a `product`.

- It takes all [options of the validator](/packages/typescript/validation-reference#options). `partial: 'deep'` also lets fields of nested objects be missing.
- Your options are added to those of the pipe, and win over them. If the app uses `validatorPipe({ unknownProps: 'strip' })`, unknown fields are removed here too.
- Every `validatorPipe()` that checks the argument uses them. Without such a pipe, nothing is checked.
- Keep the model as the type of the argument. With `Partial<CreateOrder>` nothing is checked, because this type does not exist at runtime. So TypeScript does not warn you that a field of `change` may be missing: check it before you use it.

## A type for a single value

A model does not have to be an object. This checks one value wherever you use the type:

```atscript
// src/types.as
export type Email = string.email
```

```ts
// src/newsletter.controller.ts
import { Get, Query } from '@moostjs/event-http'
import { Controller } from 'moost'
import { Email } from './types.as'

@Controller('newsletter')
export class NewsletterController {
  @Get('status')
  status(@Query('email') email: Email) {
    return { email }
  }
}
```

If you compile with plain `tsc`, such a type is not checked: see [Coercion Pipe](/packages/moost-validator/coercion-pipe#what-your-build-must-keep).

## Normalized input

If the model has `@normalize.*` annotations, `validatorPipe()` applies them before the check, and your handler gets the clean value:

```atscript
export interface Subscribe {
    @normalize.trim
    @normalize.lowercase
    email: string.email

    @normalize.trim
    name: string.required
}
```

A body `{ "email": " Ann@Example.COM ", "name": " Ann " }` arrives as `{ email: 'ann@example.com', name: 'Ann' }`. The rules are in [Convert and Clean Input](/packages/typescript/clean-input#what-normalizefortype-changes).

## Pages

- [Coercion Pipe](/packages/moost-validator/coercion-pipe): which values are converted, and what your build must keep
- [Error Handling](/packages/moost-validator/error-handling): the answer that the client gets, and how to change it
