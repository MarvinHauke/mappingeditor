// Which rows listen to a MIDI message (plan 0006 Decision 4): the rows whose source half reads that
// message type, channel and number (Appendix A, source bases MIDI, MCC, NRPN).
import type { MappingDocument } from './documentModel';
import type { LearnMessage } from './fieldRules';
import { tripletOf } from './lookup';
import { SOURCE_BASE } from './bases';
import { EMPTY_KEY } from './mapLayout';

const NOTE_ON_OFF = 6, NOTE_VELOCITY = 126, NOTE_AFTERTOUCH = 246, NOTE_END = 366; // 120 notes each

/** Does a MIDI source's extra (Appendix A, SOURCE_MIDI_EXTRA) read this message? */
function midiExtraReads(extra: number, msg: LearnMessage): boolean {
  if (extra <= 2) return msg.type === 'note'; // NOTE, GATE, VELO: any note
  if (extra === 3) return msg.type === 'aftertouch'; // PRSR: channel pressure
  if (extra === 4) return msg.type === 'pitchbend';
  if (extra === 5) return msg.type === 'program';
  if (extra < NOTE_VELOCITY) return msg.type === 'note' && msg.note === extra - NOTE_ON_OFF;
  if (extra < NOTE_AFTERTOUCH) return msg.type === 'note' && msg.note === extra - NOTE_VELOCITY;
  if (extra < NOTE_END) return msg.type === 'polyaftertouch' && msg.note === extra - NOTE_AFTERTOUCH;
  return false; // empty, or past the defined 0..365
}

/**
 * The rows (0-69, ascending) whose source half reacts to `msg`. The channel is the function word
 * modulo 16; the port (TRS, USB host, USB device) is not matched, the browser cannot tell it.
 * MCC: the controller number, a level row or an event row alike (the event's value is not compared:
 * the row listens to the controller). NRPN: its number. Learn rows (function 48), empty halves and
 * other bases never listen.
 */
export function listeningRows(document: MappingDocument, msg: LearnMessage): number[] {
  const rows: number[] = [];
  document.rows.forEach((row, index) => {
    const { base, function: fn, extra } = tripletOf(row.source);
    if (fn >= 48 || fn % 16 !== msg.channel) return; // 0xFFFF is >= 48 too
    let reads = false;
    if (base === SOURCE_BASE.MCC) {
      if (msg.type === 'cc') {
        const cc = extra === EMPTY_KEY ? 0 : (extra & 0x8000) !== 0 ? (extra >> 8) & 0x7f : extra;
        reads = cc === msg.cc && (extra === EMPTY_KEY || (extra & 0x8000) !== 0 || extra <= 127);
      }
    } else if (base === SOURCE_BASE.NRPN) {
      reads = msg.type === 'nrpn' && extra === msg.nrpn;
    } else if (base === SOURCE_BASE.MIDI) {
      reads = midiExtraReads(extra, msg);
    }
    if (reads) rows.push(index);
  });
  return rows;
}
