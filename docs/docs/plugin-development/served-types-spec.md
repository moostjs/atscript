# Served Types and the `/meta` Wire Format

This page is a **language-agnostic specification** of the JSON a runtime serves for an Atscript type, and of the `/meta` envelope a database host serves for a table or view. A `.as` model gives the same model and the same metadata in every runtime, so a server written in another language, or a client that talks to such a server, must produce and read these payloads exactly as described here.

The reference implementation is TypeScript:

- `serializeAnnotatedType` / `deserializeAnnotatedType` and `SERIALIZE_VERSION` from `@atscript/typescript/utils` write and read the type JSON. Their options and usage are on the [Serialization](/packages/typescript/serialization) page; this page states the wire shape.
- `serializeMetaType`, `metaSerializeOptions`, `applyTerminalRefs` and `planHostSelect` from `@atscript/db/meta` (browser-safe) build the `type` a database host serves, and plan reads of host-computed fields.
- The controllers of `@atscript/moost-db` serve the `/meta` envelope.

The format has two layers:

1. **The serialized annotated type** (`$v: 2`): any type, any runtime, any transport.
2. **The `/meta` envelope** of a database host: capability data around a serialized type (`type`) that is built with a fixed annotation rule.

## The Serialized Annotated Type {#serialized-type}

### Document Root

