<script setup lang="ts">
/**
 * The small popup at a cell that holds its editing control (plan 0004 step 1). Takes the focus when
 * it opens; Esc or Enter closes it, and so does a press outside it.
 */
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

defineProps<{ help: string; wide?: boolean; alignRight?: boolean }>();
const emit = defineEmits<{ close: [refocus: boolean] }>();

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

const pressed = (event: PointerEvent): void => {
  if (!box.value || box.value.contains(event.target as Node)) return;
  (document.activeElement as HTMLElement | null)?.blur();
  emit('close', false);
};

onMounted(async () => {
  document.addEventListener('pointerdown', pressed, true);
  await nextTick();
  const control = box.value?.querySelector<HTMLElement>('select:not(:disabled), input:not(:disabled), button:not(:disabled)');
  (control ?? box.value)?.focus({ preventScroll: true });
  box.value?.scrollIntoView({ block: 'nearest' });
});
onBeforeUnmount(() => document.removeEventListener('pointerdown', pressed, true));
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
