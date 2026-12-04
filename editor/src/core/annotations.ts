/**
 * What the editor keeps about a mapping that the NerdSEQ does not (GLOSSARY "Annotations"):
 * row comments, row colours and the global comment. Saved in the editor's JSON, never in a .MAP
 * file (plan 0001, Decision 6). Rows are numbered 0-69.
 */
export interface Annotations {
  rowComments: Record<number, string>;
  rowColors: Record<number, string>;
  globalComment: string;
}
