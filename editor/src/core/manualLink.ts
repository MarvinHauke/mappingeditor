// The link to XOR's manual for a mapping field (plan 0004 Decision 60). The anchors and texts are
// generated from the manual's page by tools/gen-manual-links (npm run gen:manual).

import { MANUAL_BASES, MANUAL_DETAILED, MANUAL_TERMS, MANUAL_TEXTS, MANUAL_URL } from './tables/generated/manualLinks.js';
import { EMPTY_KEY } from './mapLayout.js';
import { describeTriplet, type FieldName, type Side, type Triplet, type Version } from './lookup.js';

// encodeURIComponent leaves '-' as it is, which a text fragment reads as part of its own syntax
const fragment = (text: string) => ':~:text=' + encodeURIComponent(text).replace(/-/g, '%2D');

const bare = (s: string) => s.toLowerCase().replace(/\.$/, '');

/**
 * The manual's short text for a function or extra, for the help line in place of Appendix A's effect
 * text (Decision 61). Null where the manual has no entry or only a long one.
 */
export function manualText(side: Side, field: FieldName, triplet: Triplet, version: Version): string | null {
  const meaning = describeTriplet(side, triplet, version)[field];
  if (field === 'base' || meaning.empty || meaning.reference || !meaning.known) return null;
  const text = MANUAL_TEXTS[side][triplet.base]?.[meaning.label];
  // "Decay · Decay" says nothing twice
  return text && bare(text) !== bare(meaning.longName) ? text : null;
}

/**
 * Where XOR's manual describes a field: its base's part of the page, for a function or extra with
 * the text to find where the manual has one. Null for an empty field, a variable, a row, and an
 * unknown function or extra.
 */
export function manualLink(side: Side, field: FieldName, triplet: Triplet, version: Version): string | null {
  const meaning = describeTriplet(side, triplet, version)[field];
  if (meaning.empty || meaning.reference || triplet.base === EMPTY_KEY) return null;
  // a value kept as read has no description; only an unknown base leads to where the side starts
  if (field !== 'base' && !meaning.known) return null;
  const anchor = MANUAL_BASES[side][triplet.base];
  if (!anchor) return MANUAL_URL + '#' + MANUAL_DETAILED[side];
  const text = field !== 'base' ? MANUAL_TERMS[side][triplet.base]?.[meaning.label] : undefined;
  return MANUAL_URL + '#' + anchor + (text ? fragment(text) : '');
}
