import {micromark} from 'micromark'
import micromarkGridTables from '../lib/index'
import micromarkGridTablesHtml from '../lib/html'

const renderString = (fixture) =>
  micromark(fixture, {
    extensions: [micromarkGridTables()],
    htmlExtensions: [micromarkGridTablesHtml]
  })

const specificationTests = {
  'simple table': [
    '+---+\n| A |\n+---+\n',
    '<table><tbody><tr><td colspan="1" rowspan="1">A</td></tr></tbody></table>\n'
  ],
  'table with header': [
    '+---+---+\n| A | B |\n+===+===+\n| C | D |\n+---+---+\n',
    '<table><thead><tr><th colspan="1" rowspan="1">A</th><th colspan="1" rowspan="1">B</th></tr></thead><tbody><tr><td colspan="1" rowspan="1">C</td><td colspan="1" rowspan="1">D</td></tr></tbody></table>\n'
  ],
  'multi-line cells': [
    '+---+---+\n| A | B |\n| C | D |\n+---+---+\n',
    '<table><tbody><tr><td colspan="1" rowspan="1">A\nC</td><td colspan="1" rowspan="1">B\nD</td></tr></tbody></table>\n'
  ],
  'not a table: single separation line': [
    '+---+\n',
    '<p>+---+</p>\n'
  ],
  'not a table: two separation lines': [
    '+---+\n+---+\n',
    '<p>+---+\n+---+</p>\n'
  ],
  'not a table: no closing separation line': [
    '+---+\n| A |\n',
    '<p>+---+\n| A |</p>\n'
  ],
  'not a table: two headers': [
    '+---+\n| A |\n+===+\n| B |\n+===+\n',
    '<p>+---+\n| A |\n+===+\n| B |\n+===+</p>\n'
  ],
  'not a table: starts with content': [
    '+--- A ---+\n',
    '<p>+--- A ---+</p>\n'
  ],
  'table interrupts a paragraph': [
    'text\n+---+\n| A |\n+---+\n',
    '<p>text</p>\n<table><tbody><tr><td colspan="1" rowspan="1">A</td></tr></tbody></table>\n'
  ],
  'content after the table': [
    '+---+\n| A |\n+---+\nhello\n',
    '<table><tbody><tr><td colspan="1" rowspan="1">A</td></tr></tbody></table>\n<p>hello</p>\n'
  ],
  'trailing table line is not part of the table': [
    '+---+\n| A |\n+---+\n| B |\nhello\n',
    '<table><tbody><tr><td colspan="1" rowspan="1">A</td></tr></tbody></table>\n<p>| B |\nhello</p>\n'
  ],
  'table in a fenced code block': [
    '```\n+---+\n| A |\n+---+\n```\n',
    '<pre><code>+---+\n| A |\n+---+\n</code></pre>\n'
  ],
  'table in an indented code block': [
    '    +---+\n    | A |\n    +---+\n',
    '<pre><code>+---+\n| A |\n+---+\n</code></pre>\n'
  ],
  'table in a block quote': [
    '> +---+\n> | A |\n> +---+\n',
    '<blockquote><table><tbody><tr><td colspan="1" rowspan="1">A</td></tr></tbody></table>\n</blockquote>\n'
  ],
  'list with plus marker is not a table': [
    '+ item\n',
    '<ul>\n<li>item</li>\n</ul>\n'
  ],
  'trailing spaces are ignored': [
    '+---+  \n| A |  \n+---+  \n',
    '<table><tbody><tr><td colspan="1" rowspan="1">A</td></tr></tbody></table>\n'
  ]
}

describe('conforms to the specification', () => {
  for (const test in specificationTests) {
    it(test, () => {
      const [input, expectedOutput] = specificationTests[test]
      const output = renderString(input)

      expect(output).toEqual(expectedOutput)
    })
  }
})
