// Base keys and the empty label at the front door (plan 0002, Decision 32), so the app needs no
// constants of its own. Keys are the device labels (Appendix A); fieldRules.test.ts checks them
// against the generated tables, so a firmware re-run that moves a base fails a test.

export const SOURCE_BASE = {
  CV: 0, TRIG: 1, TRCK: 2, AUTM: 3, ENV: 4, MIDI: 5, MCC: 6, NRPN: 7,
  I2C: 8, VAR: 9, CALC: 10, SKIP: 11, GLOB: 12, EXT: 13, CTRL: 14,
} as const;

export const DESTINATION_BASE = {
  CV: 0, TRIG: 1, TRCK: 2, AUTM: 3, ENV: 4, MCON: 5, I2C: 6, AUDI: 7, SETV: 8, RNDM: 9,
  GLOB: 10, CV16: 11, TABL: 12, MIDI: 13, DUAL: 14, SKIP: 15, VISU: 16, CTRL: 17, CALC: 18,
} as const;

/** The MIDI, MCC and NRPN sources' Learn function (Appendix A); the editor's MCON destination uses it too (Decision 12). */
export const MIDI_LEARN_FUNCTION = 48;

/** The label of an empty field (0xFFFF), as the device draws it. */
export const EMPTY_LABEL = '----';
