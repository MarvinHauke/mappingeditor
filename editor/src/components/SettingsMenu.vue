<script setup lang="ts">
/**
 * The header's Settings menu (plan 0005 Decision 12): row numbers, keys, which panels show, file info,
 * and the documentation (plan 0016 Decision 13).
 */
import SymbolIcon from './SymbolIcon.vue';
import HeaderMenu from './HeaderMenu.vue';
import { usePanelState } from '../composables/usePanelState';

defineProps<{
  headerText: string;
  firmwareMajor: number;
  firmwareMinor: number;
}>();

// The settings live in the panel state, one for the whole app
const {
  displayRowIndexAsHex: hex, midiLearnAutoAdvance: autoAdvance, vimKeys,
  showSelectionToolbar: showSelection, showMidiMonitor: showMidi, showVariableMonitor: showVariables, showLogMonitor: showLog,
} = usePanelState();

/** The user pages, published beside the editor (plan 0016); the dev server doesn't serve them. */
function openDocumentation(close: () => void): void {
  window.open(`${import.meta.env.BASE_URL}documentation/`, '_blank', 'noopener');
  close();
}
</script>

<template>
  <HeaderMenu help="Settings: row numbers, keys, auto-advance, which panels show, file info, documentation" align="right">
    <template #button>Settings <SymbolIcon name="chevron-down" /></template>
    <template #default="{ close }"><div class="sm-list">
      <button type="button" class="sm-toggle" :data-help="hex ? 'Row numbers: shown as hexadecimal, 00 to 45 · click for decimal' : 'Row numbers: shown as decimal, 0 to 69 · click for hexadecimal'" @click="hex = !hex">Row numbers: {{ hex ? 'HEX' : 'DEC' }}</button>
      <label data-help="Vim keys: h j k l move, gg and G first and last row, 0 and $ first and last field, { and } 16 rows, H J K L step the value, u and U undo and redo">
        <input v-model="vimKeys" type="checkbox" /> Vim keys
      </label>
      <label data-help="MIDI Learn auto-advance: after a learn, starts the next MIDI Learn row">
        <input v-model="autoAdvance" type="checkbox" /> MIDI Learn auto-advance
      </label>

      <div class="sm-heading">Panels</div>
      <label data-help="Selection: shows or hides the panel of row actions"><input v-model="showSelection" type="checkbox" /> Selection</label>
      <label data-help="Connections: shows or hides the tab with the incoming MIDI messages"><input v-model="showMidi" type="checkbox" /> Connections</label>
      <label data-help="Variable Monitor: shows or hides the panel of variables A to P"><input v-model="showVariables" type="checkbox" /> Variable Monitor</label>
      <label data-help="Log Monitor: shows or hides the panel of log and undo history"><input v-model="showLog" type="checkbox" /> Log Monitor</label>

      <div class="sm-heading">Mapping file</div>
      <div class="sm-info" data-help="Header: the header text of the loaded mapping file">Header: {{ headerText }}</div>
      <div class="sm-info" data-help="Firmware: the NerdSEQ version the mapping file is written for">Firmware: {{ firmwareMajor }}.{{ firmwareMinor }}</div>

      <button type="button" class="sm-toggle sm-docs" data-help="Documentation: opens the user pages in a new tab" @click="openDocumentation(close)">
        Documentation <SymbolIcon name="external" />
      </button>
    </div></template>
  </HeaderMenu>
</template>

<style scoped>
.sm-list { display: flex; flex-direction: column; gap: 6px; width: max-content; min-width: 220px; max-width: 300px; }
.sm-list label { display: flex; align-items: center; gap: 8px; margin: 0; cursor: pointer; }
.sm-list input { width: 14px; height: 14px; accent-color: var(--accent); cursor: pointer; }
.sm-toggle { padding: 4px 8px; background: transparent; border: 1px solid var(--line); color: var(--fg); font: inherit; text-align: left; cursor: pointer; }
.sm-toggle:hover, .sm-toggle:focus-visible { background: var(--line); }
.sm-docs { margin-top: 4px; }
.sm-heading { margin-top: 4px; padding-top: 6px; border-top: 1px solid var(--line); color: var(--dim); }
.sm-info { color: var(--dim); overflow-wrap: anywhere; }
</style>
