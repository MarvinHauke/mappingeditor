<script setup lang="ts">
import { ref } from 'vue'

/**
 * ToastNotifications - Transient notification display component
 * 
 * Shows temporary toast messages for important user feedback.
 * Use sparingly for significant events that need immediate attention.
 */

export interface ToastMessage {
  id: number
  message: string
  type: 'success' | 'info' | 'warning' | 'error'
}

const toasts = ref<ToastMessage[]>([])
let idCounter = 0

function show(message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info', duration = 5000): void {
  const toast: ToastMessage = {
    id: ++idCounter,
    message,
    type
  }
  toasts.value.push(toast)

  if (duration > 0) {
    setTimeout(() => {
      dismiss(toast.id)
    }, duration)
  }
}

function dismiss(id: number): void {
  const index = toasts.value.findIndex(t => t.id === id)
  if (index > -1) {
    toasts.value.splice(index, 1)
  }
}

// Expose methods for parent component
defineExpose({
  show,
  dismiss
})
</script>

<template>
  <div class="tn-stack">
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="tn-toast"
      :class="'tn-' + toast.type"
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
    >
      <div class="tn-head">
        <span class="tn-type">{{ toast.type.toUpperCase() }}</span>
        <button type="button" class="tn-close" @click="dismiss(toast.id)" aria-label="Close">×</button>
      </div>
      <div class="tn-body">{{ toast.message }}</div>
    </div>
  </div>
</template>

<style scoped>
.tn-stack {
  position: fixed;
  left: 0;
  bottom: var(--help-line-space);
  z-index: 1100;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  width: 360px;
  max-width: 100vw;
  pointer-events: none;
}
.tn-toast {
  background: var(--surface);
  color: var(--fg);
  border: 1px solid var(--line);
  border-left: 3px solid var(--dim);
  box-shadow: 0 6px 20px var(--shadow);
  font-family: var(--font-mono);
  font-size: var(--text-small);
  pointer-events: auto;
}
.tn-head { display: flex; justify-content: space-between; align-items: center; padding: 2px 4px 0 10px; color: var(--dim); }
.tn-body { padding: 2px 10px 8px; overflow-wrap: anywhere; }
.tn-close { background: none; border: 0; color: var(--dim); font: inherit; font-size: 18px; line-height: 1; cursor: pointer; }
.tn-close:hover { color: var(--fg); }
.tn-warning { border-left-color: var(--warn); }
.tn-warning .tn-type { color: var(--warn); }
.tn-error { border-left-color: var(--danger); }
.tn-error .tn-type { color: var(--danger); }
</style>
