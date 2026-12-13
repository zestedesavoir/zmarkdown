# remark-mermaid

This plugin detects ```` ```mermaid ```` code blocks, renders them to SVG **server-side**
with [mermaid v13](https://mermaid.js.org/intro/v13-alpha) (which does not need a
headless browser in Node), writes the SVG files to a directory and replaces the code
block with an `image` node pointing at the generated file.

Downstream renderers then handle the diagram as a regular image: rebber emits an
`\image{...}` (LaTeX) node, and the HTML renderer emits an `<img>` tag (useful for
EPUB generation).

## Installation

```bash
npm install remark-mermaid
```

## Usage

```javascript
const unified = require('unified')
const remarkParse = require('remark-parse')
const remarkMermaid = require('remark-mermaid')

unified()
  .use(remarkParse)
  .use(remarkMermaid, {
    outputDir: './img/mermaid' // feature is inactive without an outputDir
  })
  .process(markdown)
```

## Options

- `disabled` (boolean, default `false`): force the plugin off.
- `outputDir` (string, default `null`): directory where SVG files are written.
  The plugin does nothing unless this is set.
- `filePrefix` (string, default `'mermaid'`): prefix of the generated file names
  (`<filePrefix>-<sha256-of-source>.svg`). Identical diagrams share the same file.
- `mermaidConfig` (object, default `{}`): extra configuration passed to
  `mermaid.initialize` (e.g. `{ theme: 'neutral' }`).
- `mermaid` (object, default: the `mermaid` package itself): mermaid API object to
  use. Mostly useful to inject a custom instance (e.g. `createMermaid()`) or a stub
  in tests.

If a diagram fails to render, the code block is left untouched and a message is
attached to the vfile.
