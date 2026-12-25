# Atscript, Zod and class-validator

All three check data at runtime and give you a TypeScript type for it. They differ in where the model lives:

| | The model is | The TypeScript type |
|---|---|---|
| **Atscript** | a type in an `.as` file, compiled by your build | is the model |
| **Zod** | a value that you build with function calls | is inferred from it: `z.infer<typeof User>` |
| **class-validator** | a class with decorators | is the class |

Below, the same data is described with each of them. The Zod examples are for Zod 4.

## A simple object

::: code-group

```atscript [Atscript]
export interface User {
    @expect.minLength 2
    @expect.maxLength 50
    name: string

    email: string.email

    @expect.min 18
    age?: number.int
}
```

```ts [Zod]
import { z } from 'zod'

export const User = z.object({
  name: z.string().min(2).max(50),
  email: z.email(),
  age: z.int().min(18).optional(),
})

export type User = z.infer<typeof User>
```

```ts [class-validator]
import { IsEmail, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator'

export class User {
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  name!: string

  @IsEmail()
  email!: string

  @IsOptional()
  @IsInt()
  @Min(18)
  age?: number
}
```

:::

In Atscript, `name: string` is already checked. class-validator checks only what has a decorator, so it needs `@IsString()` beside the type.

## Nested objects and lists

::: code-group

```atscript [Atscript]
export interface Order {
    @expect.minLength 1
    lines: {
        product: string
        @expect.min 1
        quantity: number.int
    }[]

    address: {
        city: string
        @expect.pattern '^[0-9]{5}$'
        zip: string
    }
}
```

```ts [Zod]
import { z } from 'zod'

export const Order = z.object({
  lines: z.array(z.object({ product: z.string(), quantity: z.int().min(1) })).min(1),
  address: z.object({ city: z.string(), zip: z.string().regex(/^[0-9]{5}$/) }),
})
```

```ts [class-validator]
import 'reflect-metadata'
import { Type } from 'class-transformer'
import { ArrayMinSize, IsArray, IsDefined, IsInt, IsString, Matches, Min, ValidateNested } from 'class-validator'

export class OrderLine {
  @IsString() product!: string
  @IsInt() @Min(1) quantity!: number
}

export class Address {
  @IsString() city!: string
  @Matches(/^[0-9]{5}$/) zip!: string
}

export class Order {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderLine)
  lines!: OrderLine[]

  @IsDefined()
  @ValidateNested()
  @Type(() => Address)
  address!: Address
}
```

:::

With class-validator, each nested object is a class of its own, and `class-transformer` turns plain JSON into instances before the check.

## One of several types

::: code-group

```atscript [Atscript]
interface Card {
    kind: 'card'
    number: string
}

interface Transfer {
    kind: 'transfer'
    iban: string
}

export type Payment = Card | Transfer
```

```ts [Zod]
import { z } from 'zod'

export const Payment = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('card'), number: z.string() }),
  z.object({ kind: z.literal('transfer'), iban: z.string() }),
])
```

```ts [class-validator]
import 'reflect-metadata'
import { Type } from 'class-transformer'
import { IsString, ValidateNested } from 'class-validator'

class PaymentBase {
  kind!: string
}

export class Card extends PaymentBase {
  @IsString() number!: string
}

export class Transfer extends PaymentBase {
  @IsString() iban!: string
}

export class Checkout {
  @ValidateNested()
  @Type(() => PaymentBase, {
    keepDiscriminatorProperty: true,
    discriminator: {
      property: 'kind',
      subTypes: [
        { value: Card, name: 'card' },
        { value: Transfer, name: 'transfer' },
      ],
    },
  })
  payment!: Card | Transfer
}
```

:::

class-validator has no decorator for a union. The choice between classes is made by `class-transformer`, and only for objects.

## What happens without options

The same data can pass in one library and fail in another:

| | Atscript | Zod | class-validator |
|---|---|---|---|
| Field that the model does not have | error | dropped from the result | ignored |
| … other settings | `unknownProps: 'strip'`, `'ignore'` | `z.strictObject()`, `z.looseObject()` | `whitelist`, `forbidNonWhitelisted` |
| `null` in an optional field | passes | error | passes with `@IsOptional()` |
| Result of the check | `true`, and your object is unchanged | a new object | a list of errors |
| Update with some of the fields | `partial: true` | `User.partial()` | `skipMissingProperties: true` |

The formats differ in details too. `string.isoDate` accepts a time zone such as `+02:00`, `z.iso.datetime()` only with `{ offset: true }`, and `@IsDateString()` accepts a date without a time.

## When to choose which

**Zod** is the better choice when

- you want no build step: a schema is plain TypeScript;
- the check should also change the data: `z.string().trim()`, `z.coerce.number()` and `.transform()` are part of the schema. Atscript has [separate functions](/packages/typescript/clean-input) for trimming and converting, and none for other changes;
- a rule must wait for something, such as a query. Zod has `parseAsync()`; an Atscript check is always synchronous;
- you use one of the [many libraries](https://zod.dev/ecosystem) that accept a Zod schema.

**class-validator** is the better choice when

- your app already works with classes, for example with the [validation of NestJS](https://docs.nestjs.com/techniques/validation);
- you need your own asynchronous rules on single fields.

**Atscript** is the better choice when

- the model is needed for more than validation: labels and hints for [forms](https://ui.atscript.dev/guide/what), [database tables](https://db.atscript.dev/guide/what), [JSON Schema](/packages/typescript/json-schema). Zod can hold such data with `.meta()`; in Atscript the compiler checks the annotations, and other tools read the same file;
- a model should read like a TypeScript type, also for people who do not know the library;
- server and client share one description, even if the server is written in [Java](https://java.atscript.dev/guide/).

## Performance

Atscript is faster than Zod's `safeParse()` and class-validator in most cases, not in all of them. The [Validation Benchmark](/packages/typescript/validation-benchmark) has the numbers and names the cases.

## Next steps

- [Quick Start](/packages/typescript/quick-start): your first model
- [Validate Data](/packages/typescript/validation): what a check can do
- [Why Atscript](/packages/typescript/why-atscript): the idea behind one model for everything
