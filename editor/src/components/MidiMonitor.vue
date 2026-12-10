<script setup lang="ts">
/**
 * The Connections tab (plan 0006 step 1): the MIDI the editor receives, one line per message (input,
 * channel, type and number) that changes in place and flashes; an input to listen to, a status line.
 */
import { ref, computed, watch, nextTick, onBeforeUnmount, onMounted } from 'vue'
import { useMidi } from '../composables/useMidi'
import PanelFrame from './PanelFrame.vue'
import ClearButton from './ClearButton.vue'
import { toggleHelp, formatTimestamp } from '../composables/logView'
import { MIDI_FILTERS, filterWhat } from '../composables/midiFilters'
import RowRefBadge from './RowRefBadge.vue'
import { listeningRows, type MappingDocument } from '@/core'
import { rowNumber } from '../services/rowWords'
import { dimRows, lightRows } from '../composables/useRowLight'
import { followHelp, inputChoices, latestLine, lineHelp, lineMessage, lineParts, statusText, visibleLines, type MonitorLine } from '../composables/monitorLines'

const props = defineProps<{ mapping: MappingDocument }>()
const emit = defineEmits<{ scrollToRow: [rowIndex: number] }>()

const {
  isSupported, isEnabled, inputs, monitorLines, selectedInput, lastMessage, enableMidi, clearHistory, selectInput,
} = useMidi()

const showActivity = ref(false)

// Activity indicator (blink on new message)
watch(lastMessage, () => {
  showActivity.value = true
  setTimeout(() => (showActivity.value = false), 200)
})

// Message type filter
const filterByType = ref<Set<string>>(new Set(MIDI_FILTERS.map((f) => f.type)))

function toggleTypeFilter(type: string): void {
  if (filterByType.value.has(type)) filterByType.value.delete(type)
  else filterByType.value.add(type)
  filterByType.value = new Set(filterByType.value)
}

const known = computed(() => inputs.value.map((i) => ({ id: i.id, name: i.name || 'MIDI input' })))
const choices = computed(() => inputChoices(known.value, selectedInput.value))
const lines = computed(() => visibleLines(monitorLines.value, selectedInput.value?.id ?? null, filterByType.value))
const status = computed(() => statusText(selectedInput.value, known.value, isEnabled.value, lines.value.length))

