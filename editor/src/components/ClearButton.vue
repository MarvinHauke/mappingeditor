<script setup lang="ts">
/**
 * The × that clears something (plan 0008 step 2): a plain grey ×, red under the pointer; `asking` (the
 * second-press rule) shows "Clear?" in amber. The same everywhere.
 */
defineOptions({ inheritAttrs: false })
defineProps<{ asking?: boolean }>()
</script>

<template>
  <button type="button" class="cb-clear" :class="{ 'cb-asking': asking }" aria-label="Clear" v-bind="$attrs">
    <template v-if="asking">Clear?</template>
    <template v-else>×</template>
  </button>
</template>

<style scoped>
.cb-clear {
  padding: 0 4px;
  background: transparent;
  border: 0;
  color: var(--dim);
  font: inherit;
  font-size: var(--text-size);
  line-height: 1;
  cursor: pointer;
}
.cb-clear:hover:not(:disabled), .cb-clear:focus-visible { color: var(--danger); }
.cb-clear.cb-asking, .cb-clear.cb-asking:hover:not(:disabled) { color: var(--warn); font-size: var(--text-small); }
.cb-clear:disabled { opacity: 0.4; cursor: default; }
</style>
