import { parseGridTable, gridTableCellSource } from './table.js'

/**
 * Create an extension for `micromark` to support grid tables when serializing
 * to HTML.
 *
 * The `gridTable` enter token starts a buffer so the inner `gridTableLine`
 * and `lineEnding` tokens are discarded; the `gridTable` exit token then reads
 * the raw source of the whole table with `sliceSerialize` and renders it as a
 * `<table>`.
 *
 * Cells are rendered with their raw markdown source, HTML-escaped: inline
 * parsing of cell content is the responsibility of the mdast layer.
 *
 * @returns {object}
 *   Extension for `micromark` that can be passed in `htmlExtensions`, to
 *   support grid tables when serializing to HTML.
 */
export default {
  enter: {
    gridTable: start
  },
  exit: {
    gridTable: end
  }
}

/**
 * @this {import('micromark-util-types').CompileContext}
 */
function start () {
  this.buffer()
}

/**
 * @this {import('micromark-util-types').CompileContext}
 */
function end (token) {
  const raw = this.sliceSerialize(token)
  this.resume()
  this.tag(toHtml(parseGridTable(raw)))
}

function escape (value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function toHtml (table) {
  const hasHeader = table._parts.length > 1
  let html = '<table>'

  table._parts.forEach((part, p) => {
    const isHead = hasHeader && p === 0
    html += isHead ? '<thead>' : '<tbody>'
    part._rows.forEach((row) => {
      html += '<tr>'
      row._cells.forEach((cell) => {
        const tag = isHead ? 'th' : 'td'
        html += `<${tag} colspan="${cell._colSpan}" rowspan="${cell._rowSpan}">`
        html += escape(gridTableCellSource(cell))
        html += `</${tag}>`
      })
      html += '</tr>'
    })
    html += isHead ? '</thead>' : '</tbody>'
  })

  html += '</table>'
  return html
}
