/* global afterAll, beforeEach, describe, expect, test */
import fs from 'fs'
import os from 'os'
import path from 'path'

import dedent from 'dedent'
import unified from 'unified'
import reParse from 'remark-parse'
import remark2rehype from 'remark-rehype'
import rehypeStringify from 'rehype-stringify'
import VFile from 'vfile'

import plugin from '../src/'

const outputDir = path.join(process.env.DEST || os.tmpdir(), 'remark-mermaid-tests')

beforeEach(() => {
  fs.rmSync(outputDir, { recursive: true, force: true })
})

afterAll(() => {
  fs.rmSync(outputDir, { recursive: true, force: true })
})

// mermaid v13 is pure ESM and cannot be loaded by jest: inject a stub API whose
// behavior mimics mermaid v13's `render(id, text)` (server-side, no browser)
const makeMermaidStub = (failOn = null) => {
  const calls = []
  return {
    calls,
    initialize: jest.fn(),
    render: async (id, text) => {
      calls.push({ id, text })
      if (failOn && text.includes(failOn)) {
        throw new Error('Parse error on line 1')
      }
      return { svg: `<svg id="${id}"><text>${text}</text></svg>`, diagramType: 'flowchart-v2' }
    }
  }
}

const runTree = async (text, opts) => {
  const processor = unified().use(reParse).use(plugin, opts)
  const tree = processor.parse(text)
  const vfile = new VFile()
  await processor.run(tree, vfile)
  return { tree, vfile }
}

const renderHtml = async (text, opts) => {
  const processor = unified()
    .use(reParse)
    .use(plugin, opts)
    .use(remark2rehype)
    .use(rehypeStringify)
  const vfile = await processor.process(text)
  return vfile
}

const mermaidBlock = dedent`
  \`\`\`mermaid
  graph TD; A-->B;
  \`\`\`
`

describe('remark-mermaid', () => {
  test('does nothing without outputDir', async () => {
    const mermaid = makeMermaidStub()
    const { tree, vfile } = await runTree(mermaidBlock, { mermaid })

    expect(tree.children[0].type).toBe('code')
    expect(tree.children[0].lang).toBe('mermaid')
    expect(mermaid.calls).toHaveLength(0)
    expect(vfile.messages).toHaveLength(0)
  })

  test('does nothing when disabled, even with an outputDir', async () => {
    const mermaid = makeMermaidStub()
    const { tree } = await runTree(mermaidBlock, { disabled: true, outputDir, mermaid })

    expect(tree.children[0].type).toBe('code')
    expect(mermaid.calls).toHaveLength(0)
    expect(fs.existsSync(outputDir)).toBe(false)
  })

  test('leaves non-mermaid code blocks untouched', async () => {
    const mermaid = makeMermaidStub()
    const { tree } = await runTree('```js\nconsole.log(1)\n```', { outputDir, mermaid })

    expect(tree.children[0].type).toBe('code')
    expect(tree.children[0].lang).toBe('js')
    expect(mermaid.calls).toHaveLength(0)
  })

  test('renders a mermaid block to an SVG file and replaces it with an image node', async () => {
    const mermaid = makeMermaidStub()
    const { tree, vfile } = await runTree(`# title\n\n${mermaidBlock}`, { outputDir, mermaid })

    const image = tree.children[1]
    expect(image.type).toBe('image')
    expect(image.url).toMatch(/^.*mermaid-[a-f0-9]{16}\.svg$/)
    expect(image.url.startsWith(outputDir)).toBe(true)

    expect(fs.existsSync(image.url)).toBe(true)
    const svg = fs.readFileSync(image.url, 'utf8')
    expect(svg).toContain('<svg')
    expect(svg).toContain('graph TD; A-->B;')

    expect(mermaid.initialize).toHaveBeenCalledWith(expect.objectContaining({ startOnLoad: false }))
    expect(mermaid.calls).toHaveLength(1)
    expect(vfile.data.mermaidDir).toBe(outputDir)
    expect(vfile.data.mermaidFiles).toEqual([image.url])
    expect(vfile.messages).toHaveLength(0)
  })

  test('renders identical diagrams only once and reuses the same file', async () => {
    const mermaid = makeMermaidStub()
    const { tree } = await runTree(`${mermaidBlock}\n${mermaidBlock}`, { outputDir, mermaid })

    expect(mermaid.calls).toHaveLength(1)
    expect(tree.children[0].type).toBe('image')
    expect(tree.children[1].type).toBe('image')
    expect(tree.children[0].url).toBe(tree.children[1].url)
    expect(fs.readdirSync(outputDir).filter(f => f.endsWith('.svg'))).toHaveLength(1)
  })

  test('renders different diagrams to different files', async () => {
    const mermaid = makeMermaidStub()
    const other = dedent`
      \`\`\`mermaid
      graph LR; X-->Y;
      \`\`\`
    `
    const { tree } = await runTree(`${mermaidBlock}\n${other}`, { outputDir, mermaid })

    expect(mermaid.calls).toHaveLength(2)
    expect(tree.children[0].url).not.toBe(tree.children[1].url)
  })

  test('does not render again when the SVG file already exists', async () => {
    const mermaid = makeMermaidStub()
    await runTree(mermaidBlock, { outputDir, mermaid })
    expect(mermaid.calls).toHaveLength(1)

    const { tree } = await runTree(mermaidBlock, { outputDir, mermaid })
    expect(mermaid.calls).toHaveLength(1)
    expect(tree.children[0].type).toBe('image')
  })

  test('keeps the code block and reports a message when rendering fails', async () => {
    const mermaid = makeMermaidStub('A-->>B')
    const broken = dedent`
      \`\`\`mermaid
      graph TD; A-->>B;
      \`\`\`
    `
    const { tree, vfile } = await runTree(broken, { outputDir, mermaid })

    expect(tree.children[0].type).toBe('code')
    expect(tree.children[0].lang).toBe('mermaid')
    expect(vfile.messages).toHaveLength(1)
    expect(vfile.messages[0].message).toContain('Mermaid rendering failed')
  })

  test('forwards mermaidConfig to initialize', async () => {
    const mermaid = makeMermaidStub()
    await runTree(mermaidBlock, { outputDir, mermaid, mermaidConfig: { theme: 'neutral' } })

    expect(mermaid.initialize).toHaveBeenCalledWith({ startOnLoad: false, theme: 'neutral' })
  })

  test('image node is rendered as an img tag in HTML', async () => {
    const mermaid = makeMermaidStub()
    const vfile = await renderHtml(mermaidBlock, { outputDir, mermaid })

    expect(String(vfile)).toContain('<img')
    expect(String(vfile)).toMatch(/<img src="[^"]*mermaid-[a-f0-9]{16}\.svg"/)
  })
})
