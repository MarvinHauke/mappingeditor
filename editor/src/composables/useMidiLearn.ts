/**
 * The one MIDI learn (plan 0005 step 6, plan 0002 Decision 32). It belongs to the row it started on,
 * wherever the cursor goes; what a message writes is the core's learnedExtra. It stops when that
 * row's half, the slot or its lock changes.
 */
import { computed, onScopeDispose, reactive, ref, watch } from 'vue';
import { learnedExtra, type Row, type Side } from '@/core';
import { useMidi, type ParsedMidiMessage } from './useMidi';
import { showHelpError, showHelpResult } from './useHelpLine';
import { heardText, messageKey, nextLearn } from './learnView';
import { extraControlOf } from './fieldChoices';
import { LEARN_TIMEOUT_MS, MIDI_INTERFACES, type MidiInterface } from '../constants/midi';
import { rowNumber, tripletOf } from '../services/rowWords';
import { lockedText } from './slotLock';

export interface UseMidiLearnOptions {
  rows: () => Row[];
  slot: () => string;
  isLocked: () => boolean;
  autoAdvance: () => boolean;
  /** Writes what was learned, as one undo step. */
  apply: (row: number, side: Side, learned: { function: number; extra: number }) => void;
  /** Auto-advance went on to this row. */
  advanced: (row: number) => void;
}

export function useMidiLearn(options: UseMidiLearnOptions) {
  const { enableMidi, startLearning, stopLearning } = useMidi();

  const listening = ref<{ row: number; side: Side; left: number } | null>(null);
  const midiInterface = ref<MidiInterface>('trs');
  const error = ref('');
  let countdown: number | undefined;
  let next: number | undefined;
  let errorTimer: number | undefined;
  // The message an auto-advanced learn passes over: the one the row before it just took
  let lastTaken: string | null = null;
  let skip: string | null = null;

  const learns = (row: number, side: Side): boolean => extraControlOf(side, tripletOf(options.rows()[row][side])) === 'learn';

  /** What the learn was started on: any change to it ends the learn. */
  const target = computed(() => {
    const at = listening.value;
    if (!at) return null;
    const words = tripletOf(options.rows()[at.row][at.side]);
    return [options.slot(), options.isLocked(), at.row, at.side, words.base, words.function, words.extra].join(':');
  });
  let startedOn: string | null = null;

  function stop(): void {
    clearInterval(countdown);
    clearTimeout(next);
    if (listening.value) stopLearning();
    listening.value = null;
  }

  function fail(message: string): void {
    stop();
    error.value = message;
    clearTimeout(errorTimer);
    errorTimer = window.setTimeout(() => { error.value = ''; }, 3000);
  }

  /** `auto`: started by auto-advance, not by the button (which listens for any message again). */
  function start(row: number, side: Side, auto = false): void {
    if (options.isLocked()) return showHelpError(lockedText.value);
    stop();
    skip = auto ? lastTaken : null;
    error.value = '';
    listening.value = { row, side, left: LEARN_TIMEOUT_MS / 1000 };
    startedOn = target.value;
    countdown = window.setInterval(() => {
      const at = listening.value;
      if (!at) return;
      at.left--;
      if (at.left <= 0) fail(`Row ${rowNumber(at.row)}: no MIDI received`);
    }, 1000);
    startLearning(heard);
    // The MIDI Monitor may be hidden, and then nothing has opened the inputs yet
    enableMidi().catch((reason: Error) => {
      if (listening.value) fail(reason.message);
    });
  }

  /** A received message; true when the learn took it, false to keep listening. */
  function heard(msg: ParsedMidiMessage): boolean {
    const at = listening.value;
    // Auto-advance: the note off, or the knob still turning, belongs to the row before this one
    if (!at || skip === messageKey(msg)) return false;
    let learned: { function: number; extra: number } | null;
    try {
      learned = learnedExtra(at.side, tripletOf(options.rows()[at.row][at.side]), msg, midiInterface.value);
    } catch {
      return false; // a base that can't learn: nothing to take
    }
    if (!learned) return false; // a message this cell doesn't learn (a note into MCC …)

    lastTaken = messageKey(msg);
    const { row, side } = at;
    stop();
    options.apply(row, side, learned);
    // "USB Host (Ch 17-32)" without its channel range
    const name = MIDI_INTERFACES.find((i) => i.value === midiInterface.value)!.label.split(' (')[0];
    showHelpResult(`Learned row ${rowNumber(row)} ${side}: ${heardText(msg, name)}`);

    const after = options.autoAdvance() ? nextLearn(options.rows().length, row, learns) : null;
    if (after) {
      options.advanced(after.row);
      // Later: the caller of this function ends the learn it just served
      next = window.setTimeout(() => start(after.row, after.side, true), 50);
    }
    return true;
  }

  watch(target, (now) => {
    if (listening.value && now !== startedOn) stop();
  });
  onScopeDispose(stop);

  return reactive({ listening, midiInterface, error, start, stop });
}

export type MidiLearn = ReturnType<typeof useMidiLearn>;
