<script setup lang="ts">
import BasePanel from './BasePanel.vue'
import CollapsibleSection from './CollapsibleSection.vue'

const props = defineProps<{
  displayRowIndexAsHex: boolean
  showSelectionToolbar: boolean
  showMidiMonitor: boolean
  showVariableMonitor: boolean
  showLogMonitor: boolean
  midiLearnAutoAdvance: boolean
  vimKeys: boolean
  // Info section props
  headerText: string
  firmwareMajor: number
  firmwareMinor: number
}>()

const emit = defineEmits<{
  expandedChange: [expanded: boolean]
  'update:displayRowIndexAsHex': [value: boolean]
  'update:showSelectionToolbar': [value: boolean]
  'update:showMidiMonitor': [value: boolean]
  'update:showVariableMonitor': [value: boolean]
  'update:showLogMonitor': [value: boolean]
  'update:midiLearnAutoAdvance': [value: boolean]
  'update:vimKeys': [value: boolean]
}>()

function toggleHexDisplay(): void {
  emit('update:displayRowIndexAsHex', !props.displayRowIndexAsHex)
}

function toggleSelectionToolbar(): void {
  emit('update:showSelectionToolbar', !props.showSelectionToolbar)
}

function toggleMidiMonitor(): void {
  emit('update:showMidiMonitor', !props.showMidiMonitor)
}

function toggleVariableMonitor(): void {
  emit('update:showVariableMonitor', !props.showVariableMonitor)
}

function toggleLogMonitor(): void {
  emit('update:showLogMonitor', !props.showLogMonitor)
}

function toggleMidiLearnAutoAdvance(): void {
  emit('update:midiLearnAutoAdvance', !props.midiLearnAutoAdvance)
}

</script>

<template>
  <BasePanel
    title="Settings"
    help="Settings: row numbers, auto-advance, which panels show, file info · fold it with a click"
    storage-key="settings-panel-expanded"
    right-position="10px"
    minimized-width="100px"
    expanded-width="200px"
    custom-max-height="none"
    @expanded-change="$emit('expandedChange', $event)"
  >
    <div class="settings-content">

      <CollapsibleSection label="Row Index Format" storage-key="settings-row-format-expanded">
        <div class="setting-item">
          <button
            class="toggle-btn"
            :class="{ active: displayRowIndexAsHex }"
            @click="toggleHexDisplay"
            :data-help="displayRowIndexAsHex ? 'Row numbers: shown as hexadecimal, 00 to 45 · click for decimal' : 'Row numbers: shown as decimal, 0 to 69 · click for hexadecimal'"
          >
            {{ displayRowIndexAsHex ? 'HEX' : 'DEC' }}
          </button>
        </div>
      </CollapsibleSection>

      <CollapsibleSection label="Auto-Advance" storage-key="settings-auto-advance-expanded">
        <div class="setting-item">
          <label class="checkbox-label" data-help="MIDI Learn auto-advance: after a learn, starts the next MIDI Learn row">
            <input
              type="checkbox"
              :checked="midiLearnAutoAdvance"
              @change="toggleMidiLearnAutoAdvance"
            />
            <span>MIDI Learn Auto-Advance</span>
          </label>
        </div>
      </CollapsibleSection>

      <CollapsibleSection label="Keys" storage-key="settings-keys-expanded">
        <div class="setting-item">
          <label class="checkbox-label" data-help="Vim keys: h j k l move, gg and G first and last row, 0 and $ first and last field, { and } 16 rows, H J K L step the value, u and U undo and redo">
            <input type="checkbox" :checked="vimKeys" @change="emit('update:vimKeys', !vimKeys)" />
            <span>Vim keys</span>
          </label>
        </div>
      </CollapsibleSection>

      <CollapsibleSection label="Panels" storage-key="settings-panels-expanded">
        <div class="setting-item">
          <label class="checkbox-label" data-help="Selection Toolbar: shows or hides the panel for slots, files and row actions">
            <input type="checkbox" :checked="showSelectionToolbar" @change="toggleSelectionToolbar" />
            <span>Selection Toolbar</span>
          </label>
        </div>
        <div class="setting-item">
          <label class="checkbox-label" data-help="MIDI Monitor: shows or hides the panel of incoming MIDI messages">
            <input type="checkbox" :checked="showMidiMonitor" @change="toggleMidiMonitor" />
            <span>MIDI Monitor</span>
          </label>
        </div>
        <div class="setting-item">
          <label class="checkbox-label" data-help="Variable Monitor: shows or hides the panel of variables A to P">
            <input type="checkbox" :checked="showVariableMonitor" @change="toggleVariableMonitor" />
            <span>Variable Monitor</span>
          </label>
        </div>
        <div class="setting-item">
          <label class="checkbox-label" data-help="Log Monitor: shows or hides the panel of log and undo history">
            <input type="checkbox" :checked="showLogMonitor" @change="toggleLogMonitor" />
            <span>Log Monitor</span>
          </label>
        </div>
      </CollapsibleSection>

      <CollapsibleSection label="Info" storage-key="settings-info-expanded">
        <div class="info-item" data-help="Header: the header text of the loaded mapping file">
          <span class="info-label">Header:</span>
          <span class="info-value">{{ headerText }}</span>
        </div>
        <div class="info-item" data-help="Firmware: the NerdSEQ version the mapping file is written for">
          <span class="info-label">Firmware:</span>
          <span class="info-value">{{ firmwareMajor }}.{{ firmwareMinor }}</span>
        </div>
      </CollapsibleSection>

    </div>
  </BasePanel>
</template>

<style scoped>
.settings-content {
  display: flex;
  flex-direction: column;
  padding: 4px;
}

/* First section needs no top border — the panel frame provides the visual boundary */
.settings-content :deep(.cs-header:first-child) {
  border-top: none;
  margin-top: 0;
  padding-top: 2px;
}

.setting-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 4px;
}


.toggle-btn {
  width: 100%;
  font-size: 10px;
  padding: 4px 6px;
  background-color: rgba(52, 204, 153, 0.2);
  border: 1px solid #34cc99;
  color: #34cc99;
  font-weight: bold;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s, border-color 0.15s;
}

.toggle-btn:hover {
  background-color: rgba(52, 204, 153, 0.4);
}

.toggle-btn.active {
  background-color: #F1F700;
  color: #000;
  border-color: #F1F700;
}



.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: #888;
  font-size: 11px;
  margin: 0;
}

.checkbox-label:hover {
  color: #fff;
}

.checkbox-label input[type="checkbox"] {
  width: 14px;
  height: 14px;
  accent-color: #34cc99;
  cursor: pointer;
}

.checkbox-label input[type="checkbox"]:checked + span {
  color: #34cc99;
}

/* Info section styles */
.info-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px;
}

.info-label {
  color: #888;
  font-size: 10px;
  font-weight: 500;
}

.info-value {
  color: #F1F700;
  font-size: 11px;
  font-weight: 500;
  word-break: break-all;
}

</style>
