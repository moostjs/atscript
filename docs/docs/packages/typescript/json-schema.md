# JSON Schema

[JSON Schema](https://json-schema.org/) is a common format for describing JSON data. API documentation, form builders and language models can read it. `buildJsonSchema()` makes such a schema from a model:

```atscript
// src/product.as
export interface Product {
    @meta.label 'Name'
    @expect.minLength 3
    name: string

    @meta.description 'Price in euros'
    @expect.min 0
    price: number

    status: 'draft' | 'published'

    tags?: string[]
}
```

```ts
// src/schema.ts
import { buildJsonSchema } from '@atscript/typescript/utils'
import { Product } from './product.as'

export const schema = buildJsonSchema(Product)
```

```json
{
  "type": "object",
  "properties": {
    "name": { "type": "string", "minLength": 3, "title": "Name" },
    "price": { "type": "number", "minimum": 0, "description": "Price in euros" },
    "status": { "type": "string", "enum": ["draft", "published"] },
    "tags": { "type": ["array", "null"], "items": { "type": "string" } }
  },
  "required": ["name", "price", "status"]
}
```

`tags` may be `null` in the schema, because the validator also accepts `null` for an optional field. [JSON Schema Mapping](/packages/typescript/json-schema-reference) lists what becomes of each type and annotation.

## Options

`buildJsonSchema(Product, options)`:

| Option | Default | Meaning |
|---|---|---|
| `closed` | `false` | with `true`, every object gets `additionalProperties: false`, so unknown keys are refused. This is what the validator does by default. [`@expect.unknownProps`](/packages/typescript/json-schema-reference#unknown-fields) can change it for one object |
| `annotations` | `true` | `@meta.label` becomes `title`, `@meta.default` becomes `default`, and `@meta.description` becomes `description`, with a line for each [described value](/packages/typescript/json-schema-reference#described-values) |
| `describe` | none | a function that adds a text of your own to a `description`: see [Texts only for the model](/packages/typescript/json-schema-llm#describe) |
| `enums` | `true` | a union of literals becomes one `enum`. With `false` it is an `anyOf` with a `const` for each |
| `optionalNull` | `true` | an optional field also accepts `null`, as in the validator. With `false` it can only be left out. This is shorter and clearer for a language model that [calls your function](/packages/typescript/json-schema-llm) |
| `strict` | none | a schema for a language model: see [Schemas for LLM Tools](/packages/typescript/json-schema-llm) |

## A method on the type

If you prefer `Product.toJsonSchema()`, turn it on with the plugin option [`jsonSchema`](/packages/typescript/plugin-options#jsonschema). It also lets you make the schema during the build. The options for this method are in [`jsonSchemaOptions`](/packages/typescript/plugin-options#jsonschemaoptions).

### For one type only {#one-type}

Write `@emit.jsonSchema` above a type. Its schema is then made during the build, whatever the plugin option says:

```atscript
// src/status.as
@emit.jsonSchema
export interface Status {
    message: string
}
```

```ts
// src/status-schema.ts
import { Status } from './status.as'

Status.toJsonSchema().required // ['message']
```

It works for an `interface`, a `type` and an `annotate` block.

## Named types

An object type with a name is written once, under `$defs`, and every place that uses it refers to it. This is also how a type can contain itself.

```atscript
// src/payment.as
export interface Card {
    kind: 'card'
    last4: string
}

export interface Invoice {
    kind: 'invoice'
    dueInDays: number.int
}

export interface Order {
    @meta.description 'How the customer pays'
    payment: Card | Invoice

    @meta.description 'Paid before delivery'
    deposit: Card
}
```

`buildJsonSchema(Order)` gives, without the contents of `$defs`:

```json
{
  "type": "object",
  "properties": {
    "payment": {
      "oneOf": [{ "$ref": "#/$defs/Card" }, { "$ref": "#/$defs/Invoice" }],
      "discriminator": {
        "propertyName": "kind",
        "mapping": { "card": "#/$defs/Card", "invoice": "#/$defs/Invoice" }
      },
      "description": "How the customer pays"
    },
    "deposit": {
      "allOf": [{ "$ref": "#/$defs/Card" }],
      "description": "Paid before delivery"
    }
  },
  "required": ["payment", "deposit"]
}
```

- The model itself is not in `$defs`: it is the schema.
- Primitives, unions and lists with a name are written in place.
- A description of the field stands beside the reference, and the one of the type stays in `$defs`.

## Unions of objects

If all members of a union are objects, and exactly one field has a different literal in each of them, like `kind` above, the schema says `oneOf` with a `discriminator`. Tools that read OpenAPI can then choose the right member. Every other union becomes `anyOf`, also `Card | Invoice | null`.

Give the members names, as in the example. Then `mapping` refers to their entries in `$defs`.

Your own code can ask for this field with `detectDiscriminator()`:

```ts
// src/discriminator.ts
import { detectDiscriminator } from '@atscript/typescript/utils'
import { Order } from './payment.as'

const payment = Order.type.props.get('payment')!
if (payment.type.kind === 'union') {
  const found = detectDiscriminator(payment.type.items)
  // { propertyName: 'kind', indexMapping: { card: 0, invoice: 1 } }
}
```

`indexMapping` leads from the value to the position in `items`. Without such a field the result is `null`.

## Check data with the schema

In TypeScript, use the [validator](/packages/typescript/validation) of the model and not the schema: its messages are better, and it knows rules that JSON Schema does not have. If you do use [Ajv](https://ajv.js.org), create it with `new Ajv({ strict: false })`. Otherwise it stops at the word `discriminator`, which comes from OpenAPI.

## Names for types built in code

Types from `.as` files have their name. For one that you build with `defineAnnotatedType()`, set it with `id()`, and take the type from `$type`:

```ts
// src/built.ts
import { buildJsonSchema, defineAnnotatedType } from '@atscript/typescript/utils'

const text = defineAnnotatedType().designType('string').$type
const address = defineAnnotatedType('object').prop('city', text).id('Address').$type
const order = defineAnnotatedType('object').prop('shipTo', address).$type

buildJsonSchema(order).properties.shipTo // { $ref: '#/$defs/Address' }
```

## Strict LLM tool schemas

See [Schemas for LLM Tools](/packages/typescript/json-schema-llm).

## Next steps

- [Schemas for LLM Tools](/packages/typescript/json-schema-llm): the strict formats of OpenAI and Anthropic
- [Read and Merge Schemas](/packages/typescript/json-schema-import): types from a foreign schema, several models in one OpenAPI document
- [JSON Schema Mapping](/packages/typescript/json-schema-reference): the complete tables
