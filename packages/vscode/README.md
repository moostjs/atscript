<h1 align="center">Atscript VS Code Extension</h1>

<p align="center">
  <strong>Define your models once</strong> — get TypeScript types, runtime validation, and DB metadata from a single <code>.as</code> model.
</p>

<p align="center">
  <a href="https://atscript.dev">Documentation</a> · <a href="https://atscript.dev/packages/vscode/">VSCode Extension Guide</a>
</p>

---

First-class editor support for Atscript (`.as`) files in Visual Studio Code. Powered by a full LSP implementation backed by `@atscript/core`.

![Preview](https://raw.githubusercontent.com/moostjs/atscript/main/packages/vscode/as-demo.png)

## Installation

1. Open **VS Code**
2. Go to **Extensions** (`Ctrl+Shift+X`)
3. Search for `"Atscript"` and install

> **Note:** install `@atscript/core` in the folder you open in VS Code (`npm install -D @atscript/core`). A global installation is not found. Without it, only syntax highlighting works: no diagnostics, completions or go-to-definition.

## Features

- **Syntax highlighting** — full grammar for `.as` files
- **Autocomplete** — context-aware suggestions for annotations, types, imports, and keywords
- **Hover tooltips** — inline docs for annotations with argument types
- **Diagnostics** — real-time error and warning reporting
- **Go to definition** — navigate to declarations across files
- **Find references** — locate all usages of a type or field
- **Rename** — change the name of a type or field in all `.as` files
- **Signature help** — annotation argument signatures
- **Auto-generate `.d.ts`** — writes the type declarations on save, when `atscript.config.*` lists the TypeScript plugin
- **Config watching** — reloads when an `atscript.config.*` file (any format) is edited, created or deleted

## Documentation

- [VSCode Extension Guide](https://atscript.dev/packages/vscode/)
- [Full Atscript Documentation](https://atscript.dev)
- [Atscript DB](https://db.atscript.dev)
- [Atscript UI](https://ui.atscript.dev)

## Feedback

Report issues or contribute on [GitHub](https://github.com/moostjs/atscript).

## License

MIT
