<script setup lang="ts">
/**
 * The small popup at a cell that holds its editing control (plan 0004 step 1). Takes the focus when
 * it opens; Esc or Enter closes it, and so does a press outside it. With a single control, Shift+Tab
 * steps back one field, as in the field picker.
 */
import { nextTick, onMounted, ref } from 'vue';
import { usePressOutside } from '../composables/usePressOutside';

defineProps<{ help: string; wide?: boolean; alignRight?: boolean }>();
const emit = defineEmits<{ close: [refocus: boolean]; back: [] }>();

const box = ref<HTMLElement | null>(null);

/** Leaving a number box with Enter or Esc commits what was typed: its change fires on blur. */
function closeByKey(event: KeyboardEvent): void {
  // A button in the popup keeps its own Enter
  if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'BUTTON') return;
  event.preventDefault();
  event.stopPropagation();
  (document.activeElement as HTMLElement | null)?.blur();
  emit('close', true);
}

const CONTROLS = 'select:not(:disabled), input:not(:disabled), button:not(:disabled)';

/** Between two controls Shift+Tab is the browser's. */
function backByKey(event: KeyboardEvent): void {
  if ((box.value?.querySelectorAll(CONTROLS).length ?? 0) > 1) return;
  event.preventDefault();
  // As in closeByKey: a number box commits on blur
  (document.activeElement as HTMLElement | null)?.blur();
  emit('back');
}

usePressOutside(box, () => emit('close', false));

onMounted(async () => {
  await nextTick();
  const control = box.value?.querySelector<HTMLElement>(CONTROLS);
  (control ?? box.value)?.focus({ preventScroll: true });
  box.value?.scrollIntoView({ block: 'nearest' });
});
</script>

<template>
  <div
    ref="box"
    class="fpop-box"
    :class="{ 'fpop-wide': wide, 'fpop-right': alignRight }"
    tabindex="-1"
    role="dialog"
    :data-help="help"
    @keydown.esc="closeByKey"
    @keydown.enter="closeByKey"
    @keydown.shift.tab="backByKey"
  >
    <div class="fpop-body"><slot /></div>
  </div>
</template>

<style scoped>
.fpop-box {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 20;
  width: 260px;
  padding: 4px;
  background: #24272d;
  border: 1px solid #34cc99;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.7);
  white-space: nowrap;
  font-size: 12px;
  user-select: text;
  scroll-margin-bottom: calc(var(--help-line-space) + 8px);
}
/* The extra components fill a cell of the old table: give them that height */
.fpop-body { display: flex; height: var(--form-height); }
.fpop-body > * { width: 100%; }
.fpop-wide { width: 420px; }
.fpop-right { left: auto; right: 0; }
</style>
