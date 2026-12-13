import syntax, { parseGridTable, gridTableCellSource, renderGridTable } from 'micromark-extension-grid-tables'

// The micromark extension emits a single `gridTable` token spanning the whole
// table (see micromark-extension-grid-tables). The inner `gridTableLine` and
// `lineEnding` tokens are ignored here.
//
// fromMarkdown turns the `gridTable` token into a `gridTable` mdast node (with
// `data.hName: 'table'` and the token's position) and stashes the raw source of
// the table (recovered with `sliceSerialize`) on a WeakMap. The transformer
// returned by the plugin then builds the children of the node — `tableHeader`
// parts (`thead`/`tbody`), `tableRow` rows (`tr`) and `tableCell` cells
// (`th`/`td` with `colSpan`/`rowSpan` hProperties) — from that raw source, and
// parses each cell's content as markdown blocks. toMarkdown serializes a
// `gridTable` node back to grid table source with `renderGridTable`.

function fromMarkdown (rawTables) {
  return {
    enter: {
      gridTable: enterGridTable
    },
    exit: {
      gridTable: exitGridTable
    }
  }

  function enterGridTable (token) {
    this.enter({
      type: 'gridTable',
      children: [],
      data: {
        hName: 'table'
      }
    }, token)
  }

  function exitGridTable (token) {
    const node = this.stack[this.stack.length - 1]
    rawTables.set(node, this.sliceSerialize(token))
    this.exit(token)
  }
}

function toMarkdown () {
  return {
    handlers: {
      gridTable: handleGridTable
    }
  }

  function handleGridTable (node, _, state, info) {
    const tracker = state.createTracker(info)
    const exit = state.enter('gridTable')
    // Cell content is written raw: cell boundaries are computed from column
    // positions when parsing, so escaping would corrupt the round trip.
    const unsafe = state.unsafe
    state.unsafe = []
    const value = tracker.move(renderGridTable(node, (cell) => cell.children
      .map((child) => state.handle(child, cell, state, info))
      .join('\n\n')))
    state.unsafe = unsafe
    exit()
    return value
  }
}

export default function gridTablesPlugin () {
  const processor = this
  const rawTables = new WeakMap()
  const cellSources = new WeakMap()

  const data = this.data()

  function add (field, value) {
    if (data[field]) data[field].push(value)
    else data[field] = [value]
  }

  // Inject handlers
  add('micromarkExtensions', syntax())
  add('fromMarkdownExtensions', fromMarkdown(rawTables))
  add('toMarkdownExtensions', toMarkdown())

  return transformer

  function transformer (tree) {
    fill(tree)
  }

  function fill (node) {
    if (node.type === 'gridTable' && rawTables.has(node)) {
      const raw = rawTables.get(node)
      rawTables.delete(node)
      node.children = buildGridTable(raw)
    }

    const children = node.children
    if (!children) return

    for (let i = 0; i < children.length; i++) {
      const child = children[i]
      if (child.type === 'tableCell' && cellSources.has(child)) {
        const source = cellSources.get(child)
        cellSources.delete(child)
        const subTree = processor.parse(source)
        fill(subTree)
        child.children = subTree.children
      } else {
        fill(child)
      }
    }
  }

  // Generate the mdast skeleton (parts, rows, cells) of a grid table from its
  // raw source. Cell children are filled later by `fill`, as they need to be
  // parsed as markdown blocks.
  function buildGridTable (raw) {
    const table = parseGridTable(raw)
    const hasHeader = table._parts.length > 1
    const parts = []

    table._parts.forEach((part, p) => {
      const partElt = {
        type: 'tableHeader',
        children: [],
        data: {
          hName: (hasHeader && p === 0) ? 'thead' : 'tbody'
        }
      }
      part._rows.forEach((row, r) => {
        const rowElt = {
          type: 'tableRow',
          children: [],
          data: {
            hName: 'tr'
          }
        }
        row._cells.forEach((cell) => {
          const cellElt = {
            type: 'tableCell',
            children: [],
            data: {
              hName: (hasHeader && p === 0) ? 'th' : 'td',
              hProperties: {
                colSpan: cell._colSpan,
                rowSpan: cell._rowSpan
              }
            }
          }

          const endLine = r + cell._rowSpan
          if (cell._rowSpan > 1 && endLine - 1 < part._rows.length) {
            for (let rs = 1; rs < cell._rowSpan; rs++) {
              for (let cc = 0; cc < part._rows[r + rs]._cells.length; cc++) {
                const other = part._rows[r + rs]._cells[cc]
                if (cell._startPosition === other._startPosition &&
                cell._endPosition === other._endPosition &&
                cell._colSpan === other._colSpan &&
                cell._rowSpan === other._rowSpan &&
                cell._lines === other._lines) {
                  part._rows[r + rs]._cells.splice(cc, 1)
                }
              }
            }
          }

          cellSources.set(cellElt, gridTableCellSource(cell))
          rowElt.children.push(cellElt)
        })
        partElt.children.push(rowElt)
      })
      parts.push(partElt)
    })

    return parts
  }
}
