# Merge Rules

Two types can describe the same field: in `A & B`, in `interface C extends A, B`, or when an [`annotate` block](/packages/typescript/ad-hoc-annotations) adds something to a type. This page lists what comes out, first for the types and then for the annotations. The usual cases, with examples, are in [Extend and Combine Types](/packages/typescript/combine-types) and [Annotations](/packages/typescript/annotations).

In the tables, `A`, `B`, `C` and `D` are interfaces, each with a field of its own.

## Types {#types}

`A & B` accepts the values that both sides accept. The compiler works this out, so at runtime you find one finished type, such as an object with all fields. `extends A, B` puts its parents together in the same way.

### Single values

| Left | Right | Result |
|---|---|---|
| `string` | `string` with a rule, such as `string.email` | the one with the rule |
| `'open' \| 'shipped'` | `'open'` | `'open'` |
| `'open'` | `string` | `'open'` |
| `string.email` | `string.uuid` | a value must pass both checks |
| `1` | `number.int` | a value must pass both checks |
| `string` | `number` | [`never`](#never) |
| `'open'` | `'closed'` | [`never`](#never) |
| `unknown` | `string` | `string` |
| `unknown` | an object, a list or `null` | an error: write the other type alone |

### Objects and lists

| Left | Right | Result |
|---|---|---|
| `A` | `B` | one object with the fields of both |
| `{ p: A }` | `{ p: B }` | `{ p: A & B }` |
| `A[]` | `B[]` | `(A & B)[]` |
| `string[]` | `[string, 'x']` | `[string, 'x']` |
| `[string, number]` | `[string, 1]` | `[string, 1]`, item by item |
| `[string]` | `[string, number]` | [`never`](#never): the lengths differ |

If `A` and `B` each contain themselves (`next?: A`, `next?: B`), then so does `A & B`: its `next` is an `A & B`.

### Unions

| Left | Right | Result |
|---|---|---|
| `A \| B` | `C` | `(A & C) \| (B & C)` |
| `A \| B` | `C \| D` | every combination: four types |
| `string \| A[]` | `B[]` | `(A & B)[]`. What does not fit is left out |
| `string.email \| number` | `string` | `string.email` |

### Optional fields and `null` {#null}

A field stays optional only if it is optional on both sides. An optional field also accepts `null`.

| Left | Right | Result |
|---|---|---|
| `p?: A` | `p: B` | `p: A & B` |
| `p?: A` | `p?: B` | `p?: A & B` |
| `p: A \| null` | `p: B` | `p: A & B` |
| `p: A \| null` | `p: B \| null` | `p: (A & B) \| null` |
| `p?: A` | `p: null` | `p: null` |
| `p: A` | `p: null` | [`never`](#never) |

The same goes for whole types: `(A | null) & B` is `A & B`, and `(A | null) & (B | null)` is `(A & B) | null`.

### Dynamic keys

The result has the dynamic keys of both sides, and here it accepts more than each side alone: a key passes as soon as **one** pattern accepts its value. So `{ [*]: string } & { [/^n_/]: number }` accepts `{ n_1: 'text' }`. A field with a name goes before the patterns: in `{ [*]: string } & { id: number }`, `id` must be a number.

A key is unknown only if neither side knows it.

### Names and order

- `(A & B) & C` is the same as `A & B & C`.
- A type that stands there twice counts once, at its last place: `A & B & A` is `B & A`. This matters for the [annotations](#annotations).
- `type AB = A & B` is a type of its own. An `annotate` block for `AB` changes neither `A` nor `B`, nor another `A & B`.

## When nothing fits: `never` {#never}

If no value can satisfy both sides, the type is `never`: the validator refuses every value. The compiler warns: `Intersection of … cannot be merged at "X.p"; the type resolves to never`. If the field is optional on both sides, it stays optional, so an object without it is valid.

Besides types that have nothing in common, this happens to a few combinations that the compiler does not work out. All of them need objects, and a field that stands on both sides:

| The field `p` on the left | and on the right | What to write instead |
|---|---|---|
| `A \| B` | `C` | the combination on the field: `p: (A \| B) & C` |
| `A \| B` | `A \| B` | give the union a name, and use it on both sides |
| `(A \| B)[]` | `C[]` | `p: ((A \| B) & C)[]` |
| `A[][]` | `B[][]` | `p: (A & B)[][]` |
| `A[][]` | `A[][]` | give the list a name, and use it on both sides |
| `[A]` | `[B]` | `p: [A & B]` |

::: warning TypeScript does not see it
In the generated `.d.ts` the type is written as `A & B`, and TypeScript can work out all of these rows. So your code compiles, but the validator refuses the data. Do not ignore the warning.
:::

## Combinations that are errors {#errors}

The short list with the solutions is in [Extend and Combine Types](/packages/typescript/combine-types#errors-and-what-to-do). Three of them need more words.

**`union members are not supported in recursive merges`.** A type refers to itself through `&`, and its field stands in a union on the other side:

```atscript
interface Card {
    title?: string
    next?: Card
}

interface Note {
    text?: string
    next?: Note
}

export interface Tagged {
    tag?: string
    next?: (Card | Note) & Tagged // Error: next is in Card and Note, and in Tagged
}
```

Move the other fields into types of their own, and combine those. Then only one side has the field `next`:

```atscript
interface CardFields {
    title?: string
}

interface NoteFields {
    text?: string
}

export interface Tagged {
    tag?: string
    next?: (CardFields | NoteFields) & Tagged
}
```

**`merge too complex: split it with named types`.** One file may need at most 200 different combined types, and one combination of unions at most 16,384 types. Give the parts names, `type AB = A & B`, and use the names.

**`Type "Base" (declared in …) is not exported but is required here — export it`.** `Order` takes fields from a type `Base` of its own file, with `extends` or `&`. If a second file extends `Order` or combines it with `&`, `Base` needs the word `export`, because its fields are put into the second type too. The error stands in the second file.

## Annotations {#annotations}

### Which value counts {#which-value-counts}

A field can get the same annotation from several places. Atscript looks in this order and takes the first value that it finds:

1. an [`annotate` block](#order-of-blocks) for the type that has the field. With several blocks, the last one counts
2. the lines above the field
3. if the field comes from other types with `&` or `extends`: these types, from right to left. A type written in place, `User & { … }`, comes before those with a name
4. the type of the field: `name: Name` or `name: User.name`
5. the [primitive](/packages/typescript/primitives-reference): `string.email` brings a pattern

In steps 3 and 4, the search starts again at 1 in the other type. So a block for `Address` reaches every field that uses `Address`, as long as nothing nearer has the same annotation.

```atscript
interface Person {
    @meta.label 'Name'
    @expect.pattern '^[A-Z]'
    name: string
}

interface Member {
    @meta.label 'Member name'
    @expect.pattern '[a-z]$'
    name: string
}

export type Both = Person & Member
// name: label 'Member name', and both patterns: '^[A-Z]', then '[a-z]$'
```

### Replace or collect {#replace-or-collect}

| Annotation | If several places have it |
|---|---|
| one that is written once, such as `@meta.label` | the first value found counts, the others do not |
| one that may be repeated, such as `@meta.documentation` | the same: all lines of one place replace all lines of the others |
| `@expect.pattern`, and your own with [`mergeStrategy: 'append'`](/packages/typescript/custom-annotations) | all values count: first those of the type, then those of the field, then those of blocks |

To take a value away instead of replacing it, see [Remove an Annotation](/packages/typescript/remove-annotations).

### What is passed on {#passed-on}

Four annotations describe a field in its own place, and mostly stay there: `@meta.id`, `@meta.required`, `@meta.default` and `@meta.readonly`. An annotation of your own can [do the same](/plugin-development/annotation-inheritance#passedwhenreferred).

| In the model | These four | All others |
|---|---|---|
| `owner: User`: the annotations above `User` | no | yes |
| `ownerName: User.name`: those of the field `name` | no, also not the `@meta.required` of `string.required` | yes |
| `type M = User`, without annotations | yes: `M` is only another name for `User` | yes |
| `type M = User`, with an annotation above it | no | yes |
| `annotate User as M` | yes | yes |
| `type Both = User & Person`: the annotations above the two types | no | yes |
| `interface Admin extends User`: the annotations above `User` | no | no |
| the fields that `Both` and `Admin` take over | yes | yes |
| `code: string.required` or `type Code = string.required`: what the primitive brings | yes | yes |

In `names: Name[]` and `name: Name | null`, the annotations above `Name` are on the items of the list, or on that part of the union. They are not on the field itself.

The same goes for `code: ShortText & Code` when both are single values with rules of their own: the value must pass the rules of both, and each part keeps its own annotations. Put the label above the field.

## Order of blocks {#order-of-blocks}

Several blocks may set the same annotation on the same field. The last one counts, in this order:

1. **How far a file is from the bottom of the imports.** A file that imports no `.as` file stands at 0. Every other file stands one above the highest file that it imports. Files that import each other stand at the same height.
2. **The address of the file**: the name of its package and its path, in alphabetical order.
3. **The place in the file**, from top to bottom.

So the order does not depend on which file is loaded first:

| File | Imports | Height | Sets the label of `User.name` to |
|---|---|---|---|
| `user.as` | nothing | 0 | `'Name'`, above the field |
| `labels-a.as` | `user.as` | 1 | `'Label A'`, in a block |
| `labels-b.as` | `user.as` | 1 | `'Label B'`, in a block |
| `profile.as` | `user.as` | 1 | nothing |
| `app.as` | `user.as`, `profile.as` | 2 | `'App label'`, in a block |

The label is `'App label'`. Without `app.as` it is `'Label B'`. This is easy to misread, so set each annotation in one file only. In one block, a field can stand only once: `Duplicate annotate entry`.

## Where a path in a block leads {#block-paths}

A block can name a field inside a field, such as `home.city`. What it changes depends on the way there. The examples use these types:

```atscript
interface Address {
    city: string
    next?: Address
}

interface Client {
    home: Address
    billing: Address
}

interface Folder {
    name: string
    parent?: Folder
    link?: Folder | Address
}
```

| Path | What it changes |
|---|---|
| `annotate Address { city }` | the city of every address |
| `annotate Client { home.city }` | the city of a client's `home`. Not `billing.city`, not `home.next.city`, and not `Address` |
| `annotate Folder { parent.name }` | the same as `name`, for folders at every depth: the path leads back to `Folder` itself |
| `annotate Folder { link.name }` | only the `name` of a `link`: through a union with another type, or through `&`, the path does not count as leading back |

- A path goes through lists and through `| null` as if they were not there: `lines.price` is the price of every line. A path that leads back to its own type may go through them as well.
- Through a union, a path reaches every type that has the field. If none has it, it is an error.
- A block for `interface Admin extends User` changes the inherited field in `Admin` only.
- A block for `type M = User` is a block for `User`. This is also so if `M` has annotations of its own: they stay, and win over those of the block for `M`. A block for `type City = User.home` changes only `City`.
- What the path does not set still comes from the other type: a new description of `Address.city` shows up in `Client.home.city` too.

## Paths through a union {#type-paths}

A field can take the type of another field, `city: Customer.address.city`: see [Reuse a Field](/packages/typescript/type-paths). If there is a union on the way, the path takes the types that have the whole path:

| Types with the whole path | Result |
|---|---|
| none | an error: `Unknown member "…"` |
| one | that field |
| several | a union of the fields, each with its own annotations |

**The same field counts once.** With `interface Admin extends User` and `type Member = Admin | User`, `Member.name` is one field, because `Admin` has it from `User`. A block that changes it on one side only (`annotate Admin { name }`) makes it two fields again. A value is valid if it passes one of them.

**Structure and annotations are separate.** If the fields have the same type, `Address`, you can extend the path or combine it with `&` as if it were `Address`. The result has the annotations of `Address`, but not those that stand on the fields. The path itself keeps them: at runtime it is a union with one item for each field.

| Error | Reason |
|---|---|
| `Circular chain reference "M.c": it resolves to itself` | the path leads to the field that it describes. Write the type directly |
| `A block's path can't cross the type path it splits` | the block changes one side of a union, and a path through this union decides where the block leads. Put the block on the union: `annotate Member { … }` |
| `… names phantom and non-phantom fields through a union` | the field is [`phantom`](/packages/typescript/primitives#phantom) in one type and data in another |

## Models from a package {#packages}

A package with generated files was built without your blocks. Your block for one of its types counts in your app, with one exception: a block with a path, such as `annotate Client { home.city }`, does not reach a field that the package has combined from several types with `&`. Write the block for the combined type, or for `Address`.

## Next steps

- [Extend and Combine Types](/packages/typescript/combine-types)
- [Annotate a Type from Another File](/packages/typescript/ad-hoc-annotations)
- [Runtime Metadata](/plugin-development/runtime-metadata): how a program finds and changes these values
