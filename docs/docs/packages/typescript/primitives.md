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

## `decimal` in TypeScript

The generated `.d.ts` writes a `decimal` field as `decimal`. That name is a global type alias of `string`, declared by `@atscript/typescript/utils`, which every generated `.d.ts` imports, so a decimal value is its text:

```typescript
// Generated TypeScript
export declare class Product {
  price: decimal // a global alias of string
}

const ok: Product = { price: '19.99' }
const bad: Product = { price: 19.99 } // Type 'number' is not assignable to type 'string'
```

Editor hovers and error messages show `string`: TypeScript does not keep the name of an alias of a primitive. Before 0.2.30 the name was not declared, so a decimal field was `any` (and `Cannot find name 'decimal'` with `skipLibCheck: false`).

## DOs and DON'Ts

- **DO treat semantic types as format checks, not semantic truth.** They validate with regex patterns: `string.date` accepts `99/99/9999` (it matches the `MM/DD/YYYY` shape), and `string.email` uses a pragmatic pattern, not full RFC 5322. Add application-level checks when calendar validity or deliverability actually matters.
- **DON'T use `@expect.minLength 1` when you mean `string.required`.** `string.required` rejects whitespace-only strings like `"  "`; `minLength 1` accepts them.
- **DO pass decimal values as strings** everywhere TypeScript checks them: writes, and DB filters (`{ price: { $gt: '10' } }`).
- **DON'T declare `decimal` yourself.** Delete a global `type decimal = string` your project declares (a workaround for versions before 0.2.30): it is redundant, and it fails with `Duplicate identifier 'decimal'` — in a `.d.ts` file (`env.d.ts`) with `skipLibCheck: false`, and in a `.ts` module (`declare global { type decimal = string }`) even with `skipLibCheck: true`.
- **DON'T load two versions of `@atscript/typescript` in one program.** Each declares the global `decimal`, a `Duplicate identifier 'decimal'` with `skipLibCheck: false`: keep one version (one copy in `node_modules`).
- **DON'T stack `@expect.pattern` on a semantic type to broaden it.** Patterns are conjunctive — every pattern must match — so an extra pattern on `string.email` only narrows it further. For alternative formats, define a [custom primitive](/packages/typescript/custom-primitives) with a single alternation regex (`^(?:formA|formB)$`).

## Next Steps

- [Annotations](/packages/typescript/annotations) — add metadata to your types
- [Custom Primitives](/packages/typescript/custom-primitives) — define your own primitive extensions
- [Type Definitions](/packages/typescript/type-definitions) — how tags and metadata are accessed at runtime
