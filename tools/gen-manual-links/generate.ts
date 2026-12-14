// Builds the links into XOR's manual (plan 0004 Decision 60). Run from editor/: npm run gen:manual,
// by hand when XOR changes the manual; a changed file in git diff is the check.
// Fetches https://xor.eu/manual/, writes editor/src/core/tables/generated/manualLinks.ts and prints
// what moved or went missing. A file path as argument reads a saved copy of the page instead.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SOURCE_BASES, DESTINATION_BASES } from '../../editor/src/core/tables/generated/tables.ts';
import type { TableBase, TableEntry, TableExtras } from '../../editor/src/core/tables/types.ts';

type Side = 'source' | 'destination';
const SIDES: Side[] = ['source', 'destination'];
const URL_BASE = 'https://xor.eu/manual/';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../editor/src/core/tables/generated/manualLinks.ts');
const DETAILED = { source: 'mapping-mapping-sources-detailed', destination: 'mapping-mapping-destinations-detailed' };
const TABLES: Record<Side, TableBase[]> = { source: SOURCE_BASES, destination: DESTINATION_BASES };
/** Marks an entry's start while the page is turned into text; the page has no such character. */
const MARK = '\x01';

async function page(): Promise<string> {
  if (process.argv[2]) return readFileSync(process.argv[2], 'utf8');
  const res = await fetch(URL_BASE);
  if (!res.ok) throw new Error(URL_BASE + ' answered ' + res.status);
  return res.text();
}

