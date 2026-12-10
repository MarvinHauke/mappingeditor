<script setup lang="ts">
/**
 * The right side column (plan 0005 Decision 36): one tab bar, Variables | History | Problems n, as the
 * left column has. Pin keeps History or Problems in view below Variables, with the resize bar between
 * (plan 0015 Decision 9). Nothing is pinned by default; Variables then has the whole height.
 */
import { computed } from 'vue';
import SplitHandle from './SplitHandle.vue';
import { RIGHT_TAB_NAMES, type RightTab, type RightTabs } from '../composables/rightTabs';

const props = defineProps<{
  tabs: RightTabs;
  /** The main part's height with a pinned tab below it (tab bar included); null: both share the column. */
  height: number | null;
  /** On the Problems tab: "5" unseen, "· 2 seen" dim; null when there are no problems. */
  problems: { unseen: number; seen: number } | null;
}>();

const emit = defineEmits<{
  open: [tab: RightTab];
  pin: [tab: 'history' | 'problems' | null];
  /** Null: back to what Variables needs. */
  resize: [height: number | null];
}>();

const mainStyle = computed(() => (props.tabs.pinned && props.height !== null ? { height: props.height + 'px', flex: 'none' } : {}));
const canPin = computed(() => !props.tabs.pinned && props.tabs.shown.length > 1 && (props.tabs.open === 'history' || props.tabs.open === 'problems') && props.tabs.shown.includes('variables'));
const help = (tab: RightTab): string => ({
  variables: 'Variables tab: the 16 variables, their values and which rows use them',
  history: 'History tab: your edits and the notices that need you',
  problems: 'Problems tab: what the analysis found in the mapping · click one to jump to its row',
})[tab];
</script>

<template>
  <div class="rc-column" data-fit-column>
    <section class="rc-part rc-main" :style="mainStyle">
      <div class="rc-tabs" role="tablist" data-group="columntabs">
        <button
          v-for="tab in tabs.main" :key="tab" type="button" role="tab" class="rc-tab" :class="{ 'rc-on': tabs.open === tab }"
          :aria-selected="tabs.open === tab" :data-help="help(tab)" @click="emit('open', tab)"
        >{{ RIGHT_TAB_NAMES[tab] }}<template v-if="tab === 'problems' && problems"><span class="rc-note">{{ problems.unseen }}</span><span v-if="problems.seen > 0" class="rc-seen">· {{ problems.seen }} seen</span></template></button>
        <button
          v-if="canPin" type="button" class="rc-pin" aria-pressed="false"
          data-help="Pin: keeps this tab in view below Variables" @click="emit('pin', tabs.open as 'history' | 'problems')"
        >Pin</button>
      </div>
      <div class="rc-body"><slot v-if="tabs.open" :name="tabs.open" /></div>
    </section>

    <template v-if="tabs.pinned">
      <SplitHandle
        label="Height of the Variables part" :inset="4" :pulled="false"
        help="Split: drag, or Up and Down, to size the part above · double-click: as high as Variables needs"
        @resize="emit('resize', $event)"
      />
      <section class="rc-part rc-pinned">
        <div class="rc-tabs" data-group="pinned">
          <span class="rc-tab rc-on">{{ RIGHT_TAB_NAMES[tabs.pinned] }}<template v-if="tabs.pinned === 'problems' && problems"><span class="rc-note">{{ problems.unseen }}</span><span v-if="problems.seen > 0" class="rc-seen">· {{ problems.seen }} seen</span></template></span>
          <button type="button" class="rc-pin rc-on" aria-pressed="true" data-help="Unpin: the tabs share the whole column again" @click="emit('pin', null)">Unpin</button>
        </div>
        <div class="rc-body"><slot :name="tabs.pinned" /></div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.rc-column { display: flex; flex-direction: column; height: 100%; min-height: 0; font-family: var(--font-mono); }
.rc-part { display: flex; flex-direction: column; min-height: 0; }
.rc-main { flex: 1 1 0; }
.rc-pinned { flex: 1 1 0; }

/* 32px, as the layout rule counts the tab bar */
.rc-tabs { flex: none; display: flex; align-items: stretch; gap: 2px; height: 32px; padding: 4px 14px 0; border-bottom: 1px solid var(--line); }
.rc-tab, .rc-pin { padding: 0 10px; background: transparent; border: 0; border-bottom: 2px solid transparent; color: var(--dim); font: inherit; line-height: 24px; }
button.rc-tab, .rc-pin { cursor: pointer; white-space: nowrap; }
.rc-tab.rc-on { color: var(--fg); border-bottom-color: var(--accent); }
.rc-pin { margin-left: auto; }
.rc-note { margin-left: 4px; color: var(--accent); }
.rc-seen { margin-left: 4px; color: var(--dim); }
button.rc-tab:hover, .rc-pin:hover { color: var(--fg); }

.rc-body { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 10px 14px 12px; overflow: hidden auto; }
</style>
