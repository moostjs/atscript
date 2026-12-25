# Coercion Pipe

Everything in a path and in a query is text. `coercionPipe()` turns it into the numbers and booleans that your handler expects, before `validatorPipe()` checks them.

```atscript
// src/types.as
@expect.int
@expect.min 0
export type Offset = number

export interface MessagesQuery {
    @expect.max 100
    limit?: number.int.positive

    unread?: boolean
}
```

```ts
// src/messages.controller.ts
import { Get, Query } from '@moostjs/event-http'
import { Controller, Param } from 'moost'
import { MessagesQuery, Offset } from './types.as'

@Controller('messages')
export class MessagesController {
  @Get('')
  list(@Query() query: MessagesQuery) {
    return query
  }

  @Get('from/:offset')
  from(@Param('offset') offset: Offset) {
    return { offset }
  }
}
```

```ts
app.applyGlobalPipes(coercionPipe(), validatorPipe())
app.applyGlobalInterceptors(validationErrorTransform())
```

| Request | Result |
|---|---|
| `GET /messages?limit=5&unread=true` | `{ limit: 5, unread: true }` |
| `GET /messages/from/42` | `{ offset: 42 }` |
| `GET /messages/from/abc` | status 400: `Expected number, got string` |
| `GET /messages/from/-1` | status 400: `Expected minimum 0, got -1` |

The pipe never refuses anything. A text that it cannot convert stays a text, and the check then reports it. Which texts become numbers and booleans is listed in [Convert and Clean Input](/packages/typescript/clean-input#what-coercefortype-converts).

For one controller or handler, use the decorator `@UseCoercionPipe()`.

## Which params are coerced

| Source | Decorator | Converted |
|---|---|---|
| `ROUTE` | `@Param('name')` | yes |
| `QUERY` | `@Query()` | yes |
| `QUERY_ITEM` | `@Query('name')` | yes |
| `BODY` | `@Body()` | no |

Options of commands are not converted: the command line gives you numbers and booleans [by its own rules](https://moost.org/cliapp/options#what-your-handler-receives).

A JSON body has real numbers, so `"42"` for `42` is a mistake of the client that you want to see. For a body from an HTML form, where all values are text, add the source. Your list replaces the default one:

```ts
app.applyGlobalPipes(
  coercionPipe({ sources: ['ROUTE', 'QUERY', 'QUERY_ITEM', 'BODY'] }),
  validatorPipe(),
)
```

## Plain types

`id: number`, `flag: boolean` and `since: Date` are converted without an `.as` type. They are not checked: for `/orders/abc`, a handler with `id: number` gets the text `'abc'`. Use a type like `Offset` when that matters.

## Lists in a query

A [list in a query](https://moost.org/webapp/request#query) needs a name with `[]`, in the address and in the model:

```atscript
export interface OrdersQuery {
    'ids[]'?: number[]
}
```

`?ids[]=1&ids[]=2` gives `{ 'ids[]': [1, 2] }`. Without the brackets, `?id=1` is a single text and not a list, and `?id=1&id=2` is refused with status 400.

## What your build must keep

Both pipes learn the type of an argument from metadata that the compiler writes. Two things can remove it, without an error message:

- **`import type { Offset }`**: nothing is left of the type at runtime, and the value is neither converted nor checked. Import it as a normal value. If your editor changes the import by itself, look for the setting `verbatimModuleSyntax`.
- **Plain `tsc`** writes `Number` for a type like `Offset`. The value is converted, but its rules are not checked. An `interface` such as `MessagesQuery` is not affected, so put the value into one. Vite, Rolldown and SWC keep both kinds.

## Next steps

- [Error Handling](/packages/moost-validator/error-handling): what the client gets for a wrong value
- [Validation](https://moost.org/validation/) on moost.org: the whole setup
