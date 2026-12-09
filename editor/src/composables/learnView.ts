/** The plain parts of a MIDI learn (plan 0005 step 6): what it says and where auto-advance goes. */
import type { Side } from '@/core';

/** What a learn needs of a received message. */
export interface HeardMessage {
  type: string;
  channel: number;
  note?: number;
  cc?: number;
  nrpn?: number;
}

/** The same note or controller has the same key, whatever its value. */
export const messageKey = (m: HeardMessage): string => `${m.type}-${m.channel}-${m.note ?? m.cc ?? m.nrpn ?? 0}`;

/** "USB Host channel 1, Note 60": channels count from 1 on each interface, as on the NerdSEQ. */
export function heardText(m: HeardMessage, interfaceName: string): string {
  const kind = ({ note: 'Note', cc: 'CC', nrpn: 'NRPN' } as Record<string, string>)[m.type] ?? 'Value';
  return `${interfaceName} channel ${m.channel + 1}, ${kind} ${m.note ?? m.cc ?? m.nrpn ?? 0}`;
}

export const listeningText = (row: string, secondsLeft: number): string => `Row ${row} listening · ${secondsLeft} s`;

/** The next row after `after` with a half on LRN, the source's first; null when there is none. */
export function nextLearn(rowCount: number, after: number, learns: (row: number, side: Side) => boolean): { row: number; side: Side } | null {
  for (let row = after + 1; row < rowCount; row++) {
    for (const side of ['source', 'destination'] as const) if (learns(row, side)) return { row, side };
  }
  return null;
}
