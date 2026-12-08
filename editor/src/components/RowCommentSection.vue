<script setup lang="ts">
import type { AnalyzerWarning } from '../composables/useStaticAnalyzer';
import type { ShownValue } from '../services/rowValues';

defineProps<{
  rowIndex: number;
  sourceEmpty: boolean;
  destinationEmpty: boolean;
  hasCopiedSource: boolean;
  hasCopiedDestination: boolean;
  modelValue: string;
  warnings: AnalyzerWarning[];
  /** A number, or unknown (a row's value, a SETV mode) with its label and tooltip. */
  sourceValue: ShownValue;
  destinationValue: ShownValue;
  isSourceSkip: boolean;
  isDestinationSkip: boolean;
  sourceSkipActive: boolean;
  destinationSkipActive: boolean;
  isLocked?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
  'copySource': [rowIndex: number];
  'pasteSource': [rowIndex: number];
  'clearSource': [rowIndex: number];
  'copyDestination': [rowIndex: number];
  'pasteDestination': [rowIndex: number];
  'clearDestination': [rowIndex: number];
  'noticeWarning': [warningId: string, warning: AnalyzerWarning];
}>();

function getWarningIcon(severity: string): string {
  switch (severity) {
    case 'error': return '!';
    case 'warning': return '!';
    case 'info': return 'i';
    default: return '!';
  }
}

// Value formatting helpers
function toHex(value: number): string {
  return '0x' + value.toString(16).toUpperCase().padStart(4, '0');
}

function toBinary(value: number): string {
  return '0b' + value.toString(2).padStart(16, '0');
}

function toPercent(value: number): number {
  return Math.round((value / 4095) * 100);
}

// Compute boolean value
// For normal values: true if value > 0
// For Skip commands: true if skip is active (will skip rows)
function getBoolValue(value: number, isSkip: boolean, skipActive: boolean): string {
  if (isSkip) {
    return skipActive ? 'TRUE' : 'FALSE';
  }
  return value > 0 ? 'TRUE' : 'FALSE';
}
</script>

<template>
  <div class="row-comment-section">
    <div class="comment-sections">
      <div class="source-section">
        <div class="section-header">
          <span class="section-label">Source:</span>
          <button
            class="action-btn"
            @click="emit('copySource', rowIndex)"
            data-help="Copy source: copies this row's source"
            aria-label="Copy source"
            :disabled="sourceEmpty"
          >C</button>
          <button
            class="action-btn"
            @click="emit('pasteSource', rowIndex)"
            data-help="Paste source: puts the copied source in here"
            aria-label="Paste source"
            :disabled="!hasCopiedSource"
          >P</button>
          <button
            class="action-btn"
            @click="emit('clearSource', rowIndex)"
            data-help="Clear source: empties this row's source"
            aria-label="Clear source"
            :disabled="sourceEmpty || isLocked"
          >X</button>
        </div>
        <div class="value-display">
          <template v-if="sourceValue.kind === 'value'">
            <span class="value-item value-dec">{{ sourceValue.value }}</span>
            <span class="value-item value-hex">{{ toHex(sourceValue.value) }}</span>
            <span class="value-item value-bin">{{ toBinary(sourceValue.value) }}</span>
            <span class="value-item value-bool" :class="{ 'bool-true': getBoolValue(sourceValue.value, isSourceSkip, sourceSkipActive) === 'TRUE' }">
              {{ getBoolValue(sourceValue.value, isSourceSkip, sourceSkipActive) }}
            </span>
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: toPercent(sourceValue.value) + '%' }"></div>
            </div>
          </template>
          <span v-else class="value-item value-dec" :data-help="sourceValue.title">{{ sourceValue.label }}</span>
        </div>
      </div>

      <div class="section-separator"></div>

      <div class="destination-section">
        <div class="section-header">
          <span class="section-label">Dest:</span>
          <button
            class="action-btn"
            @click="emit('copyDestination', rowIndex)"
            data-help="Copy destination: copies this row's destination"
            aria-label="Copy destination"
            :disabled="destinationEmpty"
          >C</button>
          <button
            class="action-btn"
            @click="emit('pasteDestination', rowIndex)"
            data-help="Paste destination: puts the copied destination in here"
            aria-label="Paste destination"
            :disabled="!hasCopiedDestination"
          >P</button>
          <button
            class="action-btn"
            @click="emit('clearDestination', rowIndex)"
            data-help="Clear destination: empties this row's destination"
            aria-label="Clear destination"
            :disabled="destinationEmpty || isLocked"
          >X</button>
        </div>
        <div class="value-display">
          <template v-if="destinationValue.kind === 'value'">
            <span class="value-item value-dec">{{ destinationValue.value }}</span>
            <span class="value-item value-hex">{{ toHex(destinationValue.value) }}</span>
            <span class="value-item value-bin">{{ toBinary(destinationValue.value) }}</span>
            <span class="value-item value-bool" :class="{ 'bool-true': getBoolValue(destinationValue.value, isDestinationSkip, destinationSkipActive) === 'TRUE' }">
              {{ getBoolValue(destinationValue.value, isDestinationSkip, destinationSkipActive) }}
            </span>
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: toPercent(destinationValue.value) + '%' }"></div>
            </div>
          </template>
          <span v-else class="value-item value-dec" :data-help="destinationValue.title">{{ destinationValue.label }}</span>
        </div>
      </div>
    </div>

    <!-- Warnings Section -->
    <div v-if="warnings.length > 0" class="warnings-section">
      <div
        v-for="(warning, idx) in warnings"
        :key="warning.id || idx"
        class="warning-item"
        :class="`warning-${warning.severity}`"
      >
        <span class="warning-badge" :class="`badge-${warning.severity}`">
          {{ getWarningIcon(warning.severity) }}
        </span>
        <div class="warning-content">
          <span class="warning-message">{{ warning.message }}</span>
          <span v-if="warning.details" class="warning-details">{{ warning.details }}</span>
        </div>
        <button
          class="action-btn notice-btn"
          @click="emit('noticeWarning', warning.id, warning)"
          data-help="Acknowledge: hides this warning in the row; the Log can show it again"
          aria-label="Acknowledge this warning"
        >&#10003;</button>
      </div>
    </div>

    <textarea
      :value="modelValue"
      @change="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
      class="comment-textarea"
      data-help="Row comment: a note on this row, saved in JSON and Markdown, not in the .MAP · type in it"
      placeholder="Add a comment for this row..."
      rows="2"
    ></textarea>
  </div>
