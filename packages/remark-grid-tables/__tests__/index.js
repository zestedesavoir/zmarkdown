/* eslint-disable max-len */
import {readFileSync as file} from 'fs'
import {join} from 'path'
import {fileURLToPath} from 'url'
import {unified} from 'unified'
import dedent from 'dedent'
import reParse from 'remark-parse'
import stringify from 'rehype-stringify'
import remark2rehype from 'remark-rehype'
import stringifyRemark from 'remark-stringify'

import plugin from '../lib/index'

const here = fileURLToPath(new URL('.', import.meta.url))

const render = text => unified()
  .use(reParse)
  .use(plugin)
  .use(remark2rehype)
  .use(stringify)
  .processSync(text)

const compiler = text => unified()
  .use(reParse)
  .use(stringifyRemark)
  .use(plugin)
  .processSync(text)

test('grid-table', () => {
  const {value} = render(file(join(here, 'grid-tables.md')))
  expect(value).toMatchSnapshot()
})

test('grid-table double', () => {
  const {value} = render(file(join(here, 'grid-tables.double.md')))
  expect(value).toMatchSnapshot()
})

test('regression: grid table in fenced code block', () => {
  const {value} = render(`
\`\`\`
+---+---+---+
| A | B | C |
+===+===+===+
| D | E     |
|   +---+---+
|   | F | G |
+---+---+---+
\`\`\`
`)

  expect(value).toMatchSnapshot()
})

test('regression: grid table in non-fenced code block', () => {
  const {value} = render(`
    +---+---+---+
    | A | B | C |
    +===+===+===+
    | D | E     |
    |   +---+---+
    |   | F | G |
    +---+---+---+
`)

  expect(value).toMatchSnapshot()
})

test('regression: should not crash with two spaces on the next line', () => {
  const {value} = render(dedent`
    +----+----+
    + :) | :) +
    +----+----+
    ··
    `.replace(/·/g, ' '))

  expect(value).toMatchSnapshot()
})

test('regression: should be parsed with two spaces on last line', () => {
  const {value: base} = render(dedent`
    +----+----+
    + :) | :) +
    +----+----+

    hello
    `)

  const {value} = render(dedent`
    +----+----+
    + :) | :) +
    +----+----+··

    hello
    `.replace(/·/g, ' '))

  expect(value).toBe(base)
})

test('regression: should not crash with leading space', () => {
  const {value: base} = render(dedent`
    a
    +---+
    | b |
    +---+

    hello
    `)

  const {value} = render(dedent`
    a·
    +---+
    | b |
    +---+

    hello
    `.replace(/·/g, ' '))

  expect(value).toBe(base)
})

test('regression: should not crash when followed by "sth<space>"', () => {
  const {value: base} = render(dedent`
    +---+
    | A |
    +===+
    | B |
    +---+
    <-
    bug
    `)

  const {value} = render(dedent`
    +---+
    | A |
    +===+
    | B |
    +---+
    <-·
    bug
    `.replace(/·/g, ' '))

  expect(value).toBe(base)
})

test('regression: should ignore spaces at the right of the table', () => {
  const {value: base} = render(dedent`
    +---+
    | A |
    +===+
    | B |
    +---+

    `)

  const {value} = render(dedent`
    +---+
    | A |
    +===+···
    | B |·
    +---+

    `.replace(/·/g, ' '))

  expect(value).toBe(base)
})

test('regression: handles east asian ambiguous width', () => {
  const {value: base} = render(dedent`
    +---+
    | ï |
    +---+
  `)

  const {value: test1} = render(dedent`
    +---+
    | é |
    +---+
  `)

  const {value: test2} = render(dedent`
    +---+
    | Ê |
    +---+
  `)

  const {value: test3} = render(dedent`
    +---+
    | ﬂ |
    +---+
  `)

  const {value: test4} = render(dedent`
    +---+
    | ¯ |
    +---+
  `)

  expect(test1).toBe(base.replace('ï', 'é'))
  expect(test2).toBe(base.replace('ï', 'Ê'))
  expect(test3).toBe(base.replace('ï', 'ﬂ'))
  expect(test4).toBe(base.replace('ï', '¯'))
})

test('distinguish between tables of the same width', () => {
  const {value: test1} = render(dedent`
    +---+---+---+
    | 1 | 2 | 3 |
    +---+---+---+
    |   | a     |
    +---+---+---+
    |     b |   |
    +-------+---+
  `)

  const {value: test2} = render(dedent`
    +---+---+---+
    | 1 | 2 | 3 |
    +---+---+---+
    |   | a     |
    +---+-------+
    | b |       |
    +---+-------+
  `)

  expect(test1).not.toEqual(test2)
})

test('indentation in code blocks - simple example', () => {
  const {value} = render(dedent`
    +----------------+---------+
    | Code           | Block   |
    +----------------+---------+
    | \`\`\`python      | Another |
    | def echo(str): | thing   |
    |   print(str)   | here    |
    | \`\`\`            | maybe?  |
    +----------------+---------+
  `)

  expect(value).toMatchSnapshot()
})

test('indentation in code blocks - negative indent', () => {
  const {value} = render(dedent`
    +-----------------+---------+
    | Code            | Block   |
    +-----------------+---------+
    | \`\`\`python       | Another |
    |  def echo(str): | thing   |
    | print(str)      | here    |
    | \`\`\`             | maybe?  |
    +-----------------+---------+
  `)

  expect(value).toMatchSnapshot()
})

test('handles Cyrillic script', () => {
  const {value: test1} = render(dedent`
    +---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+
    | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z | z |
    +---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+
    | А | Б | В | Г | Д | Е | Ё | Ж | З | И | Й | К | Л | М | Н | О | П | Р | С | Т | У | Ф | Х | Ц | Ч | Ш | Щ | Ъ | Ы | Ь | Э | Ю | Я |
    +---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+
    | а | б | в | г | д | е | ё | ж | з | и | й | к | л | м | н | о | п | р | с | т | у | ф | х | ц | ч | ш | щ | ъ | ы | ь | э | ю | я |
    +---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+---+
  `)

  const {value: test2} = render(dedent`
    +-----+
    | abc |
    +-----+
    | ѥръ |
    +-----+
  `)

  const {value: test3} = render(dedent`
    +---+
    | Ӂ |
    +---+
  `)

  const {value: test4} = render(dedent`
    +---+---+
    | z | z |
    +---+---+
    | Ӽ | ӽ |
    +---+---+
    | Ў | ў |
    +---+---+
  `)

  expect(test1).toMatchSnapshot()
  expect(test2).toMatchSnapshot()
  expect(test3).toMatchSnapshot()
  expect(test4).toMatchSnapshot()
})

test('stringify', () => {
  const fileExample = file(join(here, 'grid-tables.md'))
  const {value} = render(fileExample)
  const {value: value2} = render(compiler(fileExample).value)
  expect(value).toBe(value2)
})
