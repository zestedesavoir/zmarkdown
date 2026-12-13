"use strict";

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const {
  promisify
} = require('util');
const visit = require('unist-util-visit');
const writeFile = promisify(fs.writeFile);
const mkdir = promisify(fs.mkdir);

// mermaid v13 ships a Node entry point (the "node" export condition) which can
// render diagrams to SVG without a headless browser. It is required lazily so
// that merely loading this plugin never pulls mermaid in.
let defaultMermaidApi = null;
const getDefaultMermaid = () => {
  if (!defaultMermaidApi) {
    const mod = require('mermaid');
    defaultMermaidApi = mod.default || mod;
  }
  return defaultMermaidApi;
};
const hashOf = value => crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
module.exports = plugin;

/**
 * Remark plugin turning ```mermaid code blocks into `image` nodes pointing at
 * SVG files rendered server-side (mermaid v13, no headless browser needed).
 *
 * The plugin is a no-op unless `outputDir` is set (and `disabled` is not
 * true), so HTML rendering does nothing by default; pass a directory to
 * activate it (e.g. for LaTeX or EPUB generation).
 *
 * Options:
 * - disabled (boolean, default false): force the plugin off
 * - outputDir (string, default null): directory where SVG files are written;
 *   the feature is inactive without it
 * - filePrefix (string, default 'mermaid'): prefix of the generated file names
 * - mermaidConfig (object, default {}): extra config given to mermaid.initialize
 * - mermaid (object, default: the `mermaid` package): mermaid API object to use;
 *   mostly useful to inject a custom instance (e.g. `createMermaid()`) or a stub
 */
function plugin({
  disabled = false,
  outputDir = null,
  filePrefix = 'mermaid',
  mermaidConfig = {},
  mermaid = null
} = {}) {
  return async function transform(tree, vfile) {
    if (disabled || !outputDir) return;
    const targets = [];
    visit(tree, 'code', (node, index, parent) => {
      if (node.lang === 'mermaid' && parent && typeof index === 'number') {
        targets.push({
          node,
          index,
          parent,
          hash: hashOf(node.value)
        });
      }
    });
    if (!targets.length) return;
    const mermaidApi = mermaid || getDefaultMermaid();
    mermaidApi.initialize(Object.assign({
      startOnLoad: false
    }, mermaidConfig));
    await mkdir(outputDir, {
      recursive: true
    });

    // Render each distinct diagram only once, diagrams sharing the same source
    // reuse the same SVG file
    const groups = new Map();
    for (const target of targets) {
      const group = groups.get(target.hash) || [];
      group.push(target);
      groups.set(target.hash, group);
    }
    const renderedFiles = [];
    for (const [hash, group] of groups) {
      const fileName = `${filePrefix}-${hash}.svg`;
      const destination = path.join(outputDir, fileName);
      try {
        if (!fs.existsSync(destination)) {
          const {
            svg
          } = await mermaidApi.render(`${filePrefix}-${hash}`, group[0].node.value);
          await writeFile(destination, svg, 'utf8');
        }
        for (const target of group) {
          target.parent.children[target.index] = {
            type: 'image',
            url: destination,
            alt: 'mermaid',
            title: target.node.meta || null
          };
        }
        renderedFiles.push(destination);
      } catch (error) {
        // Leave the code block untouched so renderers can fall back to it
        for (const target of group) {
          vfile.message(`Mermaid rendering failed: ${error.message}`, target.node.position, 'mermaid');
        }
      }
    }
    if (renderedFiles.length) {
      vfile.data.mermaidDir = outputDir;
      vfile.data.mermaidFiles = renderedFiles;
    }
    return tree;
  };
}