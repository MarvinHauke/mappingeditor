/**
 * The five areas of the editor's screen and what each is for (GLOSSARY: Area), written once (plan 0016
 * Decision 16): the documentation's "The editor at a glance" draws them, the tour of plan 0017 will
 * too. Plain TypeScript with no imports: the documentation reads this file as it is.
 */
export type AreaId = 'header' | 'left' | 'table' | 'right' | 'helpline';

export interface Area {
  id: AreaId;
  title: string;
  /** Two or three sentences in plain text. */
  text: string;
}

/** In the order they are numbered. */
export const AREAS: readonly Area[] = [
  {
    id: 'header',
    title: 'Header',
    text: 'The name and description of your mapping. Slots 1 and 2 each hold a mapping, and the padlock locks the one you are in. Undo, Redo, the File menu and the Settings menu are here too.',
  },
  {
    id: 'left',
    title: 'Left side column',
    text: 'Selection shows the cursor row, or the mark, with its actions. Connections lists the incoming MIDI messages, and Debug what the editor did behind the scenes. The Import panel opens here.',
  },
  {
    id: 'table',
    title: 'Mapping table',
    text: 'The 70 mapping rows as the NerdSEQ draws them, each with a source and a destination. Click a field to change it, or move the cursor there and press Enter.',
  },
  {
    id: 'right',
    title: 'Right side column',
    text: 'Variables shows the values of A to P and which rows read and write them. History lists your changes, and Checks what looks wrong in the mapping.',
  },
  {
    id: 'helpline',
    title: 'Help line',
    text: "Describes what is under the pointer, or else what has the focus. For a mapping field it links to XOR's manual, which F1 opens too. The ? button lists every key.",
  },
];