</template>

<style scoped>
.row-comment-section {
  grid-column: 1 / -1;
  background-color: var(--surface);
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 8px;
  margin-top: 4px;
  margin-bottom: 4px;
  animation: unfold 0.2s ease-out;
}

@keyframes unfold {
  from {
    opacity: 0;
    max-height: 0;
    padding: 0 8px;
  }
  to {
    opacity: 1;
    max-height: 200px;
    padding: 8px;
  }
}

.comment-sections {
  display: flex;
  align-items: center;
  gap: 0;
  margin-bottom: 8px;
  padding: 4px 6px;
  background-color: transparent;
  border-radius: 3px;
}

.source-section,
.destination-section {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
}

.section-separator {
  width: 1px;
  height: 24px;
  background-color: var(--line);
  margin: 0 8px;
  flex-shrink: 0;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.section-label {
  font-size: 11px;
  color: var(--fg);
  font-weight: bold;
  min-width: 50px;
}

.value-display {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  font-family: var(--font-mono);
  font-size: 12px;
}

.value-item {
  white-space: nowrap;
}

.value-dec {
  color: var(--fg);
  font-weight: bold;
  min-width: 50px;
}

.value-hex {
  color: var(--dim);
  min-width: 70px;
}

.value-bin {
  color: var(--dim);
}

.value-bool {
  color: var(--dim);
  font-weight: bold;
  min-width: 50px;
}

.value-bool.bool-true {
  color: var(--fg);
}

.progress-bar {
  flex: 1;
  height: 8px;
  background-color: var(--sunken);
  border: 1px solid var(--line);
  overflow: hidden;
  min-width: 80px;
  max-width: 150px;
}

.progress-fill {
  height: 100%;
  background-color: var(--dim);
  transition: width 0.2s ease;
}

.action-btn {
  padding: 3px 8px;
  font-size: 10px;
  font-weight: bold;
  border: 1px solid var(--line);
  background-color: var(--sunken);
  color: var(--fg);
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

.action-btn:hover:not(:disabled) {
  background-color: var(--line);
}

.action-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Warnings Section */
.warnings-section {
  margin-bottom: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.warning-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 4px;
  font-size: 11px;
}

.warning-error {
  border: 1px solid var(--danger);
}

.warning-warning {
  border: 1px solid var(--warn);
}

.warning-info {
  border: 1px solid var(--line);
}

.warning-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  font-size: 10px;
  font-weight: bold;
  flex-shrink: 0;
}

.badge-error {
  background-color: var(--danger);
  color: var(--bg);
}

.badge-warning {
  background-color: var(--warn);
  color: var(--bg);
}

.badge-info {
  background-color: var(--dim);
  color: var(--bg);
}

.notice-btn {
  color: var(--dim);
  margin-left: auto;
  flex-shrink: 0;
  font-size: 12px;
  padding: 2px 6px;
}

.notice-btn:hover:not(:disabled) {
  color: var(--fg);
}

.warning-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}

.warning-message {
  color: var(--fg);
  font-weight: 500;
}

.warning-details {
  color: var(--dim);
  font-size: 10px;
}

.comment-textarea {
  width: 100%;
  background-color: var(--sunken);
  border: 1px solid var(--line);
  color: var(--fg);
  padding: 6px;
  font-size: 12px;
  resize: vertical;
  min-height: 40px;
}

.comment-textarea:focus {
  outline: none;
  border-color: var(--accent);
}

.comment-textarea::placeholder {
  color: var(--dim);
}
</style>
