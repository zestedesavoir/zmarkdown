import { markdownLineEnding } from 'micromark-util-character'
import { codes } from 'micromark-util-symbol'

export { parseGridTable, gridTableCellSource, renderGridTable } from './table.js'

const separationLineRegex = /^\+-[-+]+-\+$/
const headerLineRegex = /^\+=[=+]+=\+$/
const totalMainLineRegex = /^((\+)|(\|)).+((\|)|(\+))$/

function isSeparationLine (line) {
  return separationLineRegex.test(line)
}

function isHeaderLine (line) {
  return headerLineRegex.test(line)
}

function isTotalMainLine (line) {
  return totalMainLineRegex.test(line)
}

/**
 * Create an extension for `micromark` to enable grid tables syntax.
 *
 * A grid table is a flow construct made of lines starting with `+` or `|`,
 * framed by separation lines (`+---+`). It starts with a separation line and
 * ends at the last separation line of the run, with at least three lines in
 * between (so at least one row).
 *
 * Emitted tokens:
 *
 * * `gridTable` (enter/exit): spans the whole table, from the first `+` of the
 *   opening separation line to the end of the last table line (the final line
 *   ending is not included). The raw source of the table can be recovered with
 *   `sliceSerialize` on this token.
 * * `gridTableLine` (enter/exit): one per table line, wrapping the consumed
 *   characters of that line (without its line ending).
 * * `lineEnding` (enter/exit): the standard line ending token, for each line
 *   ending consumed inside the table.
 *
 * @returns {object}
 *   Extension for `micromark` that can be passed in `extensions`, to
 *   enable grid tables syntax.
 */
export default function micromarkGridTables () {
  return {
    flow: {
      [codes.plusSign]: [{
        name: 'gridTable',
        tokenize: tokenizeGridTable,
        concrete: true
      }]
    }
  }
}

/**
 * @this {import('micromark-util-types').TokenizeContext}
 */
function tokenizeGridTable (effects, ok, nok) {
  let hasHeader = false
  let totalLines = 0
  let lineBuffer = ''
  let pendingLines = 0
  let pendingHeader = false

  // Partial construct, used with `effects.attempt`: consumes the line ending
  // plus the following table lines, up to and including the next separation
  // line. It fails (and rolls back) when the run of table lines starting at
  // the next line contains no separation line, meaning those lines do not
  // belong to the table.
  const continuation = { tokenize: tokenizeContinuation, partial: true }

  return start

  function start (code) {
    if (code !== codes.plusSign) return nok(code)
    effects.enter('gridTable')
    effects.enter('gridTableLine')
    lineBuffer = String.fromCodePoint(code)
    effects.consume(code)
    return firstLine
  }

  // Consume the first line: it must be a separation line.
  function firstLine (code) {
    if (code === codes.eof || markdownLineEnding(code)) {
      effects.exit('gridTableLine')
      if (!isSeparationLine(lineBuffer.trimEnd())) return nok(code)
      totalLines = 1
      if (code === codes.eof) return finish(code)
      return atLineEnding(code)
    }
    lineBuffer += String.fromCodePoint(code)
    effects.consume(code)
    return firstLine
  }

  // At the (unconsumed) line ending of the last consumed table line: try to
  // consume the following lines as part of the table.
  function atLineEnding (code) {
    if (code === codes.eof) return finish(code)
    return effects.attempt(continuation, onContinuation, onNoContinuation)(code)
  }

  function onContinuation (code) {
    totalLines += pendingLines
    hasHeader = pendingHeader
    return atLineEnding(code)
  }

  function onNoContinuation (code) {
    return finish(code)
  }

  function finish (code) {
    effects.exit('gridTable')
    return totalLines >= 3 ? ok(code) : nok(code)
  }

  function tokenizeContinuation (effects, ok, nok) {
    let seenHeader = hasHeader
    let buffer = ''
    return lineEnding

    function lineEnding (code) {
      if (code === codes.eof) return nok(code)
      effects.enter('lineEnding')
      effects.consume(code)
      effects.exit('lineEnding')
      return lineStart
    }

    function lineStart (code) {
      if (code === codes.eof || markdownLineEnding(code)) return nok(code)
      effects.enter('gridTableLine')
      buffer = String.fromCodePoint(code)
      effects.consume(code)
      return content
    }

    function content (code) {
      if (code === codes.eof || markdownLineEnding(code)) {
        effects.exit('gridTableLine')
        const line = buffer.trimEnd()
        if (!isTotalMainLine(line)) return nok(code)
        if (isHeaderLine(line)) {
          // A table can't have 2 headers
          if (seenHeader) return nok(code)
          seenHeader = true
        }
        pendingLines++
        if (isSeparationLine(line)) {
          pendingHeader = seenHeader
          return ok(code)
        }
        if (code === codes.eof) return nok(code)
        effects.enter('lineEnding')
        effects.consume(code)
        effects.exit('lineEnding')
        return lineStart
      }
      buffer += String.fromCodePoint(code)
      effects.consume(code)
      return content
    }
  }
}