// ---------------------------------------------------------------- the page as a browser searches it

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rarr: '→', larr: '←', ndash: '–', mdash: '—',
  hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', times: '×',
};
const decode = (s: string) => s.replace(/&(#x[0-9a-fA-F]+|#\d+|\w+);/g, (all, e: string) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : NAMED[e] ?? all);

/** Visible text: a line per block element, entities decoded, whitespace collapsed. */
function textOf(html: string): string {
  const stripped = html
    .replace(/<head\b[\s\S]*?<\/head>|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '')
    .replace(/\s+/g, ' ')
    .replace(/<\/?(p|div|h\d|li|ul|ol|dl|dt|dd|tr|td|th|table|section|header|footer|main|aside|nav|figure|figcaption|summary|details|pre|blockquote|br)\b[^>]*>/g, '\n')
    .replace(/<[^>]+>/g, '');
  return decode(stripped).replace(/[^\S\n]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n');
}

const WORD = /[\p{L}\p{N}]/u;
/** Where a text fragment lands: the first match on whole words. Both texts in lower case. */
function firstMatch(haystack: string, needle: string, from = 0): number {
  const inWord = (i: number) => WORD.test(haystack.charAt(i));
  for (let at = haystack.indexOf(needle, from); at >= 0; at = haystack.indexOf(needle, at + 1)) {
    const end = at + needle.length;
    if (at > 0 && inWord(at - 1) && inWord(at)) continue;
    if (inWord(end - 1) && inWord(end)) continue;
    return at;
  }
  return -1;
}

// ---------------------------------------------------------------- blocks and their entries

interface Block { side: Side; label: string; anchor: string; entries: Map<string, number> }

/** The longest manual text the help line shows (plan 0004 Decision 61). */
const SHOWN = 80;

/**
 * What the help line shows of an entry: all of it, else its first sentence, else nothing. A cut
 * entry never takes the place of an effect text of Appendix A, which says more.
 */
function shown(entry: string, hasEffect: boolean): string {
  if (entry.length <= SHOWN) return entry;
  if (hasEffect) return '';
  const sentence = entry.match(/^.*?(?<!\b(?:e\.g|i\.e|vs))[.!?](?=\s+[\p{Lu}\p{N}(])/u)?.[0] ?? '';
  return sentence.length <= SHOWN ? sentence : '';
}

function blocksOf(html: string): { blocks: Block[]; phraseFor: (label: string, entry: number) => string | null; textFor: (entry: number) => string } {
  const destinations = html.indexOf('id="' + DETAILED.destination + '"');
  if (html.indexOf('id="' + DETAILED.source + '"') < 0 || destinations < 0) throw new Error('the two "detailed" headings were not found');
  const heads = [...html.matchAll(/<p class="sub maphead" id="(mapping-blk-\d+)"><span class="mapcode">([^<]*)<\/span>/g)];
  const starts: number[] = []; // where each entry starts in the html, in page order
  const blocks = heads.map((head, i): Block => {
    const rest = html.slice(head.index, heads[i + 1]?.index);
    const end = rest.search(/<\/section>|<h3\b/);
    const entries = new Map<string, number>();
    for (const m of (end < 0 ? rest : rest.slice(0, end)).matchAll(/<p class="entry"><b class="term">([\s\S]*?)<\/b>/g)) {
      const at = head.index! + m.index!;
      const label = decode(m[1].replace(/<[^>]+>/g, '')).trim();
      if (!entries.has(label)) entries.set(label, starts.push(at) - 1);
    }
    return { side: head.index! > destinations ? 'destination' : 'source', label: decode(head[2]).trim(), anchor: head[1], entries };
  });

  // mark each entry, take the text once, then note where the marks ended up
  let marked = '', from = 0;
  for (const at of starts) { marked += html.slice(from, at) + MARK; from = at; }
  const position: number[] = [];
  const parts = textOf(marked + html.slice(from)).split(MARK);
  const text = parts.reduce((all, part) => { position.push(all.length); return all + part; });
  const lower = text.toLowerCase();

  /** The label and as few words of its entry as make a browser find this entry and no other; null when none do. */
  function phraseFor(label: string, entry: number): string | null {
    const at = text.indexOf(label, position[entry]);
    const words = text.slice(at, text.indexOf('\n', at)).trimEnd().split(' ');
    for (let n = label.split(' ').length + 2; n <= words.length; n++) { // label, the arrow, one word
      const phrase = words.slice(0, n).join(' ');
      const needle = phrase.toLowerCase();
      if (firstMatch(lower, needle) === at && firstMatch(lower, needle, at + 1) < 0) return phrase;
    }
    return null;
  }
  /** What an entry says after its arrow, on one line. */
  function textFor(entry: number): string {
    const body = html.slice(starts[entry], html.indexOf('</p>', starts[entry]));
    const arrow = body.match(/<span class="arr">[\s\S]*?<\/span>/);
    if (!arrow) return '';
    return textOf(body.slice(arrow.index! + arrow[0].length)).replace(/\s+/g, ' ').trim();
  }
  return { blocks, phraseFor, textFor };
}

// ---------------------------------------------------------------- our tables against the page

/** Entries whose manual text is not shown, as "BASE LABEL"; the link stays. */
const NO_TEXT = new Set([
  'CALC EVRY', // "a pulse every x milliseconds" contradicts Appendix A ("1 on one execution out of every B")
  'CTRL XLOD', // "Same as XXMP." says nothing on its own, and XLOD runs on project load
  'CTRL XSHT', // "Another variation of XXMP."
  'GLOB SQRW', // whole but short: Appendix A says more (the ramp, TICK for exact row counts)
  'GLOB TICK', // the same: the range of the ticks and the MOD recipe
]);
/** A text that starts mid-sentence, or sends the reader somewhere the help line can't show. */
const UNUSABLE = /^\p{Ll}|see below/u;

/** The manual names the operands Y and Z; the editor and Appendix A say A and B. */
const operands = (text: string) => text
  .replace(/\bOperand Y and Z\b/g, 'operand A and B')
  .replace(/\bOperand Y\b/g, 'operand A')
  .replace(/\bOperand Z\b/g, 'operand B');

/**
 * Every function and listed extra label of a base. A label with two long names means two things
 * there: the manual's one entry for it would be wrong for one of them (plan 0004 Decision 61).
 */
function labelsOf(base: TableBase): { functions: string[]; all: string[]; twice: Set<string>; effects: Set<string> } {
  const extras = (x: TableExtras): TableEntry[] =>
    x.kind === 'perFunction' ? x.groups.flatMap((g) => extras(g.extras)) : 'entries' in x ? x.entries : [];
  const names = new Map<string, Set<string>>();
  const effects = new Set<string>(); // labels Appendix A has an effect text for, beyond the long name
  for (const e of [...base.functions, ...extras(base.extras)]) {
    if (e.help && e.help !== e.longName) effects.add(e.label);
    names.set(e.label, (names.get(e.label) ?? new Set()).add(e.longName.toLowerCase()));
  }
  const twice = new Set([...names].filter(([, long]) => long.size > 1).map(([label]) => label));
  return { functions: base.functions.map((f) => f.label), all: [...names.keys()], twice, effects };
}

const { blocks, phraseFor, textFor } = blocksOf(await page());
const bases: Record<Side, Record<number, string>> = { source: {}, destination: {} };
const terms: Record<Side, Record<number, Record<string, string>>> = { source: {}, destination: {} };
const texts: Record<Side, Record<number, Record<string, string>>> = { source: {}, destination: {} };
let texted = 0;
const used = new Set<Block>();
let pairs = 0, linked = 0, functionPairs = 0, functionLinks = 0;

for (const side of SIDES) {
  for (const base of TABLES[side]) {
    const block = blocks.find((b) => b.side === side && b.label === base.label);
    if (!block) { console.log('no block for base: ' + side + ' ' + base.label); continue; }
    used.add(block);
    bases[side][base.value] = block.anchor;
    // the destination CALC block names no functions of its own: it refers to the source one
    const named = block.entries.size ? block : blocks.find((b) => b.side === 'source' && b.label === base.label) ?? block;
    const { functions, all, twice, effects } = labelsOf(base);
    const found: Record<string, string> = {};
    const said: Record<string, string> = {};
    for (const label of all) {
      const entry = named.entries.get(label);
      if (entry !== undefined && twice.has(label)) { console.log('two meanings: ' + side + ' ' + base.label + ' ' + label); continue; }
      const phrase = entry === undefined ? null : phraseFor(label, entry);
      if (entry !== undefined && !phrase) console.log('not unique: ' + side + ' ' + base.label + ' ' + label);
      if (!phrase) continue;
      found[label] = phrase;
      const text = NO_TEXT.has(base.label + ' ' + label) ? '' : operands(shown(textFor(entry!), effects.has(label)));
      if (text && !UNUSABLE.test(text)) said[label] = text;
    }
    if (Object.keys(said).length) texts[side][base.value] = said;
    texted += Object.keys(said).length;
    if (Object.keys(found).length) terms[side][base.value] = found;
    pairs += all.length;
    linked += Object.keys(found).length;
    functionPairs += functions.length;
    functionLinks += functions.filter((f) => found[f]).length;
  }
}
for (const b of blocks) if (!used.has(b)) console.log('no base for block: ' + b.side + ' ' + b.label + ' #' + b.anchor);

if (existsSync(OUT)) {
  const before: Record<Side, Record<number, string>> = (await import(pathToFileURL(OUT).href)).MANUAL_BASES;
  for (const side of SIDES) {
    for (const base of TABLES[side]) {
      const was = before[side][base.value], now = bases[side][base.value];
      if (was !== now) console.log('anchor changed: ' + side + ' ' + base.label + ' ' + was + ' -> ' + now);
    }
  }
}

const json = (v: unknown) => JSON.stringify(v, null, 2);
writeFileSync(OUT, `// generated, do not edit: built by tools/gen-manual-links (npm run gen:manual) from ${URL_BASE}
/* eslint-disable */
type BySide<T> = Record<'source' | 'destination', T>;

export const MANUAL_URL = ${json(URL_BASE)};
/** Where a side's list starts, for a base the manual has no block for. */
export const MANUAL_DETAILED: BySide<string> = ${json(DETAILED)};
/** Base value → the anchor of its block. */
export const MANUAL_BASES: BySide<Record<number, string>> = ${json(bases)};
/** Base value → function or extra label → the text of its entry to find on the page. */
export const MANUAL_TERMS: BySide<Record<number, Record<string, string>>> = ${json(terms)};
/** Base value → function or extra label → what the help line shows of its entry (at most ${SHOWN} characters). */
export const MANUAL_TEXTS: BySide<Record<number, Record<string, string>>> = ${json(texts)};
`);
console.log('linked ' + linked + ' of ' + pairs + ' function and extra labels (functions: ' + functionLinks + ' of ' + functionPairs + '), ' + texted + ' with a text');
