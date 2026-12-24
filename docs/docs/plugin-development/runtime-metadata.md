# Runtime Metadata

Every generated type and each of its fields has a map called `metadata` with its annotations. To read a value, call `metadata.get()`, as [Read Metadata](/packages/typescript/metadata-export) shows. This page is for plugins and tools that do more: compare the fields of two types, or write to the maps while the app runs.

To change a type, write an [`annotate` block](/packages/typescript/ad-hoc-annotations) in a model, if you can. It works everywhere and in any order. Writing at runtime has the limits below.

The examples use these models:

```atscript
// src/client.as
export interface Address {
    @meta.label 'City'
    @meta.description 'As on the envelope'
    city: string
}

export interface Client {
    home: Address
    billing: Address
}

annotate Client {
    @meta.label 'Home city'
    home.city
}
```

## How a value is found {#how-a-map-reads}

A field that uses another type does not copy its annotations. Its map looks them up there. `Client.home.city` has a label of its own, and everything else comes from `Address.city`:

```ts
// src/fields.ts
import type { TAtscriptTypeObject } from '@atscript/typescript/utils'
import { Address, Client } from './client.as.js'

const home = Client.type.props.get('home')!.type as TAtscriptTypeObject

export const addressCity = Address.type.props.get('city')!
export const homeCity = home.props.get('city')!

homeCity.metadata.get('meta.label') // 'Home city'
homeCity.metadata.get('meta.description') // 'As on the envelope', from Address.city
```

| Call | Result |
| --- | --- |
| `get(key)` | the value of the field itself, else that of the type or field that it uses, and so on. In `A & B`, `B` comes before `A` |
| `get(key)` for an annotation that [appends](./annotation-inheritance#mergestrategy) | all values in one list: first those that come from elsewhere, then those of the field. In `A & B`, first those of `A` |
| `has`, `size`, `keys()`, `entries()`, a loop | the same view: each key once, with the value that `get()` returns |

An annotation with [`passedWhenReferred: false`](./annotation-inheritance#passedwhenreferred) is not looked up in the type or field that is used.

A type that was [serialized](/packages/typescript/serialization) and read back has plain maps with all values in them. It has no connection to other types.

## Which fields are the same object {#which-nodes-are-shared}

A write changes one object. What else it reaches depends on who shares that object or looks into it:

| In the model | At runtime |
| --- | --- |
| `type P = T` | `P` is `T`, the same object |
| `type P = T` with an annotation above it | an object of its own that looks into `T` |
| a field `p: T` or `p?: T` | an object of its own that looks into `T`. The fields below it are those of `T` |
| a field that `C` gets by `extends P` | the same object as in `P` |
| `A & B`, a field that only `A` has | the same object as in `A` |
| `A & B`, a field that both have | an object of its own that looks into both |
| `annotate Client { home.city }` | `home` and `home.city` of `Client` get objects of their own that look into those of `Address`. The rest stays shared |
| `annotate T as X { … }` | a type of its own. A field with an entry in the block has its own object, the others are those of `T` |

An `A & B` without a name (`m: A & B`) that is written in two files is two different types.

## Compare fields {#comparing-fields}

To find out whether a field of one type is the field of another one, for example of a list and of its table, `===` is not enough. As soon as a block annotates an inherited field, the field is another object:

```atscript
// src/task.as
export interface Task {
    customerId: string
    title: string
}

export interface TaskRow extends Task {}

annotate TaskRow {
    @meta.label 'Customer'
    customerId
}
```

```ts
// src/compare.ts
import { isSameProp, propBase } from '@atscript/typescript/utils'
import { Task, TaskRow } from './task.as.js'

const inRow = TaskRow.type.props.get('customerId')!
const inTask = Task.type.props.get('customerId')!

inRow === inTask // false
isSameProp(inRow, inTask) // true
propBase(inRow) === inTask // true
```

`isSameProp(a, b)` compares two fields. `propBase(field)` gives the original of a field that a block has annotated, also through several blocks and files. Any other field comes back as it is. In particular, these are fields of their own:

- `x: Task.title`, which names another field;
- a field with an entry in `annotate T as X`;
- a field that both sides of `A & B` have.

Compare the paths too. `home.city` and `billing.city` can be one and the same object, that of `Address.city`, and still are two places in the data.

## Write at runtime {#writing-at-runtime}

`set()` writes to the one object that you hold. The value shows there, and wherever another map looks into it:

```ts
// src/write.ts
import { addressCity, homeCity } from './fields.js'

addressCity.metadata.set('meta.description', 'Town or city')
homeCity.metadata.get('meta.description') // 'Town or city'

homeCity.metadata.set('meta.label', 'Home')
addressCity.metadata.get('meta.label') // 'City', as before
```

What you have to know:

- **Write once, at the start,** after all modules with `annotate` blocks are loaded. A block runs when its module loads, and overwrites what you wrote before. Do not write per request.
- **An inherited field belongs to the parent.** With `Admin extends User`, a write to `name` of `Admin` changes `User` and all its other children.
- **`delete(key)` removes only the value of this object.** The value from the type below shows again. To hide it, set another one. When a block has removed the annotation with [`@annotate.reset`](/packages/typescript/remove-annotations), `delete(key)` ends that, and the value comes back.
- **Never change a list or object that you got from a map.** It may belong to another type as well. To add to a list, use `annotate()` with `true` as the last argument:

```ts
// src/append.ts
import { annotate } from '@atscript/typescript/utils'
import { homeCity } from './fields.js'

annotate(homeCity.metadata, 'expect.pattern', { pattern: '^[A-Z]' }, true)
```

This adds to the list of the object itself. If the annotation does not [append](./annotation-inheritance#mergestrategy), that list then replaces the one from the type below.

## Who sees the change {#what-sees-a-write}

After `set()`, `delete()`, `clear()` or `annotate()`, and after you add or remove a field with `type.props.set()` or `delete()`:

| Reader | |
| --- | --- |
| the validator, also a [compiled](/packages/typescript/compiled-validators#changing-types-at-runtime) one | sees it |
| `normalizeForType()`, `coerceForType()` | see it |
| `serializeAnnotatedType()`, `flattenAnnotatedType()` | see it when they are called after the change. What they returned before stays as it is |
| `toJsonSchema()` with `jsonSchema: 'lazy'` | sees it |
| `toJsonSchema()` with `jsonSchema: 'bundle'` | **does not see it**: the schema was made in the build. Use `buildJsonSchema(type)` |

A direct change is not noticed: `field.optional = true`, `field.metadata = otherMap`, or a change inside a value. Call `invalidateCompiledValidators()` from `@atscript/typescript/utils` after it, whether your validators are compiled or not.

## Next steps

- [What an Annotation Passes On](./annotation-inheritance)
- [Change a type with an `annotate` block](/packages/typescript/ad-hoc-annotations)
- [Read Metadata](/packages/typescript/metadata-export)
