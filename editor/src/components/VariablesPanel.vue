<script setup lang="ts">
/**
 * Variables A to P in the right column (plan 0005 Decisions 16, 20): never scrolls. The layout rule
 * says whether it is one column, two (A-H, I-P) or folded to one line that unfolds over the Log.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { DocumentUses } from '@/core';
import RowRefBadge from './RowRefBadge.vue';
import VariableBox from './VariableBox.vue';
import type { VariableUsageInfo } from '../composables/useVariableUsage';
import { variableHelp } from '../composables/helpLine';
import type { VariablesForm } from '../composables/layoutRule';
import { OUT_OF_RANGE_HELP, isOutOfRange } from '../composables/variableEntry';
import { showHelpError } from '../composables/useHelpLine';
import { lockedText } from '../composables/slotLock';
import {
  UNKNOWN_VALUE_HELP, foldedSummary, variableRows, variableValue, type ShowMode, type ValueFormat,
} from '../composables/variableView';

const props = defineProps<{
  variables: { value: number }[];
  variableUsage: VariableUsageInfo[];
  /** Who reads and writes each variable (the core's usesOf). */
  uses: DocumentUses;
  form: VariablesForm;
  warningCount: number;
  errorCount: number;
  /** The slot refuses changes (locked, or unreadable): a click on a value says why. */
  isLocked: boolean;
}>();

const emit = defineEmits<{ scrollToRow: [rowIndex: number]; analyze: []; setValue: [index: number, value: number] }>();

const FORMATS: { id: ValueFormat; label: string; help: string }[] = [
  { id: 'decimal', label: 'DEC', help: 'DEC: shows values as decimal, 0 to 4095' },
  { id: 'hex', label: 'HEX', help: 'HEX: shows values as hexadecimal, 000 to FFF' },
  { id: 'binary', label: 'BIN', help: 'BIN: shows values as 12 bits' },
  { id: 'boolean', label: 'BOOL', help: 'BOOL: shows values as false:0 or true:1' },
];
const MODES: { id: ShowMode; label: string; help: string }[] = [
  { id: 'values', label: 'Values', help: 'Values: what each variable holds, as far as the rows tell without running' },
  { id: 'writers', label: 'Writers', help: 'Writers: the rows that write each variable' },
  { id: 'readers', label: 'Readers', help: 'Readers: the rows that read each variable' },
];

function stored<T extends string>(key: string, allowed: { id: T }[]) {
  const saved = localStorage.getItem(key);
  const choice = ref<T>(allowed.find((a) => a.id === saved)?.id ?? allowed[0].id);
  watch(choice, (value) => localStorage.setItem(key, value));
  return choice;
}
const format = stored('variable-value-format', FORMATS);
const show = stored('variable-display-mode', MODES);

const items = computed(() => props.variables.map((variable, i) => {
  const use = props.variableUsage[i];
  const value = variableValue(use, variable.value, format.value);
  return {
    index: i,
    letter: String.fromCharCode(65 + i),
    value,
    // As many row badges as one line of its column holds
    ...variableRows(use, show.value, props.form === 'full' ? 6 : 2),
    used: use?.isUsed ?? false,
    // A start value read from a file above 4095: kept as read, drawn as unknown until a new one is typed
    outOfRange: !use?.isWritten && isOutOfRange(variable.value),
    help: [
      variableHelp(i, variable.value, props.uses.variables[i], use?.isWritten ? value : undefined),
      value === '?' ? UNKNOWN_VALUE_HELP : '',
      !use?.isWritten && isOutOfRange(variable.value) ? OUT_OF_RANGE_HELP : '',
      'click edits the start value',
    ].filter(Boolean).join(' · '),
  };
}));
const summary = computed(() => foldedSummary(
  props.variables.map((v, i) => variableValue(props.variableUsage[i], v.value, format.value)), format.value,
));

// The start value being edited: which variable, and where its value is on screen
const editing = ref<{ index: number; anchor: { left: number; right: number; top: number; bottom: number } } | null>(null);
function openBox(index: number, event: MouseEvent): void {
  if (props.isLocked) {
    showHelpError(lockedText.value);
    return;
  }
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  editing.value = { index, anchor: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } };
}
function closeBox(refocus: boolean): void {
  const index = editing.value?.index;
  editing.value = null;
  if (refocus && index !== undefined) void nextTick(() => root.value?.querySelector<HTMLElement>(`[data-variable="${index}"]`)?.focus());
}
function storeValue(value: number): void {
  if (editing.value) emit('setValue', editing.value.index, value);
  closeBox(true);
}

// The folded form's unfolding: Esc, a press outside or a taller window closes it
const unfolded = ref(false);
watch(() => props.form, () => { unfolded.value = false; });
const root = ref<HTMLElement | null>(null);
const pressed = (event: PointerEvent): void => {
  if (unfolded.value && !root.value?.contains(event.target as Node)) unfolded.value = false;
};
// Esc wherever the focus is; the table's keys see it as taken
function escape(event: KeyboardEvent): void {
  // An open box takes its own Esc
  if (!unfolded.value || event.key !== 'Escape' || editing.value) return;
  event.preventDefault();
  unfolded.value = false;
}
onMounted(() => {
  document.addEventListener('pointerdown', pressed, true);
  document.addEventListener('keydown', escape, true);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', pressed, true);
  document.removeEventListener('keydown', escape, true);
});
</script>

