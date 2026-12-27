# API

The exports of `@atscript/typescript`, by the task they belong to. The links lead to the pages that explain them.

| Import from | For |
|---|---|
| [`@atscript/typescript/utils`](#work-with-models) | your running code |
| [`@atscript/typescript`](#build) | the configuration file and build scripts. Do not import it in an app: it contains the compiler |
| [`@atscript/typescript/test-utils`](#tests) | tests |

In the signatures, `Node` stands for `TAtscriptAnnotatedType`: a model, a field, or any other part of a model. Names that start with `$`, and other exports that are not listed here, are for the generated code only and may change.

## The model itself {#work-with-models}

These are members of each generated type, such as `Order`:

| Member | |
|---|---|
| `Order.type`, `Order.metadata` | the [structure and the annotations](/packages/typescript/type-definitions) |
| `Order.validator(options?)` | a new [`Validator`](/packages/typescript/validation-reference) |
| `Order.toJsonSchema()` | a JSON Schema, if the option [`jsonSchema`](/packages/typescript/plugin-options#jsonschema) is on. Otherwise it throws |
| `Order.toExampleData?.()` | an example object, if the option [`exampleData`](/packages/typescript/plugin-options#exampledata) is on. Otherwise it is missing |

## Validate

| Export | |
|---|---|
| `class Validator` | `new Validator(node, options?)` is the same as `node.validator(options)`. See [Validator Reference](/packages/typescript/validation-reference) |
| `class CheckOnlyValidator` | a `Validator` that [never changes the data](/packages/typescript/validation#check-only) |
| `class ValidatorError` | what `validate()` throws, with the list `errors` |
| `localizeErrors(errors, translate): TError[]` | a new list with [translated messages](/packages/typescript/i18n#translate-validation-errors) |
| `messagesTranslator(messages)` | makes a `translate` function from a map |
| `formatValidatorMessage(text, params): string` | fills `{name}` placeholders |
| `VALIDATOR_MESSAGES` | the English message of each [error code](/packages/typescript/validation-reference#error-codes) |
| `VALIDATOR_ERROR_CODES` | the codes as an object: `VALIDATOR_ERROR_CODES.MIN_LENGTH` |
| `toStandardSchema(node, options?): TStandardSchema` | a [Standard Schema](/packages/typescript/standard-schema) for NestJS, tRPC, TanStack Form and other libraries. Types: `TStandardSchema`, `TStandardResult`, `TStandardIssue` |
| `invalidateCompiledValidators()` | makes [compiled validators](/packages/typescript/compiled-validators#changing-types-at-runtime) read their types again. `@atscript/typescript` exports it too |

Types: `TValidatorOptions`, `TError`, `TValidatorErrorCode`, `TValidatorTranslate`, and for [plugins](/packages/typescript/validator-plugins) `TValidatorPlugin`, `TValidatorPluginContext`, `TErrorInfo`.

## Convert and clean input

See [Convert and Clean Input](/packages/typescript/clean-input).

| Export | |
|---|---|
| `coerceForType(node, value): unknown` | turns texts into the numbers and booleans that the model wants |
| `coerceScalar(designType, value): unknown` | the same for a single value, if you have only the name of the type: `coerceScalar('number', '42')` gives `42` |
| `normalizeForType(node, value, options?)` | applies `@normalize.*`. `options` are those of the validator |
| `typeHasNormalizers(node): boolean` | whether a model has such annotations |
| `isLongText(text): boolean` | whether a text is a valid [`long`](/packages/typescript/exact-numbers) |

## Read and walk

| Export | |
|---|---|
| `flattenAnnotatedType(model, options?): Map<string, Node>` | [all fields as a flat list](/packages/typescript/walk-types#flattenannotatedtype). Type of the options: `TFlattenOptions` |
| `forAnnotatedType(node, handlers)` | [one function for each kind](/packages/typescript/walk-types#forannotatedtype) |
| `isAnnotatedType(value)` | whether a value is a `Node` |
| `isPhantomType(node)`, `isAnnotatedTypeOfPrimitive(node)` | [type guards](/packages/typescript/type-definitions#type-guards) |
| `isSameProp(a, b)`, `propBase(node)` | [compare fields](/plugin-development/runtime-metadata#comparing-fields) |

## Make data

| Export | |
|---|---|
| `createDataFromAnnotatedType(node, { mode }): unknown` | [default and example data](/packages/typescript/create-data). Types: `TCreateDataOptions`, `TValueResolver` |

## JSON Schema

| Export | |
|---|---|
| `buildJsonSchema(node, options?): TJsonSchema` | [a schema from a model](/packages/typescript/json-schema). Type of the options: `TJsonSchemaOptions` |
| `fromJsonSchema(schema): Node` | [a type from a schema](/packages/typescript/json-schema-import) |
| `mergeJsonSchemas(models, options?): { schemas, $defs }` | [several models with shared definitions](/packages/typescript/json-schema-import#merge-the-schemas-of-several-models) |
| `detectDiscriminator(items): TUnionDiscriminator \| null` | [the field that tells the members of a union apart](/packages/typescript/json-schema#unions-of-objects) |
| `OPENAI_STRICT`, `ANTHROPIC_STRICT` | [profiles for language models](/packages/typescript/json-schema-llm). Type: `TStrictProfile` |
| `dropOptionalNulls(node, value)` | [removes the `null`](/packages/typescript/json-schema-llm#check-the-answer) that a language model sends for an optional field |

## Send and translate types

| Export | |
|---|---|
| `serializeAnnotatedType(node, options?): TSerializedAnnotatedType` | [a type as JSON](/packages/typescript/serialization). Types: `TSerializeOptions`, `TProcessAnnotationContext` |
| `deserializeAnnotatedType(json): Node` | the way back |
| `SERIALIZE_VERSION` | the version of the format, `$v` in the JSON |
| `translateServed(json, t): { value, texts }` | [translates a serialized type](/packages/typescript/i18n#serving-a-translated-type) |
| `translateUserText(key, value, t)` | [translates one annotation](/packages/typescript/i18n#translate-labels) |
| `registerUserText(key, fields?)` | says that an annotation contains text for people. Only needed if your code writes metadata at runtime for an annotation that no `.as` file uses |

## Build types in code

Write your models in `.as` files. These functions are for tools that learn the fields only at runtime:

```ts
import { defineAnnotatedType } from '@atscript/typescript/utils'

const name = defineAnnotatedType()
  .designType('string')
  .tags('string')
  .annotate('expect.minLength', { length: 2 }).$type

const Person = defineAnnotatedType('object').prop('name', name).id('Person').$type

Person.validator().validate({ name: 'A' }, true) // false
```

`defineAnnotatedType(kind?)` takes `'object'`, `'array'`, `'union'`, `'intersection'` or `'tuple'`, and nothing for a primitive. The finished type is in `$type`. All methods return the builder:

| Method | For | |
|---|---|---|
| `designType(name)`, `value(literal)` | primitives | the basic type, and a fixed value |
| `prop(name, node)`, `propPattern(regex, node)` | objects | a field, dynamic keys |
| `of(node)` | lists | the type of the items |
| `item(node)` | unions, tuples, intersections | one more member |
| `annotate(name, value, asList?)` | all | an annotation. The value has the form that [`metadata.get()`](/packages/typescript/metadata-export#what-get-returns) returns. `true` as the third argument adds it to a list |
| `optional(value?)`, `id(name)`, `tags(...names)` | all | an optional field, a name, tags |
| `ref(node, path?)` | all | a reference to another type, or to one of its fields: `ref(Customer, ['id'])` |

`annotate(metadata, name, value, asList?)` is also a function of its own, for a type that exists already. Before you use it, read [Write at runtime](/plugin-development/runtime-metadata#writing-at-runtime).

## TypeScript types

| Type | |
|---|---|
| `TAtscriptAnnotatedType` | [a `Node`](/packages/typescript/type-definitions#the-annotated-type) |
| `TAtscriptDataType<typeof Order>` | the data of a model |
| `TAtscriptTypeDef`, `TAtscriptTypeObject`, `TAtscriptTypeArray`, `TAtscriptTypeComplex`, `TAtscriptTypeFinal` | what [`node.type`](/packages/typescript/type-definitions#kinds) can be |
| `TMetadataMap` | the `Map` in `node.metadata` |
| `FlatOf`, `OwnPropsOf`, `NavPropsOf`, `PrimaryKeyOf` | the [columns, relations and key of a database table](https://db.atscript.dev/api/generated-types) |
| `AtscriptRef`, `AtscriptQueryNode`, `AtscriptQueryComparison`, `AtscriptQueryFieldRef`, `AtscriptExprNode`, `AtscriptOrderItem` | values of annotations with [conditions and calculations](/plugin-development/annotation-arguments#query) |
| `decimal`, `long` | [global types](/packages/typescript/exact-numbers), without an import |

## `@atscript/typescript` {#build}

| Export | |
|---|---|
| `tsPlugin(options?)`, also the default export | [the TypeScript plugin](/packages/typescript/plugin-options). Type of the options: `TTsPluginOptions` |
| `withLoadCheck(run)` | runs a build and [checks that the generated code loads](/packages/typescript/library-builds#if-the-generated-code-fails-to-load) |

To compile models from a script, use `build()` of `@atscript/core`: see [Test a Plugin](/plugin-development/testing-plugins).

## `@atscript/typescript/test-utils` {#tests}

| Export | |
|---|---|
| `prepareFixtures(options): Promise<void>` | [compiles models for a test](/packages/typescript/testing-fixtures). Type of the options: `PrepareFixturesOptions` |

## Next steps

- [Configuration](/packages/typescript/configuration) and [TypeScript Plugin Options](/packages/typescript/plugin-options)
- [CLI](/packages/typescript/cli)
- [Annotations Reference](/packages/typescript/annotations-reference): everything you can write above a field
