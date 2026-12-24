# Atscript documentation site

VitePress site published at https://atscript.dev. The pages of the database, UI and OData packages live on their own sites (`db.`, `ui.`, `odata.atscript.dev`) in their own repositories; link there, do not repeat them.

## Commands

Run them in `docs/`:

- `pnpm dev`: dev server
- `pnpm build`: static site (fails on a dead link)
- `pnpm serve`: preview of the built site

## Structure

```
docs/docs/
├── .vitepress/
│   ├── config.ts      nav, search, Atscript grammar for code blocks
│   ├── sidebar.ts     the menu: every page is listed here once
│   └── theme/         theme and home page
├── index.md           home page
├── ai-skill.md        the skill for AI agents
├── packages/
│   ├── typescript/       the language and the TypeScript side
│   ├── moost-validator/  Atscript in Moost
│   └── vscode/           the VS Code extension
├── plugin-development/   for authors of plugins
└── public/_redirects     old addresses
```

| Source                      | Pages                                                  |
| --------------------------- | ------------------------------------------------------ |
| `packages/core/src/`        | `packages/typescript/` (language), `plugin-development/` |
| `packages/typescript/src/`  | `packages/typescript/`                                 |
| `packages/unplugin/src/`    | `packages/typescript/build-setup.md`, `plugin-options.md` |
| `packages/moost-validator/` | `packages/moost-validator/`                            |
| `packages/vscode/`          | `packages/vscode/`                                     |

## Rules

- Write for the reader of the section: app developers in `packages/`, plugin authors in `plugin-development/`. Short sentences, plain words, terms explained or linked where they first appear.
- A page is one kind: a guide, a reference or an explanation. Each fact stands on one page; others link to it.
- Describe the current behaviour only: no versions, history or plans, and no internals.
- Every example must compile and run as shown. Say which file a block is.
- A new page needs a line in `sidebar.ts`. A page that moves or goes away needs a line in `public/_redirects`; anchors that other pages use stay (`## Heading {#anchor}`).
- Code blocks of `.as` files use the language tag `atscript`.
- Do not run a formatter on the pages: it changes tables and code blocks.
