# Ecosystem

The Atscript stack is built on three layers:

- **`.as` files** — the single source of truth for data models, metadata, and validation rules.
- **HTTP / API runtime** — [wooksjs](https://wooks.moost.org) and [moostjs](https://moost.org) carry routing, controllers, decorators, and adapters in TypeScript; in Java it is Spring Boot.
- **Everything else is generated from the model** — TypeScript types or Java records, runtime validation, DB schema, REST endpoints, forms, smart tables, and multi-step workflow flows all derive from your `.as` files.

<RoadmapVisual />

## Status labels

- **Available today** — documented and production-ready.
- **Planned** — directionally important, not yet shipped.
- **Early** — available to explore, docs or workflow may be incomplete.

## Get started

- [TypeScript Quick Start](/packages/typescript/quick-start)
- [Java Quick Start](https://java.atscript.dev/guide/quick-start)
- [DB Quick Start](https://db.atscript.dev/guide/quick-start)
- [UI Quick Start](https://ui.atscript.dev/guide/quick-start)
- [OData Quick Start](https://odata.atscript.dev/guide/quick-start)
- [Why Atscript?](/packages/typescript/why-atscript)
