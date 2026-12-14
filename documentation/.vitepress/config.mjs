/**
 * The user documentation (plan 0016), built into the editor's `dist/documentation/`. This folder has
 * no node_modules of its own (VitePress is installed in `editor/`, whose `docs:*` scripts run it),
 * so no package is imported here.
 */
import { AREAS } from '../../editor/src/composables/areas'

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
}

/**
 * The search indexes a page's markdown, not what its components draw: the area sections of "The
 * editor at a glance" are added for it.
 */
function renderForSearch(src, env, md) {
  const html = md.render(src, env)
  if (env.relativePath !== 'editor-at-a-glance.md') return html
  return html + AREAS.map((area) => `<h2 id="${area.id}">${escapeHtml(area.title)} <a class="header-anchor" href="#${area.id}"></a></h2><p>${escapeHtml(area.text)}</p>`).join('')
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
    plugins: [vueFromEditor],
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
