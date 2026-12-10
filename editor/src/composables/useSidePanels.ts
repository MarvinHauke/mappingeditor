/**
 * How the side columns and the table work together (plan 0005 steps 6, 8): the MIDI learn, the strips
 * of a folded column, and what a panel does to the table. A drawer would cover what it leads to, so
 * it closes first.
 */
import { computed, nextTick, watch, type Ref } from 'vue';
import type { FieldName, Row, Side } from '@/core';
import { useMidiLearn } from './useMidiLearn';
import { showHelpError, showHelpResult } from './useHelpLine';
import { TAB_NAMES, type LeftTab, type LeftTabs } from './leftTabs';
import { RIGHT_TAB_NAMES, type RightTab, type RightTabs } from './rightTabs';
import { rowNumber } from '../services/rowWords';
import { lockedText } from './slotLock';

export interface UseSidePanelsOptions {
  rows: () => Row[];
  activeSlot: Ref<string>;
  isLocked: Ref<boolean>;
  autoAdvance: Ref<boolean>;
  /** Writes what a learn heard, as one undo step. */
  applyLearn: (row: number, side: Side, learned: { function: number; extra: number }) => void;
  leftTabs: Ref<LeftTabs>;
  wanted: Ref<LeftTab>;
  rightTabs: Ref<RightTabs>;
  rightWanted: Ref<RightTab>;
  /** The left column's Debug view: closed by every request for a tab. */
  debug: Ref<boolean>;
  panels: { selection: Ref<boolean>; variables: Ref<boolean>; log: Ref<boolean> };
  shell: Ref<{ openDrawer: (side: 'left' | 'right') => void; closeDrawer: () => void } | null>;
  table: Ref<{ openAt: (row: number, side: Side, field: FieldName) => Promise<void>; goTo: (row: number, focus: boolean) => Promise<void> } | null>;
  selectionPanel: Ref<{ focusLearn: (side: Side) => void } | null>;
}

export function useSidePanels(o: UseSidePanelsOptions) {
  const learn = useMidiLearn({
    rows: o.rows,
    slot: () => o.activeSlot.value,
    isLocked: () => o.isLocked.value,
    autoAdvance: () => o.autoAdvance.value,
    apply: o.applyLearn,
    // The cursor follows the learn to the next row; the focus stays on the Learn button
    advanced: (row) => void o.table.value?.goTo(row, false),
  });
  // The learn's controls are the panel's: without it there is nothing to see or cancel
  watch(o.panels.selection, (shown) => { if (!shown) learn.stop(); });

  // On the Selection tab's label while another tab is open (plan 0005 Decision 30)
  const learnNote = computed(() => (learn.listening ? `${rowNumber(learn.listening.row)} ${learn.listening.left} s` : ''));

  // A column that does not fit is a strip of these names
  const strips = computed(() => ({
    left: o.leftTabs.value.shown.map((tab) => ({
      id: tab,
      label: tab === 'selection' && learnNote.value ? `${TAB_NAMES[tab]} · ${learnNote.value}` : TAB_NAMES[tab],
    })),
    right: o.rightTabs.value.shown.map((tab) => ({ id: tab, label: RIGHT_TAB_NAMES[tab] })),
  }));

  function openFromStrip(side: 'left' | 'right', id: string): void {
    if (side === 'left' && (id === 'selection' || id === 'connections')) {
      o.wanted.value = id;
      o.debug.value = false;
    }
    // A pinned tab is in view already
    if (side === 'right' && id !== o.rightTabs.value.pinned && (id === 'variables' || id === 'history' || id === 'problems')) o.rightWanted.value = id;
  }

  function editFromPanel(row: number, side: Side, field: FieldName): void {
    o.shell.value?.closeDrawer();
    void o.table.value?.openAt(row, side, field);
  }

  function scrollFromPanel(row: number): void {
    o.shell.value?.closeDrawer();
    void o.table.value?.goTo(row, true);
  }

  /** A LRN field was opened: the panel shows its row and the Learn button takes the focus. */
  async function openLearn(_row: number, side: Side): Promise<void> {
    if (!o.panels.selection.value) return showHelpResult('LRN: turn the Selection panel on under Settings → Panels');
    if (o.isLocked.value) return showHelpError(lockedText.value);
    o.debug.value = false;
    if (o.leftTabs.value.pinned !== 'selection') o.wanted.value = 'selection';
    o.shell.value?.openDrawer('left');
    await nextTick();
    o.selectionPanel.value?.focusLearn(side);
    await nextTick();
    showHelpResult('LRN: press Start Learning in the Selection panel');
  }

  return { learn, strips, learnNote, openFromStrip, editFromPanel, scrollFromPanel, openLearn };
}
