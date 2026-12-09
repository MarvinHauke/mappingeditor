<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useMidi, type ParsedMidiMessage } from '../composables/useMidi'
import PanelFrame from './PanelFrame.vue'
import ClearButton from './ClearButton.vue'
import { toggleHelp } from '../composables/logView'

const { isSupported, isEnabled, messageHistory, lastMessage, enableMidi, clearHistory: clearHistoryComposable } = useMidi()

const showActivity = ref(false)

// Activity indicator (blink on new message)
watch(lastMessage, () => {
  showActivity.value = true
  setTimeout(() => (showActivity.value = false), 200)
})

// Message type filter
const filterByType = ref<Set<string>>(new Set(['note', 'cc', 'nrpn', 'pitchbend', 'aftertouch']))

// Toggle message type filter
function toggleTypeFilter(type: string): void {
  if (filterByType.value.has(type)) {
    filterByType.value.delete(type)
  } else {
    filterByType.value.add(type)
  }
  filterByType.value = new Set(filterByType.value)
}

// Display all messages (newest at bottom), filtered by type
const recentMessages = computed(() => {
  return messageHistory.value.filter(msg => filterByType.value.has(msg.type))
})

function formatMessage(msg: ParsedMidiMessage): string {
  switch (msg.type) {
    case 'note':
      const noteName = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][msg.note! % 12]
      const octave = Math.floor(msg.note! / 12) - 1
      return `Note ${noteName}${octave} Ch${msg.channel + 1} Vel${msg.velocity}`
    case 'cc':
      return `CC #${msg.cc} Ch${msg.channel + 1} Val${msg.value}`
    case 'nrpn':
      return `NRPN ${msg.nrpn} Ch${msg.channel + 1} Val${msg.nrpnValue}`
    case 'pitchbend':
      return `Bend Ch${msg.channel + 1} Val${msg.value}`
    case 'aftertouch':
      return `AT Ch${msg.channel + 1} Val${msg.value}`
    default:
      return 'Unknown'
  }
}

/** The theme colour a message type is drawn in (its dot, its left edge). */
function getMessageColor(type: string): string {
  const colors: Record<string, string> = {
    note: 'var(--fg)',
    cc: 'var(--accent)',
    nrpn: 'var(--unknown)',
    pitchbend: 'var(--dim)',
    aftertouch: 'var(--info)'
  }
  return colors[type] || 'var(--fg)'
}

const TYPES = [
  { type: 'note', label: 'Note messages' },
  { type: 'cc', label: 'CC messages' },
  { type: 'nrpn', label: 'NRPN messages' },
  { type: 'pitchbend', label: 'Pitchbend messages' },
  { type: 'aftertouch', label: 'Aftertouch messages' },
]

function clearHistory(): void {
  clearHistoryComposable()
}

// Auto-enable MIDI on mount if supported
onMounted(async () => {
  if (isSupported.value && !isEnabled.value) {
    try {
      await enableMidi()
    } catch (error) {
      console.error('Failed to enable MIDI:', error)
    }
  }
})
</script>

<template>
  <PanelFrame title="MIDI Monitor" help="MIDI Monitor: the MIDI messages the editor receives">
    <template #header-extra>
      <span v-if="showActivity" class="activity-dot"></span>
    </template>

    <div class="midi-content">
      <div class="filter-bar">
        <div class="filter-group">
          <button
            v-for="t in TYPES" :key="t.type" type="button" class="filter-btn"
            :class="{ active: filterByType.has(t.type) }" :aria-pressed="filterByType.has(t.type)" :aria-label="t.label"
            :data-help="toggleHelp(t.label, filterByType.has(t.type))" @click="toggleTypeFilter(t.type)"
          ><span class="type-dot" :style="{ background: getMessageColor(t.type) }"></span></button>
        </div>
        <ClearButton @click="clearHistory" data-help="Clear: empties the message list" />
      </div>

      <div v-if="!isSupported" class="empty-state mm-error">MIDI not supported in this browser</div>
      <div v-else-if="recentMessages.length === 0" class="empty-state">No MIDI messages received</div>

      <div v-else class="entries-list panel-scrollable">
        <div
          v-for="(msg, idx) in recentMessages"
          :key="`${msg.timestamp}-${idx}`"
          class="mm-message"
          :style="{ borderLeftColor: getMessageColor(msg.type) }"
        >
          <span class="mm-text">{{ formatMessage(msg) }}</span>
        </div>
      </div>
    </div>
  </PanelFrame>
</template>

<style scoped>
.activity-dot {
  width: 8px;
  height: 8px;
  background-color: var(--danger);
  border-radius: 50%;
  animation: blink 0.2s ease;
}

@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.midi-content { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.mm-error { color: var(--danger); }
.mm-message {
  padding: 3px 8px;
  border-left: 2px solid var(--dim);
  border-bottom: 1px solid var(--line);
  display: flex;
  align-items: center;
  color: var(--fg);
  font-size: var(--text-small);
}
.mm-text { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
