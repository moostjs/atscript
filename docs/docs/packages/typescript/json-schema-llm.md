# Schemas for LLM Tools

A language model can fill in the arguments of a tool, or answer in JSON. With their strict modes, OpenAI and Anthropic promise that this JSON has the form of your schema, but they accept only a part of JSON Schema. The option `strict` makes a schema that they accept.

```atscript
// src/ticket.as
export interface Ticket {
    @meta.description 'One sentence that says what is wrong'
    @expect.maxLength 120
    title: string

    @expect.min 1
    @expect.max 5
    priority: number.int

    area: 'billing' | 'delivery' | 'other'

    orderId?: string
}
```

```ts
// src/tools.ts
import { ANTHROPIC_STRICT, buildJsonSchema, OPENAI_STRICT } from '@atscript/typescript/utils'
import { Ticket } from './ticket.as'

export const openaiTool = {
  type: 'function',
  name: 'create_ticket',
  description: 'Creates a support ticket',
  strict: true,
  parameters: buildJsonSchema(Ticket, { strict: OPENAI_STRICT }),
}

export const anthropicTool = {
  name: 'create_ticket',
  description: 'Creates a support ticket',
  strict: true,
  input_schema: buildJsonSchema(Ticket, { strict: ANTHROPIC_STRICT }),
}
```

`@meta.description` matters here: the model reads it to understand what belongs in a field. For a union of literals, you can also [describe each value](/packages/typescript/json-schema-reference#described-values).

## Texts only for the model {#describe}

`@meta.description` is also shown to people, for example in a form. For a hint that only the language model should read, [declare an annotation of your own](/packages/typescript/custom-annotations):

```ts
// atscript.config.ts
import { AnnotationSpec, defineConfig } from '@atscript/core'
import ts from '@atscript/typescript'

export default defineConfig({
  plugins: [ts()],
  annotations: {
    shop: {
      ask: new AnnotationSpec({
        description: 'A hint for the language model',
        argument: { name: 'text', type: 'string' },
      }),
    },
  },
})
```

```atscript
// src/return.as
export interface Return {
    @meta.description 'Why the customer sends it back'
    @shop.ask 'Use the words of the customer.'
    reason: string

    @shop.ask 'Ask for it if you do not know it. Never guess.'
    orderId: string
}
```

The option `describe` puts it into the schema. The function gets a type and returns its text, or `undefined`:

```ts
// src/return-tool.ts
import { ANTHROPIC_STRICT, buildJsonSchema } from '@atscript/typescript/utils'
import { Return } from './return.as'

export const schema = buildJsonSchema(Return, {
  strict: ANTHROPIC_STRICT,
  describe: type => type.metadata.get('shop.ask'),
})

schema.properties.reason.description
// 'Why the customer sends it back\nUse the words of the customer.'
```

- The text is a line of its own, after `@meta.description` and before the [described values](/packages/typescript/json-schema-reference#described-values). With `annotations: false` it stands alone.
- The function is called for the model itself, for each field, and for each type inside a list or a union.
- `metadata` has the annotations of the field together with those of its type, and the field wins. So two fields of the same type can have different texts.
- TypeScript knows the type of `shop.ask` from the file `atscript.d.ts`. Run `npx asc -f dts` after you have declared it.

## Check the answer

A strict schema cannot contain all your rules. So always validate what comes back:

```ts
// src/read-ticket.ts
import { dropOptionalNulls } from '@atscript/typescript/utils'
import { Ticket } from './ticket.as'

export function readTicket(json: string) {
  const data: unknown = dropOptionalNulls(Ticket, JSON.parse(json))
  Ticket.validator().validate(data) // throws a ValidatorError if a rule is broken
  return data as Ticket
}

readTicket('{"title":"Late parcel","priority":2,"area":"delivery","orderId":null}')
// { title: 'Late parcel', priority: 2, area: 'delivery' }
```

`dropOptionalNulls()` is for OpenAI. There every field must be present, so the model sends `null` for an optional field that it wants to leave out. The function removes such a `null`:

| Field | `null` |
|---|---|
| `orderId?: string` | removed |
| `note?: string \| null` | stays, because here `null` is a value of its own |
| a field inside a union of objects | the rule of the member that a [field such as `kind`](/packages/typescript/json-schema#unions-of-objects) names. Without one, removed only if every member that has the field would allow it |
| a required field | stays, and the validator decides |

It does not change the object that you pass in. Without the function, the validator refuses `null` for an optional field with `@meta.required`.

## What the presets change

Both presets refuse unknown keys and write unions as `anyOf`. The rest depends on the provider:

| In the model | `OPENAI_STRICT` | `ANTHROPIC_STRICT` |
|---|---|---|
| optional field | required, may be `null` | stays optional |
| `@expect.min`, `@expect.max` and the exclusive forms | kept | dropped |
| length of a text | dropped | dropped |
| length of a list | kept | only a minimum of 0 or 1 is kept |
| `@expect.pattern` | kept, unless it uses lookaround, backreferences or the flag `m`. For the flag `i`, see [Flags](/packages/typescript/json-schema-reference#flags) | the same, and also without `\b`, `\B`, `\p{…}` and counts above 100 |
| several patterns on one field | the first is kept | all are kept |
| `@expect.array.uniqueItems`, `@expect.minKeys`, `@expect.maxKeys` | dropped | dropped |
| `@meta.default` | in words: `If left out: 20.` | kept |
| a type that contains itself | works | error |

A dropped rule is added to the description in words, so that the model still knows it. `title` above gets the description `One sentence that says what is wrong`, followed by `At most 120 characters.`

## Models that do not work

These cause an error that names the field:

| In the model | Do this instead |
|---|---|
| dynamic keys: `[*]: string` | a list of objects with `key` and `value` |
| a tuple: `[string, number]` | an object |
| `unknown` | a type that says what you expect |
| a model that is not an object, such as a list or a union | an object with one field for it |
| an [intersection](/packages/typescript/combine-types) that could not be merged into one type | one type |
| `never`, where [two types do not fit together](/packages/typescript/merge-rules) | types that have a value in common |
| a type that contains itself, with `ANTHROPIC_STRICT` | a flat list, in which each item names its parent |

The providers also limit the size and depth of a schema. `buildJsonSchema()` does not check this. See the rules of [OpenAI](https://developers.openai.com/api/docs/guides/structured-outputs) and [Anthropic](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules).

## A profile of your own

For another provider, or if the rules have changed, start from a preset. This one also keeps `uniqueItems`:

```ts
// src/profile.ts
import { OPENAI_STRICT, type TStrictProfile } from '@atscript/typescript/utils'

export const MY_STRICT: TStrictProfile = {
  ...OPENAI_STRICT,
  name: 'my-provider',
  keywords: { ...OPENAI_STRICT.keywords, uniqueItems: true },
}
```

| Property | Meaning |
|---|---|
| `name` | stands in error messages |
| `keywords` | the keywords that the provider accepts. The value is `true`, or a function that gets the value of the keyword and returns whether to keep it |
| `requireAll` | makes every field required, and optional ones nullable |
| `collapseAllOf` | writes a named type directly into the field if the field has a description of its own |
| `describeDropped` | puts dropped rules into the description |
| `allowRecursion` | allows a type that contains itself |
| `objectRoot` | the model must be an object |

## Next steps

- [JSON Schema](/packages/typescript/json-schema): the other options
- [Errors and Messages](/packages/typescript/validation-errors): send the errors back to the model, so that it can try again
