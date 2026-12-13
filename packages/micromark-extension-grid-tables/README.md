# micromark-extension-grid-tables

A [micromark](https://github.com/micromark/micromark) extension to support
[zmarkdown](https://github.com/zestedesavoir/zmarkdown) grid tables syntax.

Grid tables are flow constructs made of lines starting with `+` or `|`,
framed by separation lines such as `+---+---+`. A table starts with a
separation line, contains at least one row, and ends with a separation line:

```markdown
+-------+-------+
| A     | B     |
+=======+=======+
| C     | D     |
+-------+-------+
```

The first row can be a header when the table is closed by a header line
(`+===+===+`).

## Tokens

The extension emits the following token stream for a grid table:

* `gridTable` (enter/exit): spans the whole table, from the first `+` of the
  opening separation line to the end of the last line of the table (the final
  line ending is not included). The raw source of the table can be recovered
  with `sliceSerialize` on this token.
* `gridTableLine` (enter/exit): one per table line, wrapping the consumed
  characters of that line (without its line ending).
* `lineEnding` (enter/exit): the standard micromark line ending token, for
  each line ending consumed inside the table.

Example, for `+---+\n| A |\n+---+\n`:

```js
enter gridTable
  enter gridTableLine … exit gridTableLine   // "+---+"
  enter lineEnding … exit lineEnding
  enter gridTableLine … exit gridTableLine   // "| A |"
  enter lineEnding … exit lineEnding
  enter gridTableLine … exit gridTableLine   // "+---+"
exit gridTable
```

When used through `remark-parse`, the `gridTable` token is turned into a
`gridTable` mdast node (see `remark-grid-tables`); the `gridTableLine` and
`lineEnding` tokens carry no mdast meaning and are ignored.

## Usage

```js
import {micromark} from 'micromark'
import micromarkGridTables from 'micromark-extension-grid-tables'
import micromarkGridTablesHtml from 'micromark-extension-grid-tables/lib/html.js'

const output = micromark('+---+\n| A |\n+---+\n', {
  extensions: [micromarkGridTables()],
  htmlExtensions: [micromarkGridTablesHtml]
})
```

## API

This package exports the following identifiers:

* `default` (micromark extension)
* `parseGridTable(raw)`: parse the raw source of a grid table into a
  structure of parts, rows and cells
* `gridTableCellSource(cell)`: get the markdown source of a parsed cell
* `renderGridTable(gridNode, cellSource)`: render a `gridTable` mdast node
  back to grid table source

This package also exports `lib/html.js`, an HTML extension for direct
micromark usage (cells are rendered with their raw, HTML-escaped source).
