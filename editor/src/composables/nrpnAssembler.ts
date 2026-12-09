// Assembles NRPNs from CC 99/98 (number), 6 (data MSB) and 38 (data LSB), per channel (plan 0006).
// A CC 6/38/98 outside an NRPN in progress is a plain CC; CC 99 always starts a selection.

/** What one CC becomes: it goes on as a CC, is held back, or is an NRPN with its value so far. */
export type NrpnStep =
  | { kind: 'pass' }
  | { kind: 'hold' }
  | { kind: 'nrpn'; nrpn: number; value: number };

interface ChannelState {
  msb: number | null;
  lsb: number | null;
  dataMsb: number | null;
  lastUpdate: number;
}

/** How long after the last NRPN CC the next one still belongs to it (ms). */
export const NRPN_WINDOW_MS = 100;

export const isNrpnCC = (cc: number): boolean => cc === 99 || cc === 98 || cc === 6 || cc === 38 || cc === 101 || cc === 100;

export function createNrpnAssembler(): { feed(channel: number, cc: number, value: number, timestamp: number): NrpnStep } {
  const states = new Map<number, ChannelState>();
  const stateOf = (channel: number): ChannelState => {
    let s = states.get(channel);
    if (!s) states.set(channel, (s = { msb: null, lsb: null, dataMsb: null, lastUpdate: -Infinity }));
    return s;
  };

  return {
    feed(channel, cc, value, timestamp) {
      if (!isNrpnCC(cc)) return { kind: 'pass' };
      const s = stateOf(channel);
      if (timestamp - s.lastUpdate > NRPN_WINDOW_MS) {
        s.msb = s.lsb = s.dataMsb = null;
      }
      if (cc === 101 || cc === 100) { // an RPN selection ends the NRPN
        s.msb = s.lsb = s.dataMsb = null;
        return { kind: 'pass' };
      }
      const selecting = s.msb !== null;
      switch (cc) {
        case 99: // starts a new selection
          s.msb = value; s.lsb = null; s.dataMsb = null; s.lastUpdate = timestamp;
          return { kind: 'hold' };
        case 98:
          if (!selecting) return { kind: 'pass' };
          s.lsb = value; s.dataMsb = null; s.lastUpdate = timestamp;
          return { kind: 'hold' };
        case 6:
          if (s.msb === null || s.lsb === null) return { kind: 'pass' };
          s.dataMsb = value; s.lastUpdate = timestamp;
          return { kind: 'nrpn', nrpn: (s.msb << 7) | s.lsb, value };
        default: // 38
          if (s.msb === null || s.lsb === null || s.dataMsb === null) return { kind: 'pass' };
          s.lastUpdate = timestamp;
          return { kind: 'nrpn', nrpn: (s.msb << 7) | s.lsb, value: (s.dataMsb << 7) | value };
      }
    },
  };
}