<template>
  <section ref="root" class="vp-panel" aria-label="Variables">
    <div class="vp-title">
      <span>Variables</span>
      <button
        type="button" class="vp-button" :class="{ 'vp-warns': warningCount > 0, 'vp-errors': errorCount > 0 }"
        data-help="Analyze: checks the mapping for unused variables, reads before writes and conflicts"
        @click="emit('analyze')"
      >Analyze<span v-if="warningCount > 0">&nbsp;{{ warningCount }}</span></button>
    </div>

    <button
      v-if="form === 'line'" type="button" class="vp-button vp-line" :aria-expanded="unfolded"
      data-help="Variables, folded for lack of height: unfolds them over the Log · Esc folds"
      @click="unfolded = !unfolded"
    >
      <span class="vp-summary">{{ summary.join(' · ') || 'all 0' }}</span><span>{{ unfolded ? '▴' : '▾' }}</span>
    </button>

    <div v-if="form !== 'line' || unfolded" :class="{ 'vp-over': form === 'line' }">
      <div class="vp-choices">
        <button v-for="f in FORMATS" :key="f.id" type="button" class="vp-button" :class="{ 'vp-on': format === f.id }" :aria-pressed="format === f.id" :disabled="show !== 'values'" :data-help="f.help" @click="format = f.id">{{ f.label }}</button>
      </div>
      <div class="vp-choices">
        <button v-for="m in MODES" :key="m.id" type="button" class="vp-button" :class="{ 'vp-on': show === m.id }" :aria-pressed="show === m.id" :data-help="m.help" @click="show = m.id">{{ m.label }}</button>
      </div>
      <div class="vp-grid" :class="form === 'full' ? 'vp-one' : 'vp-two'">
        <div v-for="item in items" :key="item.letter" class="vp-variable" :class="{ 'vp-unused': !item.used }" :data-help="item.help">
          <b>{{ item.letter }}</b>
          <button
            v-if="show === 'values'" type="button" class="vp-value" :class="{ 'vp-unknown': item.outOfRange }" :data-variable="item.index"
            :aria-label="'Edit start value of variable ' + item.letter" @click.stop="openBox(item.index, $event)"
          >{{ item.value }}</button>
          <template v-else-if="item.rows.length">
            <RowRefBadge v-for="row in item.rows" :key="row" :row-index="row" @click="emit('scrollToRow', $event)" />
            <span v-if="item.more">+{{ item.more }}</span>
          </template>
          <span v-else>—</span>
        </div>
      </div>
    </div>
    <VariableBox
      v-if="editing" :letter="String.fromCharCode(65 + editing.index)" :value="variables[editing.index].value" :anchor="editing.anchor"
      @set="storeValue" @close="closeBox"
    />
  </section>
</template>

<style scoped>
.vp-panel { position: relative; flex: none; font-family: var(--font-mono); }

/* Heights as the layout rule counts them: title 24, each line of choices 24, a variable 20 */
.vp-title { display: flex; justify-content: space-between; align-items: center; height: 24px; color: var(--dim); }
.vp-choices { display: flex; gap: 2px; height: 24px; align-items: center; }
.vp-choices .vp-button { flex: 1; }

.vp-button { height: 20px; padding: 0 8px; background: transparent; border: 1px solid var(--line); color: var(--fg); font: inherit; line-height: 18px; cursor: pointer; }
.vp-button:hover:not(:disabled) { background: var(--line); }
.vp-button:disabled { opacity: 0.4; cursor: default; }
.vp-on { background: var(--selection); border-color: var(--accent); }
.vp-warns { border-color: var(--warn); color: var(--warn); }
.vp-errors { border-color: var(--danger); color: var(--danger); }

.vp-line { display: flex; width: 100%; gap: 8px; }
.vp-summary { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
.vp-over { position: absolute; top: 100%; left: 0; right: 0; z-index: 10; padding: 4px; background: var(--surface); border: 1px solid var(--line); box-shadow: 0 6px 16px var(--shadow); }

.vp-grid { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); column-gap: 12px; margin-top: 4px; }
.vp-one { grid-template-rows: repeat(16, 20px); }
.vp-two { grid-template-rows: repeat(8, 20px); }
.vp-variable { display: flex; align-items: center; gap: 6px; overflow: hidden; white-space: nowrap; }
.vp-variable b { width: 2ch; }
.vp-unused { color: var(--dim); }
.vp-value { padding: 0 2px; background: transparent; border: 0; border-bottom: 1px dotted var(--line); color: inherit; font: inherit; cursor: pointer; }
.vp-value:hover, .vp-value:focus-visible { background: var(--line); }
.vp-unknown { color: var(--unknown); }
</style>
