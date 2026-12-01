# Primitives

<!--@include: ../../_fragments/primitives.md-->

## Type Tags in TypeScript

When compiled, semantic types preserve their extensions as tags:

```typescript
// Generated TypeScript
export declare class User {
  email: string /* email */
  age: number /* int */
  // ...
}

// Runtime metadata access
const emailProp = User.type.props.get('email')
const emailTags = emailProp?.type.tags // ['email', 'string']

const ageProp = User.type.props.get('age')
const ageTags = ageProp?.type.tags // ['int', 'number']
```

These tags can be used by:

- Validators to apply appropriate rules
- UI generators to choose correct input types
- API documentation generators
- Database schema generators

## `decimal` and `long` in TypeScript

The generated `.d.ts` writes a `decimal` field as `decimal` and a `long` field as `long`. Both names are global type aliases of `string`, declared by `@atscript/typescript/utils`, which every generated `.d.ts` imports, so a decimal or long value is its text:

```typescript
// Generated TypeScript
export declare class Product {
  price: decimal // a global alias of string
  views: long // a global alias of string
}

const ok: Product = { price: '19.99', views: '9007199254740993' }
const bad: Product = { price: 19.99, views: 1 } // Type 'number' is not assignable to type 'string'
```

Editor hovers and error messages show `string`: TypeScript does not keep the name of an alias of a primitive. Before 0.2.30 the `decimal` name was not declared, so a decimal field was `any` (and `Cannot find name 'decimal'` with `skipLibCheck: false`). `long` exists since 0.2.31.

To check a long's text yourself (a route param, an id from another system), use `isLongText` from `@atscript/typescript/utils`: the validator's own rule.

```typescript
import { isLongText } from '@atscript/typescript/utils'

isLongText('9223372036854775807') // true
isLongText('9223372036854775808') // false: beyond 2^63 - 1
isLongText('007') // false: leading zeros
```

## DOs and DON'Ts

- **DO treat semantic types as format checks, not semantic truth.** They validate with regex patterns: `string.date` accepts `99/99/9999` (it matches the `MM/DD/YYYY` shape), and `string.email` uses a pragmatic pattern, not full RFC 5322. Add application-level checks when calendar validity or deliverability actually matters.
- **DON'T use `@expect.minLength 1` when you mean `string.required`.** `string.required` rejects whitespace-only strings like `"  "`; `minLength 1` accepts them.
- **DO pass decimal and long values as strings** everywhere TypeScript checks them: writes, and DB filters (`{ price: { $gt: '10' } }`, `{ views: { $gt: '1000' } }`).
- **DON'T convert a long through `Number()`** to compare or display it: above 2^53 the number is rounded (`Number('9007199254740993')` is `9007199254740992`). Compare as text of equal length, or use `BigInt(value)`.
- **DON'T declare `decimal` or `long` yourself.** Delete a global `type decimal = string` your project declares (a workaround for versions before 0.2.30): it is redundant, and it fails with `Duplicate identifier 'decimal'` — in a `.d.ts` file (`env.d.ts`) with `skipLibCheck: false`, and in a `.ts` module (`declare global { type decimal = string }`) even with `skipLibCheck: true`. A global `long` of your own collides the same way.
- **DON'T load two versions of `@atscript/typescript` in one program.** Each declares the globals `decimal` and `long`, a `Duplicate identifier` with `skipLibCheck: false`: keep one version (one copy in `node_modules`).
- **DON'T stack `@expect.pattern` on a semantic type to broaden it.** Patterns are conjunctive — every pattern must match — so an extra pattern on `string.email` only narrows it further. For alternative formats, define a [custom primitive](/packages/typescript/custom-primitives) with a single alternation regex (`^(?:formA|formB)$`).

## Next Steps

- [Annotations](/packages/typescript/annotations) — add metadata to your types
- [Custom Primitives](/packages/typescript/custom-primitives) — define your own primitive extensions
- [Type Definitions](/packages/typescript/type-definitions) — how tags and metadata are accessed at runtime
