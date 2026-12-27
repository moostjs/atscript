# Use a Model in Other Libraries

Many libraries check data with a schema of your choice: NestJS, tRPC, TanStack Form and others. They accept every schema that follows [Standard Schema](https://standardschema.dev), a small common interface. `toStandardSchema()` makes such a schema from your model, so you do not write the same rules a second time.

```atscript
// src/create-order.as
export interface OrderLine {
    product: string

    @expect.min 1
    quantity: number.int
}

export interface CreateOrder {
    @normalize.trim
    @expect.minLength 2
    customer: string

    lines: OrderLine[]
}
```

```ts
// src/check-order.ts
import { toStandardSchema } from '@atscript/typescript/utils'
import { CreateOrder } from './create-order.as'

const schema = toStandardSchema(CreateOrder)

schema['~standard'].validate({ customer: ' Ann ', lines: [] })
// { value: { customer: 'Ann', lines: [] } }

schema['~standard'].validate({ customer: 'Ann', lines: [{ product: 'Tea', quantity: 0 }] })
// { issues: [{ message: 'Expected minimum 1, got 0', path: ['lines', 0, 'quantity'] }] }
```

You rarely call `validate` yourself: you give the schema to the library. TypeScript knows the type of the data from the model.

In a [Moost](/packages/moost-validator/) app you do not need this function.

## NestJS

NestJS 12 takes a schema in `@Body()`, `@Query()` and `@Param()`. The `StandardSchemaValidationPipe` checks the data:

```ts
// src/main.ts
import 'reflect-metadata'
import { toStandardSchema } from '@atscript/typescript/utils'
import { Body, Controller, Module, Post, StandardSchemaValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { CreateOrder } from './create-order.as'

@Controller('orders')
class OrdersController {
  @Post()
  create(@Body({ schema: toStandardSchema(CreateOrder) }) order: CreateOrder) {
    return { created: order.customer }
  }
}

@Module({ controllers: [OrdersController] })
class AppModule {}

const app = await NestFactory.create(AppModule)
app.useGlobalPipes(new StandardSchemaValidationPipe())
await app.listen(3000)
```

A wrong request gets a status 400 with messages such as `lines.0.quantity: Expected minimum 1, got 0`.

### Show the fields in Swagger {#swagger}

The pages of `@nestjs/swagger` show the fields and their rules when your types have a [JSON Schema](/packages/typescript/json-schema#a-method-on-the-type). Turn it on for the project:

```ts
// atscript.config.ts
import { defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  rootDir: 'src',
  plugins: [ts({ jsonSchema: 'lazy' })],
})
```

Or write `@emit.jsonSchema` above a single type. Without it, the request is checked all the same, but the page shows a body without fields.

## tRPC

```ts
// src/router.ts
import { toStandardSchema } from '@atscript/typescript/utils'
import { initTRPC } from '@trpc/server'
import { CreateOrder } from './create-order.as'

const t = initTRPC.create()

export const appRouter = t.router({
  createOrder: t.procedure
    .input(toStandardSchema(CreateOrder))
    .mutation(({ input }) => ({ created: input.customer })), // input is a CreateOrder
})
```

A wrong call gets the error `BAD_REQUEST`.

## TanStack Form

```ts
// src/order-form.ts
import { toStandardSchema } from '@atscript/typescript/utils'
import { FormApi } from '@tanstack/form-core'
import { CreateOrder } from './create-order.as'

const defaultValues: CreateOrder = { customer: '', lines: [] }

export const form = new FormApi({
  defaultValues,
  validators: { onChange: toStandardSchema(CreateOrder) },
  onSubmit: ({ value }) => console.log(value),
})
```

`useForm()` of the React, Vue and other packages takes the same options. Each message appears at its field. The form keeps the text as the user typed it, so `value` is not trimmed.

## What the schema does

1. It applies `@normalize.*`, as [`normalizeForType()`](/packages/typescript/clean-input#what-normalizefortype-changes) does.
2. It checks the result with the [validator](/packages/typescript/validation) of the model.
3. It returns `{ value }` with the cleaned data, or `{ issues }` with a message and a path for each error.

Your data is never changed. If there is nothing to clean, `value` is the object you passed.

- **Texts are not converted.** `'2'` for a number is an error. This matters for a query string or a path.
- **Default values are not filled in.** `@meta.default` is for [new objects](/packages/typescript/create-data).
- **A union gives one issue** if it is not clear which type was meant. With a fixed field such as `kind: 'card'` you get the errors of that type.
- **It carries the JSON Schema of the type** for tools that make API documentation, if [the type has one](#swagger). The tool can ask for `draft-07` or `draft-2020-12`. With the options `partial`, `replace` and `skipList` it is left out, because it would describe other rules than the ones that are checked.

## Options

The second argument takes the [options of the validator](/packages/typescript/validation-reference):

```ts
toStandardSchema(CreateOrder, { unknownProps: 'strip', errorLimit: 100 })
```

`unknownProps: 'strip'` leaves the extra fields out of `value`. Your own object keeps them.

With `partial`, fields may be missing, but the type is still the full model. Name the right type yourself:

```ts
toStandardSchema<typeof CreateOrder, Partial<CreateOrder>>(CreateOrder, { partial: true })
```

## Next steps

- [Validation Rules](/packages/typescript/validation-rules): every rule you can put into a model
- [Errors and Messages](/packages/typescript/validation-errors): write your own texts
- [JSON Schema](/packages/typescript/json-schema): for tools that read a schema as data
