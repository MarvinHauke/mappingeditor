/**
 * The user documentation (plan 0016), built into the editor's `dist/documentation/`. This folder has
 * no node_modules of its own (VitePress is installed in `editor/`, whose `docs:*` scripts run it),
 * so no package is imported here.
 */
import { AREAS } from '../../editor/src/composables/areas'
import { keyHelpSections } from '../../editor/src/composables/keyHelp'

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
}

/**
 * The search indexes a page's markdown, not what its components draw: the area sections of "The
 * editor at a glance" and the key lists are added for it.
 */
function renderForSearch(src, env, md) {
  const html = md.render(src, env)
  const section = (id, title, text) => `<h2 id="${id}">${escapeHtml(title)} <a class="header-anchor" href="#${id}"></a></h2><p>${escapeHtml(text)}</p>`
  if (env.relativePath === 'editor-at-a-glance.md') return html + AREAS.map((area) => section(area.id, area.title, area.text)).join('')
  if (env.relativePath === 'keys.md') {
    return html + keyHelpSections(true).map((s) => section(
      s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), s.title, s.lines.map((line) => line.chips.join(' ') + ' ' + line.what).join('. '),
    )).join('')
  }
  return html
}

const path = (relative) => decodeURIComponent(new URL(relative, import.meta.url).pathname)

/** The pages and the theme import `vue`: looked up from the editor, where it is installed. */
const vueFromEditor = {
  name: 'docs-vue-from-editor',
  enforce: 'pre',
  resolveId(id, importer) {
    if (!/^vue($|\/)/.test(id) || !importer?.startsWith(path('..'))) return null
    return this.resolve(id, path('../../editor/package.json'), { skipSelf: true })
  },
}

/**
 * VitePress asks `npm run docs:dev` to pre-bundle some of its own packages by names that can't be
 * resolved from here, and warns. They are ES modules and load without it: the request is dropped.
 */
const noPrebundleWarnings = {
  name: 'docs-no-prebundle-warnings',
  configResolved(config) {
    config.optimizeDeps.include = config.optimizeDeps.include?.filter((id) => !id.startsWith('vitepress > '))
  },
}

// The documentation's server beside the editor's (`npm run dev`): VitePress would put the shared
// terminal into raw mode for its key shortcuts, and Ctrl-C would no longer stop the two servers.
const besideTheEditor = process.env.npm_lifecycle_event === 'dev:docs'
if (besideTheEditor) process.stdin.isTTY = false

export default {
  title: 'NerdSEQ Mapping Editor',
  description: 'User documentation of the NerdSEQ Mapping Editor',
  lang: 'en',
  // Absolute: VitePress 1.6 finds a page's script from the path after the base, so a relative base
  // like the editor's shows 404 pages. The Pages workflow names the address it publishes to.
  base: process.env.DOCS_BASE || '/documentation/',
  cleanUrls: false,
  outDir: '../editor/dist/documentation',
  appearance: 'dark',
  vite: {
    clearScreen: !besideTheEditor,
    plugins: [vueFromEditor, noPrebundleWarnings],
    // The server render is bundled whole: left external, its imports would be looked up from here.
    ssr: { noExternal: true },
  },
  themeConfig: {
    search: { provider: 'local', options: { _render: renderForSearch } },
    // Its own window: the router must not load the editor as a documentation page.
    nav: [{ text: 'Open the editor', link: '../', target: '_self' }],
    sidebar: [
      { text: 'Getting started', link: '/getting-started' },
      { text: 'The editor at a glance', link: '/editor-at-a-glance' },
      { text: 'The table', link: '/table' },
      { text: 'Editing a field', link: '/editing-a-field' },
      { text: 'Mark mode', link: '/mark-mode' },
      { text: 'Slots, undo and history', link: '/slots-undo-history' },
      { text: 'Import and export', link: '/import-export' },
      { text: 'MIDI', link: '/midi' },
      { text: 'Help line, checks and variables', link: '/help-checks-variables' },
      { text: 'Keys', link: '/keys' },
    ],
  },
}
