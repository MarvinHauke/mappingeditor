<script setup lang="ts">
/**
 * MIDI learn for a cell on its LRN function (plan 0002 step 5b, Decision 32): what a received
 * message writes (the channel as the function, the extra) is the core's learnedExtra; this
 * component listens, shows what it heard and reports the result in one 'learned' event.
 */
import { ref, computed, watch, onUnmounted } from 'vue'
import { useMidi, type ParsedMidiMessage } from '../composables/useMidi'
import { learnedExtra, type Side, type Triplet } from '@/core'
import {
  MIDI_INTERFACES,
  LEARN_TIMEOUT_MS,
  type MidiInterface
} from '../constants/midi'
import IconButton from './IconButton.vue'

const props = defineProps<{
  side: Side
  /** The cell's stored words (function LRN, the extra the learn may keep). */
  triplet: Triplet
  isLocked?: boolean
  autoStart?: boolean // Auto-start learning when this prop becomes true
  lastLearnedMessage?: string | null // Last learned message key from parent (to prevent duplicates)
}>()

const emit = defineEmits<{
  learned: [result: { function: number; extra: number }]
  updateLastMessage: [key: string]
}>()

const { startLearning, stopLearning } = useMidi()

// Interface selection (TRS, USB Host, USB Device)
const selectedInterface = ref<MidiInterface>('trs')
const interfaces = MIDI_INTERFACES

// Local learning state (not shared with other instances)
const isLocalLearning = ref<boolean>(false)

// What was heard, for the display
const learnedChannel = ref<number | null>(null)
const learnedValue = ref<number | null>(null)
const learnedType = ref<string>('')
const learningCountdown = ref<number>(10)
const countdownInterval = ref<number | null>(null)
const learnError = ref<string>('')

// Track if we've already auto-started (to prevent duplicate triggers)
const hasAutoStarted = ref(false)

const channelWithOffset = computed(() => {
  if (learnedChannel.value === null) return null
  const iface = interfaces.find((i) => i.value === selectedInterface.value)
  return learnedChannel.value + (iface?.offset || 0)
})

const hasLearnedValue = computed(() => learnedChannel.value !== null && learnedValue.value !== null)

const valueTypeLabel = computed(() => ({ note: 'Note', cc: 'CC', nrpn: 'NRPN' } as Record<string, string>)[learnedType.value] ?? 'Value')

function handleStartLearning(): void {
  learnError.value = ''
  learningCountdown.value = LEARN_TIMEOUT_MS / 1000
  isLocalLearning.value = true

  if (countdownInterval.value) clearInterval(countdownInterval.value)
  countdownInterval.value = window.setInterval(() => {
    learningCountdown.value--
    if (learningCountdown.value <= 0) {
      handleStopLearning()
      learnError.value = 'No MIDI received'
      setTimeout(() => (learnError.value = ''), 3000)
    }
  }, 1000)

  startLearning(handleMidiMessage)
}

function handleStopLearning(): void {
  isLocalLearning.value = false
  if (countdownInterval.value) {
    clearInterval(countdownInterval.value)
    countdownInterval.value = null
  }
  stopLearning()
}

/** Handles a received message; true when the cell took it, false to keep listening. */
function handleMidiMessage(msg: ParsedMidiMessage): boolean {
  const messageKey = `${msg.type}-${msg.channel}-${msg.note ?? msg.cc ?? msg.nrpn ?? 0}`
  // Ignore the message the last learn already took (one MIDI message, several learning cells)
  if (props.lastLearnedMessage === messageKey) return false

  let result: { function: number; extra: number } | null
  try {
    result = learnedExtra(props.side, props.triplet, msg, selectedInterface.value)
  } catch {
    return false // a base that can't learn: nothing to take
  }
  if (!result) return false // a message this cell doesn't learn (a note into MCC …)

  learnedChannel.value = msg.channel
  learnedValue.value = msg.note ?? msg.cc ?? msg.nrpn ?? null
  learnedType.value = msg.type
  emit('updateLastMessage', messageKey)
  handleStopLearning()
  emit('learned', result)
  return true
}

