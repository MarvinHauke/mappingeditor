<script setup lang="ts">
/**
 * The × that clears something (plan 0008 step 2, Decision 20): the close symbol, dim, red under the
 * pointer, at least 20×20; `asking` (the second-press rule) shows "Clear?" in amber. The same everywhere.
 */
import SymbolIcon from './SymbolIcon.vue';

defineOptions({ inheritAttrs: false })
defineProps<{ asking?: boolean }>()
</script>

<template>
  <button type="button" class="sym-btn sym-btn-danger cb-clear" :class="{ 'cb-asking': asking }" aria-label="Clear" v-bind="$attrs">
    <template v-if="asking">Clear?</template>
    <SymbolIcon v-else name="close" />
  </button>
</template>

<style scoped>
.cb-clear.cb-asking, .cb-clear.cb-asking:hover:not(:disabled) { color: var(--warn); font-size: var(--text-small); padding: 0 4px; }
</style>
