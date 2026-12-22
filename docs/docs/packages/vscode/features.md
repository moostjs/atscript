# Features

## Syntax Highlighting

The extension provides full TextMate grammar support for `.as` files. Syntax highlighting works immediately after installation — **no dependencies required**.

Highlighted elements include:

- **Keywords** — `import`, `export`, `from`, `type`, `interface`, `annotate`, `as`
- **Type and interface names** — entity declarations
- **Annotations** — `@name` and `@namespace.name` patterns
- **Annotation arguments** — strings, numbers, booleans (`true`, `false`), `null`, `undefined`
- **Properties** — required (`name:`) and optional (`name?:`) with distinct styling
- **Operators** — `|`, `&`, `=`
- **Comments** — line (`//`) and block (`/* */`)
- **Import paths** — string literals in import statements
- **Strings** — single and double quoted

### File Nesting

The extension automatically configures VSCode to nest generated `.as.d.ts` files under their corresponding `.as` files in the Explorer panel:

```
src/
  models/
    user.as
      └─ user.as.d.ts  ← nested automatically
```

## IntelliSense

::: info Requires `@atscript/core`
IntelliSense and all features below require `@atscript/core` to be installed in your project root. See [Installation](/packages/vscode/installation).
:::

The extension provides context-aware completions triggered by typing or by specific characters (`` ` ``, `@`, `.`, `,`, `{`, `'`, `"`).

### Keyword Completions

At the top level of an `.as` file, the extension suggests:

- `import`, `export`, `annotate`, `interface`, `type`
- After `export`: `annotate`, `interface`, `type`

### Annotation Completions

When typing `@`, all available annotations are suggested based on the current context (interface-level vs. property-level). For namespaced annotations like `@meta.label`, typing the dot triggers a follow-up suggestion for the second part.

Annotation arguments are also completed — predefined allowed values appear for each argument position, and boolean arguments suggest `true`/`false`. Type-reference arguments suggest type names, and query expressions or field-name strings suggest fields — plugins decide which types and fields apply (see [Editor Support for Arguments](/plugin-development/annotation-system#editor-support-for-arguments)).

### Type Completions

When typing in a type position (after `:`, `=`, `|`, `&`), the extension suggests:

- All declared types and interfaces in the current file
- All imported types
- All primitive types from the configuration
- **Exported types from other workspace files** — selecting one automatically adds the import statement

### Import Completions

Inside `import { ... }`, the extension suggests exported symbols from the target file, excluding symbols already imported, including the types its `export annotate` blocks re-export. Inside the `from '...'` path, it provides file system completions for `.as` files and directories.

### Property Chain Completions

For nested property access (e.g., `address.city`), the extension resolves the type chain and suggests valid sub-properties. This also works inside `annotate` blocks for deep property annotations.

## Diagnostics

The extension reports errors in real-time as you type, with a short debounce delay for performance.

**Errors** reported include:

- Syntax errors
- Unknown identifiers (unresolved type references)
- Invalid annotations (wrong context or arguments)
- Unknown properties in `annotate` blocks

**Hints** include:

- Unused tokens — displayed as faded/dimmed text, helping you identify dead code

Diagnostics update automatically when related files change. If you modify a type that other files import, those files are re-validated too — directly or through other files. The same goes for `.as` files changed, created or deleted on disk while they are not open (a `git checkout`, a generator): the file is checked again (its problems cleared when it was deleted), and so is every file importing it, directly or not, including those whose import of it failed (`"./b" not found`). The problems shown are always those `asc` reports for the same files, each once.

## Navigation

### Go to Definition

`Cmd+Click` (macOS) or `Ctrl+Click` (Windows/Linux) on any type reference to jump to its declaration. Works across files for imported types, also through the files re-exporting them (`export annotate`).

### Find References

Right-click a type, interface or property name and select **"Find All References"** to see every usage across the workspace.

### Rename Symbol

Right-click a type, interface or property name and select **"Rename Symbol"** (`F2`) to rename it and update all references across files.

A property is followed wherever it is named: type paths (`User.address.city`), `annotate` entries, and annotation arguments that name fields — also through interfaces that extend its own, type aliases and `annotate … as` copies. A property of the same name in another type is left alone. When a path names the properties of several types at once — `U.name` with `type U = A | B`, or a merge `A & B` of two types having it —, renaming one of them renames them all.

## Hover Information

Hover over an annotation to see its documentation, including argument types and descriptions. Hover over a type reference to see the documentation from its definition, and the type-level annotations of the type it names (an interface, a type, an `annotate … as` copy) as the build reads them: its own, with those of the `annotate` blocks on it over them, wherever the blocks are.

## Signature Help

When typing annotation arguments, the extension shows parameter signatures — argument names, types, and positions. Triggered automatically when typing `,` or space inside annotation parentheses.

## Auto `.d.ts` Generation

Every time you save an `.as` file, the extension automatically generates the corresponding `.as.d.ts` TypeScript declaration file. This keeps your type declarations in sync without manual build steps.

## Config Watching

The extension watches `atscript.config.*` files (`.js`, `.ts`, `.mjs`, `.mts`, `.cjs`, `.cts`). When a config file is edited, created or deleted, the language server reloads it and re-checks the affected `.as` files to pick up new annotations, primitives, and plugins. See [Config Reloading](/packages/vscode/configuration#config-reloading).
