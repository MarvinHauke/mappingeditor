<script setup lang="ts">
/** The left column's Debug tab: the debug lines as plain text, time, source, text; newest last (plan 0015 step 3). */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useWarningLog } from '../composables/useWarningLog';
import { formatTime } from '../composables/logView';

const { entries } = useWarningLog();
// The log holds newest first
const lines = computed(() => entries.value.filter((e) => e.type === 'debug').reverse());

const box = ref<HTMLElement | null>(null);
/** Follows the newest line unless the user scrolled up to read. */
let atEnd = true;
const onScroll = (): void => {
  const el = box.value;
  if (el) atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
};
const toEnd = (): void => { if (box.value) box.value.scrollTop = box.value.scrollHeight; };
onMounted(toEnd);
watch(() => lines.value[lines.value.length - 1]?.id, () => { if (atEnd) void nextTick(toEnd); });
</script>

<template>
  <div ref="box" class="dl-box" tabindex="0" data-group="debug" data-item aria-label="Debug lines" data-help="Debug: what the editor did behind the scenes, newest last · the download in History holds it too" @scroll="onScroll">
    <div v-if="lines.length === 0" class="dl-empty">No debug lines yet</div>
    <div v-for="line in lines" :key="line.id" class="dl-line">
      <span class="dl-time">{{ formatTime(line.timestamp) }}</span>
      <span class="dl-source">{{ line.source }}</span>
      <span class="dl-text">{{ line.message }}</span>
    </div>
  </div>
</template>

<style scoped>
.dl-box { flex: 1; min-height: 0; overflow-y: auto; font-size: var(--text-tiny); line-height: 1.4; }
.dl-line { display: flex; gap: 6px; padding: 1px 0; }
.dl-time, .dl-source { flex: none; color: var(--dim); }
.dl-source { min-width: 8ch; }
.dl-text { flex: 1; min-width: 0; color: var(--fg); word-break: break-word; }
.dl-empty { color: var(--dim); }
</style>