A payload is one [node](#nodes) plus a version:

```json
{
  "$v": 2,
  "type": { "kind": "object", "props": { "...": "..." }, "propsPatterns": [], "tags": [] },
  "metadata": { "meta.label": "Ticket" },
  "id": "Ticket"
}
```

| Key     | Rule                                                                                                                                                                                                                                               |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `$v`    | MUST be `2`. A reader MUST reject any other value: the reference deserializer throws, so the caller knows to re-serialize from the source types.                                                                                                   |
| `$i18n` | Optional. Translated texts a server adds for the client: message templates by code and translated texts by source text. A reader that does not translate ignores it. See [Translating Texts](/packages/typescript/i18n#serving-a-translated-type). |

### Nodes {#nodes}

Every node (the root, a property, an array element, a union member, a full reference body) has this shape:

| Key        | Type              | Meaning                                                                                                                                                                                                                                  |
| ---------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`     | type definition   | The structure, by `kind` (see [Type definitions](#type-definitions)).                                                                                                                                                                    |
| `metadata` | object            | Annotation name → value: the [effective entries](#metadata) of the node.                                                                                                                                                                 |
| `optional` | `true`            | Present only when the field is optional (`?`). Absent means required; producers never write `false`.                                                                                                                                     |
| `id`       | string            | The payload id of a named type (see [Named types](#named-types)).                                                                                                                                                                        |
| `origId`   | string            | The type's own name when its payload id differs from it (`Helper@1` → `Helper`).                                                                                                                                                         |
| `anon`     | `true`            | The node has no name of its own: `id` is a payload id given only so `$ref` entries can point to it. Read back without an id.                                                                                                             |
| `cut`      | integer           | A recursion tag on a node without an id: nodes of one payload with the same number stand for the same type to readers that stop at a repeated type (flattening, default values). A reader that does not walk recursive types ignores it. |
| `ref`      | `{ field, type }` | The type this node references (see [References](#references)). Present only when the producer was asked for references.                                                                                                                  |

### Type Definitions {#type-definitions}

`type.kind` selects the shape. Every shape carries `tags`: the semantic tags of the type (`["email", "string"]` for `string.email`) as an array; order is not significant.

| `kind`                                 | Keys                             | Meaning                                                                                                                                                                                                                                       |
| -------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `""`                                   | `designType`, `value?`, `tags`   | A primitive or a literal. `designType` is one of `string`, `number`, `boolean`, `decimal`, `long`, `null`, `undefined`, `object`, `any`, `never`, `phantom`. `value` is the literal (string, number or boolean); never written for `phantom`. |
| `"object"`                             | `props`, `propsPatterns`, `tags` | `props`: property name → node, in declaration order. `propsPatterns`: `[{ pattern: { source, flags }, def }]`, keys matching the pattern are typed by `def`.                                                                                  |
| `"array"`                              | `of`, `tags`                     | `of`: the element node.                                                                                                                                                                                                                       |
| `"union"`, `"intersection"`, `"tuple"` | `items`, `tags`                  | `items`: the member nodes, in order.                                                                                                                                                                                                          |
| `"$ref"`                               | `id`, `own?`                     | A further use of a named type (see [Named types](#named-types)).                                                                                                                                                                              |

`designType` grows with the language (`long` since atscript 0.2.31). A reader that meets one it does not know cannot validate that node: the reference validator throws `Unknown type "long"`. Upgrade clients together with the server that serves the types.

Regular expressions (the `{ source, flags }` of `propsPatterns[].pattern`, the `pattern` and `flags` of an `@expect.pattern` value) use ECMAScript syntax. A host on another regex engine translates them; the [validation specification](/plugin-development/validation-spec#pattern-properties) defines how they are applied. Most intersections reach the wire as merged objects; see [Intersections](/plugin-development/validation-spec#intersections).

```json
{
  "type": {
    "kind": "object",
    "props": {
      "title": {
        "type": { "kind": "", "designType": "string", "tags": ["string"] },
        "metadata": { "meta.label": "Title", "expect.maxLength": { "length": 200 } }
      },
      "version": {
        "type": { "kind": "", "designType": "number", "tags": ["int", "number"] },
        "metadata": { "expect.int": {} }
      },
      "note": {
        "type": { "kind": "", "designType": "string", "tags": ["string"] },
        "metadata": {},
        "optional": true
      }
    },
    "propsPatterns": [],
    "tags": []
  },
  "metadata": {},
  "id": "Ticket",
  "$v": 2
}
```

### Metadata Values {#metadata}

`metadata` holds each annotation in effect at the node once: its own, plus those it reads from the type it refers to (annotations declared with `passedWhenReferred: false` are not read through a reference). See [Runtime Metadata](/plugin-development/runtime-metadata) for how these layers combine.

The value of an annotation follows its spec ([Custom Annotations](/plugin-development/annotation-system#annotation-arguments)). A generator for another language MUST produce the same shapes, or served metadata differs between runtimes:

| Spec                                       | Value                                                                                                     | Example                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| No argument                                | `true`                                                                                                    | `@meta.id` → `true`                                                      |
| One argument (`argument` is an object)     | The argument's value; `true` when an optional argument is omitted                                         | `@meta.label 'Title'` → `"Title"`                                        |
| Several arguments (`argument` is a list)   | An object keyed by argument name, holding the arguments given                                             | `@expect.maxLength 200` → `{ "length": 200 }`; `@expect.int` → `{}`      |
| `multiple: true`                           | An array of the values above, one per occurrence; with `mergeStrategy: 'append'` the inherited ones first | two `@expect.pattern` lines → `[{ "pattern": "…" }, { "pattern": "…" }]` |
| No spec (an annotation no plugin declares) | `true` without arguments, else the first argument's value; an array when it is repeated                   |                                                                          |

Argument values are strings, numbers, booleans and `null`. Expression and order arguments are structured values ([Expression and Order Arguments](/plugin-development/annotation-system#expression-and-order-arguments)). Plain objects and arrays are written as they are; a cyclic one is cut at the repeat with the string `"[Circular]"`.

A **type reference inside a value** (a `ref` argument such as `@ui.valueHelp Country`, the `{ type, field }` of a qualified query field) is written as a shallow target: `{ "id": "Country" }`, or `{ "id": "Country", "metadata": { … } }` (the target's interface-level annotations) when the producer was asked for references. Inside that `metadata`, every type reference is `{ "id" }`, so the output is bounded. A chain reference is `{ "type": { "id": …, "metadata": … }, "field": "value" }`.

A value that is not JSON (a function) does not survive JSON encoding. See [JS-only metadata](#js-only-metadata) for the annotations that carry JavaScript source as text.

### Named Types and `$ref` {#named-types}

A node with an `id` is a named type. The first time a payload meets a named type it writes it in full; every further use is a `$ref` entry. This keeps cyclic types finite and shared types small.

```json
{
  "status": {
    "type": { "kind": "", "designType": "string", "tags": ["string"] },
    "metadata": { "meta.description": "Ticket status" },
    "id": "Status"
  },
  "previous": {
    "type": { "kind": "$ref", "id": "Status", "own": true },
    "metadata": { "meta.label": "Previous status", "meta.description": "Ticket status" },
    "optional": true,
    "id": "Status"
  },
  "again": {
    "type": { "kind": "$ref", "id": "Status" },
    "metadata": {},
    "id": "Status"
  }
}
```

- **A collapsed `$ref`** (no `own`) adds nothing: its `metadata` is `{}` and a reader restores it as the very same node as the full one.
- **`own: true`** marks a use that carries something of its own: different metadata (prop annotations over the type's), a different `optional`, or a different `ref` target. Its `metadata`, `optional` and `ref` belong to the use; a reader builds a node of its own that shares the full node's structure. Values are compared structurally; a type reference in a value is compared by the type it resolves to.
- **Payload ids are unique per payload.** Distinct types that share a name (two modules each declaring `Helper`) are kept apart: the first keeps `Helper`, the next are written in full as `Helper@1`, `Helper@2`, … with `origId: "Helper"`, and their `$ref` entries use the payload id. A reader restores `origId` as the type's id.
- **Nodes without a name of their own** that the payload holds in several places, or that reach themselves (`interface T { d?: { x?: T.d } }`), get a payload id `Recursive`, `Recursive@1`, … with `anon: true`, and are referenced like named types.
- **One full node per payload id.** Every other node carrying that id is a `$ref`. A `$ref` may sit inside the full node it points to (a cycle), so a reader registers a node before reading its body, or indexes the full nodes in a first pass. A two-pass reader does not depend on key order. The reference deserializer reads a `$ref` whose full node is missing (a host pruned it) as an object type with no props.

### References (`ref`) and `refDepth` {#references}

`ref` is set on a node authored as a reference to another named type: a navigation property (`owner: User`), a chain reference (`ownerId: User.id`), an array element (`Line[]`, on `type.of`). Its `field` is the dot-joined path inside the target (`"id"`, `"address.city"`), or `""` for a plain reference to the whole type.

The producer chooses how much of the target to write with `refDepth`:

| `refDepth`           | `ref` on the wire                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `0` (default)        | No `ref` keys at all                                                                                                                         |
| An integer `N`       | `ref.type` is a full node, expanded `N` levels deep (`$ref` rules apply across the whole payload)                                            |
| `N.5` (`0.5`, `1.5`) | At the last level `ref.type` is a **shallow target** `{ id, metadata }`: the target's identity and interface-level annotations, no structure |

A reader that meets a shallow target has no body for it. The reference deserializer represents it as an object type with no props, and a client fetches the body from the target's own `/meta` (its URL is in `metadata["db.http.path"]`, see [The served type](#served-type)).

## The `/meta` Envelope {#meta}

A database host serves `GET {path}/meta` for every table or view controller: the served type plus everything a client needs to build queries, forms and tables over it. `GET {path}/meta/form/:name` serves the input form of an action as a [served type](#served-type) built by the same rule. The user-facing description of each key is on [db.atscript.dev](https://db.atscript.dev/http/crud#get-meta).

### Keys

| Key                     | Type                 | Rule                                                                                                                                                                                    |
| ----------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                  | serialized type      | The [served type](#served-type).                                                                                                                                                        |
| `fields`                | object               | Logical field path → [field capabilities](#fields).                                                                                                                                     |
| `primaryKeys`           | `string[]`           | Logical names of the primary key fields.                                                                                                                                                |
| `preferredId`           | `string[]`           | Logical names of the identifier rows are addressed by: the primary key or a declared unique group.                                                                                      |
| `versionColumn`         | string, optional     | Logical name of the `@db.column.version` field. Absent when the table is not versioned.                                                                                                 |
| `relations`             | array                | `{ name, direction, isArray, filterable? }` per navigation relation. `direction` is `"to"`, `"from"`, `"via"` or `"store"`; `filterable: true` when clients may filter by related rows. |
| `crud`                  | object               | Operation → accepted controls (see [`crud`](#crud)).                                                                                                                                    |
| `actions`               | array                | Declared actions; the entry shape is documented in [Actions](https://db.atscript.dev/http/actions).                                                                                     |
| `searchable`            | boolean              | A text search answers (a text index, or the searchable-column fallback).                                                                                                                |
| `vectorSearchable`      | boolean              | The table has a vector index the adapter can search.                                                                                                                                    |
| `geoSearchable`         | boolean, optional    | The adapter supports geo search and the table declares a geo index.                                                                                                                     |
| `searchIndexes`         | array                | `{ name, aliases?, description?, type?, isDefault? }` per index; `type` is `"text"` or `"vector"`. The fields an index reads are never sent.                                            |
| `bucketUnits`           | `string[]`, optional | Calendar-bucket units the adapter groups by. Absent when there are none.                                                                                                                |
| `aggregateFns`          | `string[]`, optional | Aggregate functions the adapter renders.                                                                                                                                                |
| `aggregateExpressions`  | boolean, optional    | Arithmetic in aggregate selections; operands are flagged `fields[path].numeric`.                                                                                                        |
| `conditionalAggregates` | boolean, optional    | Aggregates with a condition.                                                                                                                                                            |
| `distinctFieldLists`    | boolean, optional    | `countDistinct` over several fields.                                                                                                                                                    |
| `nestedAggregates`      | boolean, optional    | Two-level aggregates.                                                                                                                                                                   |
| `nullsPlacement`        | `true`, optional     | NULL placement in sorts is honoured (the `db.sort.nulls` defaults in `type` included).                                                                                                  |

A reader treats an absent optional key as "not supported".

### Field Capabilities (`fields`) {#fields}

`fields` lists every stored leaf by its logical dot path (`address.city`), plus the view's [host-computed fields](#host-computed). It never lists navigation fields or paths below them, nested-object parents, `@db.ignore` fields or paths inside a value stored as one column. A path that is not listed is rejected in filters and sorts.

Every entry has `sortable` and `filterable`. These flags are exact: `sortable: true` if and only if a `$sort` on the path is accepted, `filterable: true` if and only if a comparison filter is. The reference derives `/meta` and the request gate from one capability index, so they cannot disagree. A second host MUST keep that equivalence.

| Flag                                                   | Derivation                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `filterable`                                           | The adapter can compare the field, it is not `@db.writeOnly`, not `@db.encrypted`, and, on a table with `@db.table.filterable 'manual'`, it carries `@db.column.filterable`. When the adapter restricts the operators of the field, at least one comparison operator must remain. |
| `sortable`                                             | The adapter can sort the field, it is not `@db.writeOnly`, not `@db.encrypted`, and, on a table with `@db.table.sortable 'manual'`, it carries `@db.column.sortable`.                                                                                                             |
| `filterOps`                                            | Optional. The operators that pass where they are narrower than `filterable` says: `$exists` / `$geoWithin` on a field that is not filterable, or the operator list of an adapter that restricts them. Absent: `filterable` alone decides.                                         |
| `writeOnly`                                            | `true` for a `@db.writeOnly` field (see [Seals](#seals)).                                                                                                                                                                                                                         |
| `encrypted`                                            | `true` for a `@db.encrypted` field.                                                                                                                                                                                                                                               |
| `derived`                                              | `true` for a `@db.column.derived` field: computed from the row, a written value is dropped.                                                                                                                                                                                       |
| `computed`                                             | `true` for a `@db.compute` view column. Advisory: it sorts and filters like any other column.                                                                                                                                                                                     |
| `hostComputed`                                         | `true` for a `@db.compute.host` field; the entry is exactly `{ "sortable": false, "filterable": false, "hostComputed": true, "readOnly": true }`.                                                                                                                                 |
| `readOnly`                                             | Since atscript-db 0.1.209, `true` for a field outside the write model (`derived`, `computed`, `hostComputed`, a writable view's own field); a host may add it per caller. A write carrying it drops the key.                                                                      |
| `indexed`, `geo`, `groupable`, `bucketable`, `numeric` | Optional query hints; see [GET /meta](https://db.atscript.dev/http/crud#get-meta).                                                                                                                                                                                                |

### `crud` {#crud}

A key present means the operation is allowed; a key absent means it is denied or not exposed. Read operations (`query`, `pages`, `one`, `geo`) list the control names they accept, without `$`. Write operations (`insert`, `update`, `replace`, `remove`) list `[]`, except `insert`, which lists `onConflict` when the adapter can skip conflicting rows. A read-only controller lists read operations only; `geo` appears only when `geoSearchable` is true. A host may remove keys or controls per caller; see [Permissions](https://db.atscript.dev/http/permissions).

### The Served Type {#served-type}

`type` is a serialized type built by `serializeMetaType(type)`: `serializeAnnotatedType` with `metaSerializeOptions()` (`refDepth: 0.5` and the rule below), then [terminal references](#terminal-refs), then the read-only markers of a [writable view](#writable-views). A client that builds `/meta` itself (a browser host) calls the same function and gets the server's output.

**The served-annotation rule.** In every metadata block of the payload (root, props, members, shallow targets, type references in values), keep:

1. every key that does not start with `db.`;
2. every `db.rel.*` key;
3. every key starting with `db.default`;
4. these keys: `db.json`, `db.encrypted`, `db.patch.strategy`, `db.onUpdate.now`, `db.onUpdate.inc`, `db.http.path`, `db.writeOnly`, `db.column.version`, `db.column.version.token`, `db.column.derived`, `db.sort.nulls`, `db.amount.currency`, `db.amount.currency.ref`, `db.unit`, `db.unit.ref`, `db.column.precision`;
5. `db.compute`, served as `true` (no expression tree on the wire);
6. `db.compute.host`, served as its input list (`string[]`; `[]` for a bare marker).

Every other `db.*` key (table and column names, indexes, view definitions, …) is dropped. The kept `db.*` keys are what a client validator needs to check a write the way the server does, and what a UI needs to format and edit a value. A host that changes the rule MUST keep the validator keys, or client checks diverge from the server's.

**References.** With `refDepth: 0.5`, every reference carries a shallow target `{ id, metadata }`. A navigation field (`@db.rel.to`, `@db.rel.from`, `@db.rel.via`) holds the target's structure itself, so that structure is part of the payload (in place, or as a `$ref` to its full node), with a plain `ref` (`field: ""`): the nested write shape is always available.

**`db.http.path`.** The root carries the mount of the controller serving the request, unless that mount has route parameters. A shallow target carries the canonical URL of the controller that serves that model in the same app; a model the app does not serve keeps the value written in `.as`, if any, and a model mounted ambiguously carries none. The value is the final public URL (leading `/`, no trailing `/`, the global prefix included), usable as is. See the [normalization contract](https://db.atscript.dev/adapters/annotations#normalization-contract).

### Terminal References and the FK Marker {#terminal-refs}

A view field declared through a chain (`countryCode: Customer.countryCode`, where `Customer.countryCode: Country.code` carries `@db.rel.FK`) references its direct hop. A value-help picker needs the end of the chain, so the served type re-points it:

- Every object prop (the root's, nested objects', array elements'; never inside a `ref` body or a navigation subtree) whose `ref` is a chain is served with `ref` pointing at the **terminal field**: the first hop whose field has no further chain reference. A plain reference (`field: ""`) ends the chain. A hop into a `@db.alias` type (a view's join alias) continues on the aliased table or view.
- When the prop or any hop carries `@db.rel.FK`, the served prop gets `"db.rel.FK": true`, unless it already has a value of its own.
- A prop typed `X.id | null` is served with the reference of its one non-`null` member.

```json
"countryCode": {
  "type": { "kind": "", "designType": "string", "tags": ["string"] },
  "metadata": { "meta.label": "Country", "db.rel.FK": true },
  "ref": {
    "field": "code",
    "type": { "id": "Country", "metadata": { "db.http.path": "/countries" } }
  }
}
```

A client offers a value-help picker for a prop that has `db.rel.FK` (or a `@ui.valueHelp` binding) and a `ref.type.metadata["db.http.path"]`: it reads `{path}/meta` once and queries `{path}/query` or `{path}/pages`. See [Value-Help Controllers](https://db.atscript.dev/adapters/value-help#client-resolution-order).

### Seals and Pruning {#seals}

- **`@db.writeOnly`.** The field is in `type` with `"db.writeOnly": true` and in `fields` with `writeOnly: true`, not sortable, not filterable. It is never present in read rows. A client renders a set-only input and accepts the field in writes. See [Write-only fields](https://db.atscript.dev/http/crud#write-only).
- **`@db.encrypted`.** Served with `"db.encrypted": true`; `fields` marks it `encrypted: true`, not sortable, not filterable.
- **Views inherit their sources' seals.** A view column reading a write-only field (or a leaf of a write-only object, or aggregating one) is write-only on the view; a column reading an encrypted field is encrypted on the view; a `@db.compute` column is write-only when one of its operands is. A view never exposes a value differently from the table it reads. A field a view inherits from its entry table (`extends`) is the table's field and carries the table's metadata unchanged.
- **Per-caller pruning.** A host may narrow `/meta` for the caller, removing a field from `type` and `fields` together. The reference does this through overridable hooks ([`applyMetaOverlay`](https://db.atscript.dev/http/customization#applymetaoverlay), [`hasField`](https://db.atscript.dev/http/customization#hasfield)). Under field visibility it also removes, by itself, the search indexes that read a hidden field (adjusting `searchable`, `vectorSearchable`, `geoSearchable` and the search controls in `crud`) and every host-computed field that the caller cannot be served.

### Value-Help Controllers

A value-help controller (a read-only dictionary that is not a database table) serves the same envelope, reduced: `fields` flags come from `@ui.dict.sortable` / `@ui.dict.filterable` and are hints the server does not enforce; `primaryKeys` and `preferredId` are the single `@meta.id` field; `relations`, `actions` and `searchIndexes` are empty; `vectorSearchable` is `false`; `crud` lists the read operations without aggregate controls.

### Caching and Language

`/meta` differs per caller and per language. The reference sends `Cache-Control: private, no-cache`, `Vary: Authorization, Cookie` and a weak `ETag` computed from the final bytes. With a translator registered, texts in `type` and in `actions` are served in the request's language and `type` carries `$i18n`. A client never caches `/meta` by URL alone; see [Caching and revalidation](https://db.atscript.dev/http/crud#meta-caching).

## View Contracts {#view-contracts}

These contracts follow from the `.as` model, so every host serving it (a server in any language, a browser client acting as host) MUST honour them.

### Writable Views: One Read Model {#writable-views}

A view marked `@db.view.writable` `extends` its `@db.view.for` table and is that table's read model: one URL and one `/meta`, reads go through the view, writes go to the table. ([user guide](https://db.atscript.dev/views/writable-views))

```atscript
@db.view 'ticket_rows'
@db.view.for Ticket
@db.view.joins User, `User.id = Ticket.ownerId`, 'left'
@db.view.writable
export interface TicketRow extends Ticket {
    @meta.label 'Owner name'
    ownerName?: User.name

    @meta.label 'Unread'
    @db.compute.host 'id'
    unread?: number.int
}
```

- `/meta` serves one type, the view. The fields inherited from the table are the table's fields, with all of its metadata (`@meta.id`, defaults, version, FKs, …), and are writable. The fields the view declares itself (join columns, `@db.compute`, `@db.compute.host`) are not in its write model: since atscript-db 0.1.209 their `fields` entries carry `readOnly: true` and the served type no longer gets an injected `"meta.readonly": true` (earlier releases injected it).
- `primaryKeys`, `preferredId`, the unique identifications and `versionColumn` are the table's. `crud` lists the writes. `relations` are the navigation relations the view inherits from the table.
- A write drops the top-level keys of the view's own fields from each body item; any other unknown key is still rejected by the table's validator. A write that returns the stored row returns the view row, host-computed fields filled.
- The compiler requires the view's own fields to be optional, except `@db.compute` fields (server-managed), so a write body never needs them.

**Row-preserving rule.** The rows of a writable view are 1:1 with its table's rows. A host MUST refuse a writable view that breaks any of these (the reference refuses at startup and in schema-sync pre-flight; the compiler checks the structure):

1. It is a managed view, not `@db.view.materialized`.
2. Its entry is a table, not a view.
3. No `@db.agg.*` field and no `@db.view.having`.
4. No `@db.view.filter` (rows written through the table could vanish from its reads).
5. Every join is `'left'` and matches at most one row: its condition pins every column of a primary or unique key of a table, or it is a first-row join.
6. The table has a primary key, and the view's primary key is the table's, under the same names, each field reading the table's own column.

A view without the marker is read-only; a writing controller over it is a startup error.

### Host-Computed Fields {#host-computed}

`@db.compute.host` declares a view field that has no column: the host serving the view fills it after each read. ([user guide](https://db.atscript.dev/views/host-computed)) It is valid on a top-level, optional field of a view. Each annotation line names one **input**, a column-backed field of the view the host reads; a bare `@db.compute.host` has no inputs. The input list names every field whose data the value may reveal.

**The host-neutral contract.** Every host of the view MUST compute its host fields; the reference refuses to start a controller over such a view without a `computeHost` implementation. The computation has one signature, `THostComputeFn` from `@atscript/db/meta`:

```
computeHost(rows, ctx) → void | Promise<void>
ctx.fields: the set of host fields this read serves
```

It fills `ctx.fields` on `rows` in place, after the read. A host may add its own entries to `ctx` (the reference adds the endpoint, the projection and the request controls); how it reads other data is up to the host.

**Planning a read** (`planHostSelect`, a pure function any host can call):

- A host field is never sent to the backend: it has no column.
- Without `$select`, every host field the caller can be served is computed; the read is unchanged (it reads every field, inputs included).
- An inclusion `$select` serves the host fields it names, adds their inputs it lacks, and strips the added inputs from the rows after the computation, unless the caller selected them or a path below them. A selection left with nothing to read reads the `preferredId` fields (or, without them, one other field) instead, stripped again.
- An exclusion `$select` serves every host field it does not exclude; an excluded input is read anyway and stripped.
- A host field is served only while the field and every input are visible to the caller (an object input: its whole subtree). An input that a projection policy narrows drops the field. Host fields that are not served are removed from the rows.

**Queries.** A host field may only be selected. A filter, `$sort`, `$groupBy`, `$having`, aggregate, calendar bucket or grouped `$select` naming it is rejected (HTTP 400) with the error code `FIELD_HOST_COMPUTED` and params `{ field, op }`. The reference does not compute host fields for `$count`, aggregate rows or nested relation rows.

**In `/meta`.** `fields[name]` is `{ "sortable": false, "filterable": false, "hostComputed": true, "readOnly": true }` (`readOnly` since atscript-db 0.1.209), and `type` serves `db.compute.host` as the input list. A host field the caller cannot be served (the field or an input hidden) is removed from both `fields` and `type`, since its input list would name a hidden field.

### Server-Managed Fields in Client Checks {#server-managed}

A client validates write payloads against the served type with the same database rules as the server ([client-side validation](https://db.atscript.dev/http/client#validation)). In an insert or a replace, a missing value is accepted for a server-managed field: one carrying `db.default`, `db.default.increment`, `db.default.uuid`, `db.default.now`, `db.default.store`, `db.column.version`, `db.compute`, `db.onUpdate.inc` or `db.column.derived`, and, in a replace, `db.onUpdate.now`. A missing `db.rel.FK` field is accepted too. A top-level `@meta.id` field stays required in a replace: it identifies the row. `fields[path].readOnly` does not make a field server-managed; the compiler keeps a writable view's own fields optional instead. These are the keys the served-annotation rule keeps.

## JS-Only Metadata {#js-only-metadata}

Some metadata carries JavaScript source as a string. It is valid JSON and is served unchanged, but evaluating it needs a JavaScript engine. A host or client without one ignores it; the server stays authoritative for everything it decides.

| Where                                                                                                                                                                                        | Carries                                                                        | Without a JavaScript engine                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `actions[].disabled` in `/meta`                                                                                                                                                              | The source of a row action's gate predicate, `(rows) => (boolean \| string)[]` | Use the per-row `$actions` / `$disabledReasons` verdicts; the server enforces the gate itself |
| `ui.form.validate`                                                                                                                                                                           | A form rule, `(value, data, context, entry, t) => boolean \| string`           | Skip it; server validation still runs                                                         |
| `ui.form.fn.*` (`title`, `submit.text`, `submit.disabled`, `label`, `description`, `hint`, `placeholder`, `disabled`, `hidden`, `readonly`, `value`, `classes`, `styles`, `options`, `attr`) | Computed form properties                                                       | Ignore them; the static annotations still apply                                               |
| `ui.table.fn.*` (`attr`, `classes`, `styles`)                                                                                                                                                | Computed per-row cell properties                                               | Ignore them                                                                                   |
| The `rule` of a transferable password policy (`@aooth/user`), sent in an authentication workflow's context, not in `/meta`                                                                   | `(v) => …`                                                                     | Skip the pre-check; the server checks every policy                                            |

## Implementation Checklist

A producer of served types and `/meta` must handle:

- [ ] `$v: 2` on the root
- [ ] Node keys: `optional` only when true, `id` / `origId` / `anon` per [Named types](#named-types)
- [ ] Every `kind`, with `tags` on every shape and `value` on literals
- [ ] Annotation values shaped by their spec (flag, single, several, `multiple`)
- [ ] Type references inside values as shallow targets
- [ ] One full node per payload id, `$ref` for later uses, `own: true` for uses that differ
- [ ] `refDepth`: no refs, full refs, shallow `{ id, metadata }` at a `.5` tail
- [ ] The served-annotation rule, with `db.compute` → `true` and `db.compute.host` → input list
- [ ] Terminal references and the inherited `db.rel.FK` marker
- [ ] `db.http.path` resolved per app: own mount on the root, canonical route on targets
- [ ] `fields` flags equal to what the query gate accepts
- [ ] View seals (`db.writeOnly`, `db.encrypted`) on view columns
- [ ] Writable views: one type, `fields[path].readOnly` on own fields, table identity and `versionColumn`, row-preserving refusal
- [ ] Host-computed fields: `computeHost(rows, ctx)` with `ctx.fields`, read planning, `FIELD_HOST_COMPUTED`, pruning of fields whose inputs are hidden

A consumer must handle:

- [ ] Rejecting any `$v` other than `2`; ignoring `$i18n` unless it translates
- [ ] Resolving `$ref` by payload id, cycles included; `own` entries as nodes of their own
- [ ] Restoring `origId` as the id, and no id for `anon` nodes
- [ ] Shallow targets as types without a body (fetch the target's `/meta` when needed)
- [ ] Treating absent optional envelope keys as unsupported
- [ ] Server-managed fields as optional in insert / replace checks
- [ ] Ignoring JS-only metadata when it has no JavaScript engine

## Next Steps

- [Serialization](/packages/typescript/serialization): the TypeScript API that writes and reads these payloads
- [Validation Specification](/plugin-development/validation-spec): validating data against a deserialized type
- [Runtime Metadata](/plugin-development/runtime-metadata): how metadata reads through references
- [GET /meta](https://db.atscript.dev/http/crud#get-meta), [Computed Columns](https://db.atscript.dev/views/computed-columns), [Writable Views](https://db.atscript.dev/views/writable-views) and [Host-Computed Fields](https://db.atscript.dev/views/host-computed) on db.atscript.dev: the database behaviour for users