// Auto-start learning when autoStart prop becomes true
watch(
  () => props.autoStart,
  (shouldStart, oldValue) => {
    if (shouldStart && !oldValue && !hasAutoStarted.value && !isLocalLearning.value && !props.isLocked) {
      hasAutoStarted.value = true
      setTimeout(() => {
        handleStartLearning()
      }, 50)
    } else if (!shouldStart) {
      hasAutoStarted.value = false
    }
  }
)

onUnmounted(() => {
  if (countdownInterval.value) {
    clearInterval(countdownInterval.value)
  }
  if (isLocalLearning.value) {
    stopLearning()
  }
})
</script>

<template>
  <div class="learn-container" :class="{ 'container-locked': isLocked }">
    <!-- Interface Selection -->
    <div class="interface-select" :class="{ 'section-locked': isLocked }">
      <label :class="{ 'label-locked': isLocked }">Interface:</label>
      <select v-model="selectedInterface" class="form-select form-select-sm" :disabled="isLocked" :class="{ 'select-locked': isLocked }">
        <option v-for="iface in interfaces" :key="iface.value" :value="iface.value">
          {{ iface.label }}
        </option>
      </select>
    </div>

    <!-- Learn Button / Status -->
    <div class="learn-controls">
      <IconButton
        v-if="!isLocalLearning"
        @click="handleStartLearning"
        class="learn-btn"
        :class="{ 'has-learned': hasLearnedValue, 'btn-locked': isLocked }"
        size="sm"
        variant="success"
        :disabled="isLocked"
      >
        {{ hasLearnedValue ? 'Re-Learn' : 'Start Learning' }}
      </IconButton>

      <div v-else class="learning-status">
        <span class="listening-text">Listening...</span>
        <span class="countdown">{{ learningCountdown }}s</span>
        <IconButton @click="handleStopLearning" size="sm" variant="danger">Cancel</IconButton>
      </div>
    </div>

    <!-- Learned Values Display -->
    <div v-if="hasLearnedValue" class="learned-values">
      <span class="value-label">Channel:</span>
      <span class="value-text">{{ channelWithOffset! + 1 }}</span>
      <span class="value-label">{{ valueTypeLabel }}:</span>
      <span class="value-text">{{ learnedValue }}</span>
    </div>

    <!-- Error Message -->
    <div v-if="learnError" class="learn-error">
      {{ learnError }}
    </div>
  </div>
</template>

<style scoped>
.learn-container {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 2px;
  background-color: #34cc99;
}

.interface-select {
  display: flex;
  align-items: center;
  gap: 8px;
}

.interface-select label {
  font-weight: bold;
  min-width: 70px;
  color: black;
}

.interface-select select {
  flex: 1;
  background-color: rgba(0, 0, 0, 0.1);
  color: black;
  border: 1px solid rgba(0, 0, 0, 0.2);
  padding: 4px 8px;
}

.learn-controls {
  display: flex;
  align-items: center;
}

.learn-btn {
  background-color: #f1f700 !important;
  border-color: #d4da00 !important;
  color: black;
  font-weight: bold;
  width: 100%;
}

.learn-btn:hover {
  background-color: #fff700 !important;
  border-color: #e6ec00 !important;
}

.learn-btn.has-learned {
  background-color: #4ecdc4 !important;
}

.btn-info:hover {
  background-color: #3db9b0 !important;
}

.learning-status {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 8px;
  background-color: rgba(241, 247, 0, 0.3);
  border-radius: 3px;
  border: 2px solid #f1f700;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0%,
  100% {
    border-color: #f1f700;
  }
  50% {
    border-color: #34cc99;
  }
}

.listening-text {
  flex: 1;
  font-weight: bold;
  color: black;
}

.countdown {
  font-weight: bold;
  color: #ff4444;
  min-width: 30px;
  text-align: right;
}

.learned-values {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  background-color: rgba(0, 0, 0, 0.1);
}

.value-label {
  font-weight: bold;
  color: black;
}

.value-text {
  color: black;
  background-color: rgba(255, 255, 255, 0.3);
  padding: 2px 6px;
  border-radius: 2px;
}

.learn-error {
  padding: 6px 8px;
  background-color: #ff4444;
  color: white;
  border-radius: 3px;
  text-align: center;
  font-weight: bold;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