/** The mapping rows whose source reads this line's message (the port is not matched). */
const rowsByKey = computed(() => new Map(lines.value.map((l) => [l.key, listeningRows(props.mapping, lineMessage(l))] as const)))
const rowsOf = (line: MonitorLine): number[] => rowsByKey.value.get(line.key) ?? []
const helpOf = (line: MonitorLine): string => lineHelp(line, rowsOf(line).map(rowNumber))
// Follow (plan 0006 Decision 8): the latest message's line has the focus look, stays in view and lights its rows; kept across reloads
const FOLLOW_KEY = 'nerdseq-midi-follow'
const follow = ref(localStorage.getItem(FOLLOW_KEY) === 'true')
watch(follow, (on) => localStorage.setItem(FOLLOW_KEY, String(on)))
const latest = computed(() => (follow.value ? latestLine(lines.value) : null))
const list = ref<HTMLElement | null>(null)
const lightFollowed = (): void => (latest.value ? lightRows(rowsOf(latest.value)) : dimRows())
// Only when the followed line or its rows change, so a steady stream does not take the light from what the pointer is on elsewhere
watch(() => [latest.value?.key, latest.value ? rowsOf(latest.value).join() : ''], async () => {
  lightFollowed()
  if (!latest.value) return
  await nextTick()
  // Scrolls the list box only, never a container around it
  const box = list.value
  const el = Array.from(box?.children ?? []).find((c) => (c as HTMLElement).dataset.key === latest.value?.key) as HTMLElement | undefined
  if (!box || !el) return
  const top = el.offsetTop - box.offsetTop
  if (top < box.scrollTop) box.scrollTop = top
  else if (top + el.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + el.offsetHeight - box.clientHeight
}, { flush: 'post' })
watch(follow, (on) => { if (on) lightFollowed(); else dimRows() })
// Where the pointer or focus leaves a line, the rows of the followed one light again
const leave = (): void => lightFollowed()
onBeforeUnmount(() => { if (follow.value) dimRows() })
const jump = (line: MonitorLine): void => {
  const first = rowsOf(line)[0]
  if (first !== undefined) emit('scrollToRow', first)
}

function pickInput(event: Event): void {
  const id = (event.target as HTMLSelectElement).value
  // The unplugged choice is not among the known inputs: it stays what it was
  const chosen = known.value.find((i) => i.id === id) ?? (selectedInput.value?.id === id ? { id: selectedInput.value.id, name: selectedInput.value.name } : null)
  selectInput(id === '' ? null : chosen)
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
  <PanelFrame title="MIDI Monitor" help="MIDI Monitor: the MIDI messages the editor receives, one line for each">
    <template #header-extra>
      <span v-if="showActivity" class="activity-dot"></span>
    </template>

    <div class="midi-content">
      <div class="mm-input" data-group="input">
        <select
          class="ui-input mm-select" aria-label="MIDI input" :value="selectedInput?.id ?? ''"
          data-help="Input: which MIDI input the lines show · kept across reloads" @change="pickInput"
        >
          <option v-for="c in choices" :key="c.value" :value="c.value">{{ c.label }}</option>
        </select>
      </div>
      <div class="filter-bar" data-group="filters">
        <div class="filter-group">
          <button
            v-for="t in MIDI_FILTERS" :key="t.type" type="button" class="filter-btn"
            :class="{ active: filterByType.has(t.type) }" :aria-pressed="filterByType.has(t.type)" :aria-label="t.name"
            :data-help="toggleHelp(filterWhat(t), filterByType.has(t.type))" @click="toggleTypeFilter(t.type)"
          >{{ t.letter }}</button>
        </div>
        <button
          type="button" class="filter-btn" :class="{ active: follow }" :aria-pressed="follow" aria-label="Follow"
          :data-help="followHelp(follow)" @click="follow = !follow"
        >F</button>
        <ClearButton :disabled="monitorLines.length === 0" data-help="Clear: empties the lines" @click="clearHistory" />
      </div>
      <div class="mm-status" data-help="Status: the input shown, whether the editor listens to it, and how many lines">{{ status }}</div>

      <div class="mm-box">
      <div v-if="!isSupported" class="empty-state mm-error">MIDI not supported in this browser</div>
      <div v-else-if="lines.length === 0" class="empty-state">No MIDI messages received</div>

      <div v-else ref="list" class="entries-list panel-scrollable" data-group="list">
        <div
          v-for="line in lines" :key="line.key" class="mm-line" data-item :data-key="line.key"
          :class="[line.hits % 2 ? 'mm-flash-a' : 'mm-flash-b', { 'mm-follow': line === latest }]" :aria-label="helpOf(line)" :data-help="helpOf(line)"
          @pointerenter="lightRows(rowsOf(line))" @pointerleave="leave" @focusin="lightRows(rowsOf(line))" @focusout="leave"
          @click="jump(line)" @keydown.enter.prevent="jump(line)"
        >
          <span class="mm-input-name">{{ line.input.name }}</span>
          <span class="mm-channel">{{ lineParts(line).channel }}</span>
          <span class="mm-what">{{ lineParts(line).what }}</span>
          <span class="mm-value">{{ lineParts(line).value }}</span>
          <span class="mm-time">{{ formatTimestamp(line.time) }}</span>
          <span class="mm-rows">
            <RowRefBadge v-for="row in rowsOf(line).slice(0, 3)" :key="row" :row-index="row" @click="emit('scrollToRow', $event)" />
            <span v-if="rowsOf(line).length > 3" class="mm-more">+{{ rowsOf(line).length - 3 }}</span>
          </span>
        </div>
      </div>
      </div>
    </div>
  </PanelFrame>
</template>

<style scoped>
.activity-dot {
  width: 8px;
  height: 8px;
  background-color: var(--accent);
  border-radius: 50%;
  animation: blink 0.2s ease;
}

@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.midi-content { display: flex; flex-direction: column; flex: 1; min-height: 0; }
/* The lines sit in a sunken box, the comment box's look (.ui-input), filling the room below the status line */
.mm-box { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; margin: 2px 8px 8px; background: var(--sunken); border: 1px solid var(--line); }
.mm-error { color: var(--danger); }
.mm-input { padding: 2px 8px; flex: none; }
.mm-select { width: 100%; }
.mm-status { padding: 2px 8px; flex: none; color: var(--dim); font-size: var(--text-tiny); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* One line per message: input, channel, what, value, time, then room for the rows that listen */
.mm-line {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 8px;
  border-bottom: 1px solid var(--line);
  color: var(--fg);
  font-size: var(--text-small);
  white-space: nowrap;
}
/* The followed line: the focus look of a line (reset.css), not the flash */
.mm-follow { outline: 1px dashed var(--accent); outline-offset: -2px; }
.mm-input-name { flex: 0 1 8ch; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--dim); }
.mm-channel { flex: none; width: 5ch; color: var(--dim); }
.mm-what { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.mm-value { flex: none; min-width: 5ch; text-align: right; color: var(--accent); }
.mm-time { flex: none; color: var(--dim); font-size: var(--text-tiny); }
/* A fixed cell, there on every line: value and time sit in the same place whether rows listen or not */
.mm-rows { flex: none; width: 13ch; display: flex; align-items: center; justify-content: flex-end; gap: 2px; overflow: hidden; }
.mm-more { color: var(--dim); font-size: var(--text-tiny); }
/* A new value flashes the line; two names, so the same animation can start again */
.mm-flash-a { animation: mm-flash-a 0.5s ease-out; }
.mm-flash-b { animation: mm-flash-b 0.5s ease-out; }
@keyframes mm-flash-a { from { background: color-mix(in srgb, var(--accent) 35%, transparent); } to { background: transparent; } }
@keyframes mm-flash-b { from { background: color-mix(in srgb, var(--accent) 35%, transparent); } to { background: transparent; } }
</style>
