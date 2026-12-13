module.exports = {
  // Server-side rendering of ```mermaid blocks to SVG files (mermaid v13,
  // no headless browser needed). Inactive by default: pass an `outputDir`
  // (e.g. through the `mermaid_output_dir` endpoint option) to enable it,
  // which turns mermaid code blocks into image nodes pointing at the
  // generated SVGs. Useful for LaTeX and EPUB generation; HTML rendering
  // does nothing unless explicitly enabled.
  disabled: false,
  outputDir: null,
  filePrefix: 'mermaid'
}
