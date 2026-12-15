<script setup>
/**
 * The key page (plan 0016 step 4): every key of the editor's key table, grouped as the `?` key help
 * groups them (keyHelp.ts), with the Vim keys marked.
 */
import { keyHelpSections } from '../../../editor/src/composables/keyHelp'

const sections = keyHelpSections(true)
const idOf = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
</script>

<template>
  <template v-for="section in sections" :key="section.title">
    <h2 :id="idOf(section.title)" tabindex="-1">{{ section.title }} <a class="header-anchor" :href="'#' + idOf(section.title)" :aria-label="'Permalink to ' + section.title">&#8203;</a></h2>
    <table>
      <thead><tr><th>Keys</th><th>What they do</th></tr></thead>
      <tbody>
        <tr v-for="line in section.lines" :key="line.what">
          <td>
            <span v-for="chip in line.chips" :key="chip" class="kl-chip"><kbd>{{ chip }}</kbd><sup v-if="line.vimChips.includes(chip)" class="kl-vim">Vim</sup></span>
          </td>
          <td>{{ line.what }}</td>
        </tr>
      </tbody>
    </table>
  </template>
</template>

<style scoped>
.kl-chip { display: inline-block; margin: 0 8px 4px 0; white-space: nowrap; }
.kl-chip kbd { padding: 1px 6px; border: 1px solid var(--vp-c-divider); border-radius: 4px; background: var(--vp-c-bg-soft); font-family: var(--vp-font-family-mono); font-size: 13px; }
.kl-vim { margin-left: 2px; color: var(--vp-c-text-2); }
</style>
