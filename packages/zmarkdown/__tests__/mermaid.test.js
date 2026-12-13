/* eslint-disable max-len */
const fs = require('fs')
const os = require('os')
const path = require('path')
const clone = require('clone')
const dedent = require('dedent')

const {
  defaultMdastConfig,
  renderAs,
} = require('../utils/renderer-tests')

const outputDir = path.join(process.env.DEST || os.tmpdir(), 'zmarkdown-mermaid-tests')

beforeEach(() => {
  fs.rmSync(outputDir, { recursive: true, force: true })
})

afterAll(() => {
  fs.rmSync(outputDir, { recursive: true, force: true })
})

// mermaid v13 is pure ESM and cannot be loaded by jest: inject a stub API whose
// behavior mimics mermaid v13's server-side `render(id, text)`
const mermaidStub = {
  initialize: () => {},
  render: async (id, text) => ({
    svg: `<svg id="${id}"><text>${text}</text></svg>`,
    diagramType: 'flowchart-v2'
  })
}

const mdastConfigWithMermaid = () => {
  const config = clone(defaultMdastConfig)
  config.mermaid = { outputDir, mermaid: mermaidStub }
  return config
}

const input = dedent`
  # A title

  \`\`\`mermaid
  graph TD; A-->B;
  \`\`\`

  Some text after.
`

test('latex: mermaid code block becomes an image pointing at a rendered SVG', async () => {
  const p = renderAs('latex')(mdastConfigWithMermaid())(input)

  const latex = await p
  expect(latex).toMatch(/\\image\{[^}]*mermaid-[a-f0-9]{16}\.svg\}/)
  expect(latex).not.toContain('CodeBlock}{mermaid}')

  const svgFile = fs.readdirSync(outputDir).find(f => f.endsWith('.svg'))
  expect(svgFile).toBeTruthy()
  expect(fs.readFileSync(path.join(outputDir, svgFile), 'utf8')).toContain('<svg')
})

test('latex: without an output dir, mermaid blocks stay code blocks', async () => {
  const p = renderAs('latex')(clone(defaultMdastConfig))(input)

  const latex = await p
  expect(latex).toContain('\\begin{CodeBlock}{mermaid}')
  expect(latex).not.toMatch(/\\image\{[^}]*mermaid-/)
  expect(fs.existsSync(outputDir)).toBe(false)
})

test('html: by default mermaid blocks are left as code blocks', async () => {
  const p = renderAs('html')(clone(defaultMdastConfig))(input)

  const html = await p
  expect(html).toContain('language-mermaid')
  expect(html).not.toMatch(/<img[^>]*mermaid-/)
  expect(fs.existsSync(outputDir)).toBe(false)
})

test('html (epub): optionally render mermaid blocks as images of SVG files', async () => {
  const p = renderAs('html')(mdastConfigWithMermaid())(input)

  const html = await p
  expect(html).toMatch(/<img src="[^"]*mermaid-[a-f0-9]{16}\.svg"/)
  expect(html).not.toContain('language-mermaid')
})
