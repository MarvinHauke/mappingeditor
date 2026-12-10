import { ref, watch } from 'vue';

// localStorage keys
const SELECTION_TOOLBAR_VISIBLE_KEY = 'nerdseq-show-selection-toolbar';
const MIDI_MONITOR_VISIBLE_KEY = 'nerdseq-show-midi-monitor';
const VARIABLE_MONITOR_VISIBLE_KEY = 'nerdseq-show-variable-monitor';
const LOG_MONITOR_VISIBLE_KEY = 'nerdseq-show-log-monitor';
const MIDI_LEARN_AUTO_ADVANCE_KEY = 'nerdseq-midi-learn-auto-advance';
const ROW_INDEX_DISPLAY_KEY = 'row-index-display-hex';
const VIM_KEYS_KEY = 'nerdseq-vim-keys';

function createPanelState() {
  // Paste auto-advance went with the row paste (plan 0012 Decision 16)
  localStorage.removeItem('nerdseq-paste-auto-advance');

  // Panel visibility state (controlled from Settings Panel)
  // All on until turned off. The MIDI Monitor asks for MIDI access only once its tab is opened
  const showSelectionToolbar = ref(localStorage.getItem(SELECTION_TOOLBAR_VISIBLE_KEY) !== 'false');
  const showMidiMonitor = ref(localStorage.getItem(MIDI_MONITOR_VISIBLE_KEY) !== 'false');
  const showVariableMonitor = ref(localStorage.getItem(VARIABLE_MONITOR_VISIBLE_KEY) !== 'false');
  const showLogMonitor = ref(localStorage.getItem(LOG_MONITOR_VISIBLE_KEY) !== 'false');
  const midiLearnAutoAdvance = ref(localStorage.getItem(MIDI_LEARN_AUTO_ADVANCE_KEY) !== 'false'); // Default: true

  // Vim keys in the table (plan 0004 Decision 47): on unless turned off
  const vimKeys = ref(localStorage.getItem(VIM_KEYS_KEY) !== 'false');

  // Row index display format (hex/decimal)
  // Hex unless the user chose decimal (plan 0005 Decision 35)
  const displayRowIndexAsHex = ref(true);

  // Watch and persist panel visibility
  watch(showSelectionToolbar, (val) => {
    localStorage.setItem(SELECTION_TOOLBAR_VISIBLE_KEY, val.toString());
  });
  watch(showMidiMonitor, (val) => {
    localStorage.setItem(MIDI_MONITOR_VISIBLE_KEY, val.toString());
  });
  watch(showVariableMonitor, (val) => {
    localStorage.setItem(VARIABLE_MONITOR_VISIBLE_KEY, val.toString());
  });
  watch(showLogMonitor, (val) => {
    localStorage.setItem(LOG_MONITOR_VISIBLE_KEY, val.toString());
  });
  watch(midiLearnAutoAdvance, (val) => {
    localStorage.setItem(MIDI_LEARN_AUTO_ADVANCE_KEY, val.toString());
  });

  watch(vimKeys, (val) => {
    localStorage.setItem(VIM_KEYS_KEY, val.toString());
  });

  function initDisplayPreferences(): void {
    displayRowIndexAsHex.value = localStorage.getItem(ROW_INDEX_DISPLAY_KEY) !== 'false';
  }

  // Persist row index display preference
  function watchDisplayRowIndexAsHex(onChangeCallback: () => void): void {
    watch(displayRowIndexAsHex, (val) => {
      localStorage.setItem(ROW_INDEX_DISPLAY_KEY, val.toString());
      onChangeCallback();
    });
  }

  return {
    // Panel visibility
    showSelectionToolbar,
    showMidiMonitor,
    showVariableMonitor,
    showLogMonitor,
    // Auto-advance settings
    midiLearnAutoAdvance,
    // Keys
    vimKeys,
    // Row index display
    displayRowIndexAsHex,
    initDisplayPreferences,
    watchDisplayRowIndexAsHex
  };
}

let instance: ReturnType<typeof createPanelState> | null = null;

export function usePanelState() {
  if (!instance) instance = createPanelState();
  return instance;
}
