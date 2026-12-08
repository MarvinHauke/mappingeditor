// Builds the lookup tables from Appendix A (plan 0002, 0001 Decision 7).
// Run from editor/: npm run gen:tables  (Node 24 runs this TypeScript file directly).
// Reads docs/references/nerdseq_mapping_coding.md (gitignored, never commit),
// tools/gen-tables/corrections.json, sentences.json and scaling.json (the editor's own wording); checks against VALUE_REFERENCE.md §10; writes
// editor/src/core/tables/generated/tables.ts and prints every disagreement.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

type Side = 'source' | 'destination';
interface Ref { kind: 'variable' | 'row'; index: number }
interface Entry { value: number; label: string; longName: string; help?: string; reference?: Ref; editorOnly?: true }
interface RawLine { lo: number; hi: number; tpl: string; text: string; help: string[]; tabs: number; line: number }
interface RawGroup { functions: number[] | 'all'; lines: RawLine[]; notes: string[]; none: boolean }
interface RawBase {
  side: Side; value: number; label: string; token: string;
  functions: RawLine[]; functionNotes: string[]; groups: RawGroup[]; extrasNotes: string[]; noExtras: boolean;
}

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const APPENDIX = join(ROOT, 'docs/references/nerdseq_mapping_coding.md');
const VALUE_REF = join(ROOT, 'docs/references/nerdseq-json-reference-revC/VALUE_REFERENCE.md');
const OUT = join(ROOT, 'editor/src/core/tables/generated/tables.ts');
const corrections = JSON.parse(readFileSync(join(HERE, 'corrections.json'), 'utf8'));
const wording = JSON.parse(readFileSync(join(HERE, 'sentences.json'), 'utf8'));
const scaling: { base: string; fn?: string; x?: string; text: string }[] = JSON.parse(readFileSync(join(HERE, 'scaling.json'), 'utf8')).rules;

const problems: string[] = [];
const key = (side: Side, base: number) => side + ':' + base;

// ---------------------------------------------------------------- 1. read Appendix A

function readAppendix(): RawBase[] {
  const all = readFileSync(APPENDIX, 'utf8').split('\n');
  const start = all.findIndex((l) => l.startsWith('Source definitions per Base type'));
  let end = all.findIndex((l, i) => i > start && l.startsWith('```'));
  if (start < 0 || end < 0) throw new Error('Appendix A: tables not found');
  const bases: RawBase[] = [];
  let side: Side = 'source';
  let base: RawBase | null = null;
  let mode: 'functions' | 'extras' | null = null;
  let last: RawLine | null = null;
  let lastFunction: RawLine | null = null;
  let group: RawGroup | null = null;

  for (let i = start; i < end; i++) {
    const line = all[i];
    const lineNo = i + 1;
    if (line.startsWith('Source definitions')) { side = 'source'; continue; }
    if (line.startsWith('Destination definitions')) { side = 'destination'; continue; }
    const header = /^(\d+) \[([^\]]+)\]<(\w+)>\s*$/.exec(line);
    if (header) {
      base = { side, value: +header[1], label: header[2].trim(), token: header[3], functions: [], functionNotes: [],
        groups: [], extrasNotes: [], noExtras: false };
      bases.push(base); mode = null; last = null; lastFunction = null; group = null;
      continue;
    }
    if (!base) continue;
    if (line.trim() === '') { last = null; continue; }
    const m = /^(\t*)(.*)$/.exec(line)!;
    const tabs = m[1].length;
    const rest = m[2];

    const marker = /<\w+_(FUNCTION|EXTRA)>(.*)$/.exec(rest);
    if (marker) {
      last = null;
      if (marker[1] === 'FUNCTION') { mode = 'functions'; continue; }
      mode = 'extras';
      if (/N\/A/.test(marker[2]) && base.groups.length > 0) continue; // GLOB: "N/A for all other function types"
      const owned = corrections.extrasOwnedByFunctionAbove[key(base.side, base.value)];
      group = { functions: owned && lastFunction ? range(lastFunction.lo, lastFunction.hi) : 'all', lines: [], notes: [], none: false };
      base.groups.push(group);
      continue;
    }

    if (last && (tabs > last.tabs || /^ +\S/.test(rest))) { last.help.push(rest.trim()); continue; }

    const value = /^(\d+)(?:\s*(?:\.\.|-)\s*(\d+))?\s*\[([^\]]*)\](.*)$/.exec(rest);
    if (value && mode) {
      const raw: RawLine = { lo: +value[1], hi: value[2] ? +value[2] : +value[1], tpl: value[3], text: value[4].trim(), help: [], tabs, line: lineNo };
      if (tabs <= 1) { base.functions.push(raw); lastFunction = raw; }
      else {
        if (!group) { group = { functions: 'all', lines: [], notes: [], none: false }; base.groups.push(group); }
        group.lines.push(raw);
      }
      last = raw;
      continue;
    }
    last = null;
    if (/^\[----\]\s*N\/A/.test(rest)) { if (group) group.none = true; else base.noExtras = true; continue; }

    // A heading that starts a per-function extras group
    if (mode === 'extras' && tabs >= 2 && rest.trim().endsWith(':')) {
      const named = corrections.extraGroupHeadings[key(base.side, base.value)]?.[rest.trim()];
      const span = /\(function (\d+)\.\.(\d+)\)/.exec(rest);
      if (named || span) {
        const functions = named ?? range(+span![1], +span![2]);
        if (group && group.lines.length === 0 && group.functions === 'all') base.groups.pop();
        group = { functions, lines: [], notes: [], none: false };
        base.groups.push(group);
        continue;
      }
    }
    // Anything else is a note on the section
    if (mode === 'extras') (group ? group.notes : base.extrasNotes).push(rest.trim());
    else base.functionNotes.push(rest.trim());
  }
  return bases;
}

function range(lo: number, hi: number): number[] {
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
}

// ---------------------------------------------------------------- 2. expand lines into entries

const NOTE_NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];
const LETTERS = 'ABCDEFGHIJKLMNOP';

type Style = { kind: 'dec' | 'hex' | 'letter'; first: number; width: number };

/** "(a-b)" as a number style whose span is \`count\` values, or null. */
function styleOf(a: string, b: string, count: number): Style | null {
  a = a.trim(); b = b.trim().replace(/h$/, '');
  if (/^[A-P]$/.test(a) && /^[A-P]$/.test(b)) {
    const first = LETTERS.indexOf(a);
    return LETTERS.indexOf(b) - first + 1 === count ? { kind: 'letter', first, width: 1 } : null;
  }
  if (/^\d+$/.test(a) && /^\d+$/.test(b) && +b - +a + 1 === count) return { kind: 'dec', first: +a, width: a.length };
  if (/^[0-9A-F]+$/i.test(a) && /^[0-9A-F]+$/i.test(b) && parseInt(b, 16) - parseInt(a, 16) + 1 === count) {
    return { kind: 'hex', first: parseInt(a, 16), width: a.length };
  }
  return null;
}

function show(style: Style, i: number): string {
  const n = style.first + i;
  if (style.kind === 'letter') return LETTERS[n];
  if (style.kind === 'hex') return n.toString(16).toUpperCase().padStart(style.width, '0');
  return String(n).padStart(style.width, '0');
}

/** The cell: prefix, number(s), suffix; a short cell is padded to 4 between prefix and the last number. */
function cell(prefix: string, numbers: string[], suffix: string): string {
  const head = prefix.trimEnd() + numbers.slice(0, -1).join('');
  const tail = numbers[numbers.length - 1] + suffix;
  if (prefix.trim() === '') return (head + tail).trim();
  return head + tail.padStart(Math.max(tail.length, 4 - head.length));
}

/** The text of a range line for one of its values: every "a-b" span in it replaced by that value. */
function nameFor(text: string, count: number, i: number): string {
  let replaced = false;
  const out = text.replace(/\b([0-9A-Fa-f]+h?|[A-P])\s*(?:-|\.\.)\s*([0-9A-Fa-f]+h?|[A-P])\b/g, (whole, a, b) => {
    const style = styleOf(a.replace(/h$/, ''), b, count);
    if (!style) return whole;
    replaced = true;
    return show(style, i);
  });
  return replaced ? out : null as unknown as string;
}

function referenceOf(prefix: string, style: Style, i: number): Ref | undefined {
  if (style.kind === 'letter' && style.first === 0) return { kind: 'variable', index: i };
  if (/^RW/.test(prefix.trim()) && style.first === 0) return { kind: 'row', index: i };
  return undefined;
}

function fixTemplate(tpl: string): string {
  const fix = corrections.templates.find((t: { from: string }) => t.from === tpl.trim());
  return fix ? fix.to : tpl;
}

function helpOf(raw: RawLine): { longName: string; help?: string } {
  let text = raw.text;
  let help: string | undefined;
  const comment = text.indexOf('//');
  if (comment >= 0) { help = text.slice(comment + 2).trim().replace(/\s+/g, ' '); text = text.slice(0, comment).trim(); }
  if (raw.help.length) {
    // A continued line: the whole text is the help, its first sentence the long name
    help = [raw.text.trim(), ...raw.help].join(' ').replace(/\s+/g, ' ');
    text = help.split(/\. |: | \(/)[0].replace(/\.$/, '');
  }
  return help ? { longName: text, help } : { longName: text };
}

function expand(raw: RawLine, base: RawBase): Entry[] {
  const count = raw.hi - raw.lo + 1;
  const { longName, help } = helpOf(raw);
  const withHelp = (e: Entry): Entry => (help ? { ...e, help } : e);
  const tpl = fixTemplate(raw.tpl).trimEnd();

  if (count === 1 && !/\(.*-.*\)/.test(tpl)) return [withHelp({ value: raw.lo, label: tpl.trim(), longName })];

  // MIDI note names: [C-0N]..[B-9N]
  const note = /^C-0([NVA])$/.exec(tpl);
  if (note) {
    const text = longName.replace(/^\.\.\[[^\]]*\]/, '');
    return range(0, count - 1).map((i) => ({
      value: raw.lo + i,
      label: NOTE_NAMES[i % 12] + Math.floor(i / 12) + note[1],
      longName: nameFor(text, count, i) ?? text + ' ' + i,
    }));
  }

  // CV16: EV2A/S/R/O/X, EV3... , LF2T/S/A/X/R, LF3...: the same five as envelope / LFO 1
  const cv16 = /^(EV|LF)(\d)(\/|[A-Z]\/|\.\.\.)/.exec(tpl);
  if (cv16) {
    const firsts = base.functions.filter((f) => f.lo === f.hi && new RegExp('^' + cv16[1] + '1').test(f.tpl));
    if (firsts.length !== 5 || count !== 5) { problems.push('line ' + raw.line + ': CV16 rule found ' + firsts.length + ' entries'); return []; }
    const what = cv16[1] === 'EV' ? 'Envelope' : 'LFO';
    return firsts.map((f, i) => ({
      value: raw.lo + i,
      label: f.tpl.trim().replace(cv16[1] + '1', cv16[1] + cv16[2]),
      longName: f.text.trim().replace(what + ' 1', what + ' ' + cv16[2]),
    }));
  }

  const groups = [...tpl.matchAll(/\(([^()]*?)-([^()]*?)\)/g)];
  if (groups.length === 1) {
    const [g] = groups;
    const style = styleOf(g[1], g[2], count);
    if (!style) { problems.push('line ' + raw.line + ': template [' + raw.tpl + '] does not span ' + count + ' values'); return []; }
    const prefix = tpl.slice(0, g.index);
    const suffix = tpl.slice(g.index! + g[0].length);
    return range(0, count - 1).map((i) => {
      const e: Entry = withHelp({
        value: raw.lo + i,
        label: cell(prefix, [show(style, i)], suffix),
        longName: nameFor(longName, count, i) ?? longName + ' ' + show(style, i),
      });
      const reference = referenceOf(prefix, style, i);
      return reference ? { ...e, reference } : e;
    });
  }
  if (groups.length === 2) {
    const [g1, g2] = groups;
    const inner = /^(\d+)$/.test(g2[2]) ? +g2[2] - +g2[1] + 1 : 0;
    const s1 = styleOf(g1[1], g1[2], count / inner);
    const s2 = styleOf(g2[1], g2[2], inner);
    if (!s1 || !s2) { problems.push('line ' + raw.line + ': template [' + tpl + '] does not span ' + count + ' values'); return []; }
    const prefix = tpl.slice(0, g1.index);
    return range(0, count - 1).map((i) => {
      const a = Math.floor(i / inner), b = i % inner;
      return withHelp({ value: raw.lo + i, label: cell(prefix, [show(s1, a), show(s2, b)], ''),
        longName: longName.replace(/\b1-8\b/, show(s1, a)).replace(/\b1-16\b/, show(s2, b)) });
    });
  }
  problems.push('line ' + raw.line + ': no rule for template [' + raw.tpl + '] (' + count + ' values)');
  return [];
}

// ---------------------------------------------------------------- folds (plan 0004, Decision 56)

/** A range line this long becomes a fold of the field picker. */
const FOLD_MIN = 4;

/** Appendix A's line text, without the label span before it and the remarks after it. */
function foldName(raw: RawLine): string {
  return helpOf(raw).longName.replace(/^\.\.\[[^\]]*\]/, '').split(/\s*\(|\. /)[0].trim();
}

function foldsOf(lines: RawLine[], side: Side, base: number, field: 'function' | 'extra') {
  const fromLines = lines.filter((l) => l.hi - l.lo + 1 >= FOLD_MIN).map((l) => ({ name: foldName(l), first: l.lo, last: l.hi }));
  const added = corrections.folds.filter((f: { side: Side; base: number; field: string }) =>
    f.side === side && f.base === base && f.field === field).map(({ name, first, last }: { name: string; first: number; last: number }) => ({ name, first, last }));
  return [...fromLines, ...added].sort((a, b) => a.first - b.first);
}

function skipFunctions(base: RawBase): Entry[] {
  const conditions = base.functions;
  if (conditions.length !== 6) problems.push(base.side + ' SKIP: expected 6 condition lines, found ' + conditions.length);
  const out: Entry[] = [];
  for (let rows = 1; rows <= 16; rows++) {
    for (const c of conditions) {
      const n = String(rows).padStart(2, '0');
      const op = c.tpl.replace(/^\(01-16\)/, '');
      out.push({ value: (rows - 1) * 6 + c.lo, label: n + op, longName: 'Skip ' + n + ' rows while ' + c.text.trim() });
    }
  }
  return out;
}

const joinNotes = (notes: string[]) => (notes.length ? notes.join(' ').replace(/\s+/g, ' ') : undefined);

function build(raw: RawBase, descriptions: Map<string, string>) {
  const k = key(raw.side, raw.value);
  const label = corrections.baseLabels[k]?.label ?? raw.label;
  const functions = raw.label === 'SKIP' ? skipFunctions(raw) : raw.functions.flatMap((l) => expand(l, raw));
  const omit = corrections.omitExtras.filter((o: { side: Side; base: number }) => o.side === raw.side && o.base === raw.value);
  const omitted = (l: RawLine) => omit.some((o: { from: number; to: number }) => l.lo >= o.from && l.hi <= o.to);
  const listOf = (lines: RawLine[]) => lines.filter((l) => !omitted(l)).flatMap((l) => expand(l, raw));
  const listExtras = (lines: RawLine[]) => {
    const folds = foldsOf(lines.filter((l) => !omitted(l)), raw.side, raw.value, 'extra');
    return { kind: 'list', entries: listOf(lines), ...(folds.length ? { folds } : {}) };
  };

  let extras: unknown;
  const rule = corrections.extrasRules[k];
  if (rule?.kind === 'packed') extras = { kind: 'packed', packing: rule.packing };
  else if (rule?.kind === 'range') {
    const entries = raw.groups.flatMap((g) => g.lines).filter((l) => l.lo === l.hi).flatMap((l) => expand(l, raw));
    extras = { kind: 'range', min: rule.min, max: rule.max, rule: rule.rule, entries };
  } else if (raw.groups.length === 0 || raw.noExtras || raw.groups.every((g) => g.none && g.lines.length === 0)) {
    extras = { kind: 'none' };
  } else if (raw.groups.length === 1 && raw.groups[0].functions === 'all') {
    extras = listExtras(raw.groups[0].lines);
  } else {
    extras = { kind: 'perFunction', groups: raw.groups.filter((g) => g.functions !== 'all').map((g) => {
      const out: Record<string, unknown> = { functions: g.functions };
      const note = joinNotes(g.notes);
      if (note) out.note = note;
      out.extras = g.lines.length ? listExtras(g.lines) : { kind: 'none' };
      return out;
    }) };
    if (raw.groups.some((g) => g.functions === 'all' && g.lines.length)) problems.push(k + ': extras outside any function group');
  }

  for (const add of corrections.additions) {
    if (add.side === raw.side && add.base === raw.value && add.field === 'function') functions.push(add.entry);
  }

  const out: Record<string, unknown> = { value: raw.value, label, longName: descriptions.get(k) ?? '' };
  if (!descriptions.has(k)) problems.push(k + ': no base description in VALUE_REFERENCE');
  const fNote = joinNotes(raw.functionNotes);
  const eNote = joinNotes([...raw.extrasNotes, ...(raw.groups.length === 1 ? raw.groups[0].notes : [])]);
  // SKIP's functions are built from its six conditions, not from range lines
  const fFolds = raw.label === 'SKIP' ? [] : foldsOf(raw.functions, raw.side, raw.value, 'function');
  if (fFolds.length) out.functionFolds = fFolds;
  if (fNote) out.functionsNote = fNote;
  if (eNote) out.extrasNote = eNote;
  out.functions = functions;
  out.extras = extras;
  return out as { value: number; label: string; functions: Entry[]; extras: any };
}

// ---------------------------------------------------------------- 3. VALUE_REFERENCE cross-check

interface VrRow { lo: number; hi: number; first: string; last: string; line: number }
interface VrBase { side: Side; value: number; label: string; description: string; functions: VrRow[]; extras: { spec: string; rows: VrRow[] }[]; none: boolean }

function readValueReference(): VrBase[] {
  const lines = readFileSync(VALUE_REF, 'utf8').split('\n');
  const out: VrBase[] = [];
  let side: Side | null = null;
  let base: VrBase | null = null;
  let target: VrRow[] | null = null;
  lines.forEach((line, i) => {
    if (line.startsWith('### 10.2')) side = 'source';
    else if (line.startsWith('### 10.3')) side = 'destination';
    else if (/^### /.test(line) && !line.startsWith('### 10.')) side = null;
    if (!side) return;
    const h = /^#### base = (\d+): (\S+) - (.*)$/.exec(line);
    if (h) { base = { side, value: +h[1], label: h[2], description: h[3].trim(), functions: [], extras: [], none: false }; out.push(base); target = null; return; }
    if (!base) return;
    if (line.startsWith('Functions:')) { target = base.functions; return; }
    const ex = /^Extras (?:\(all functions\)|for functions? (.*)):$/.exec(line);
    if (ex) { const g = { spec: ex[1] ?? 'all', rows: [] as VrRow[] }; base.extras.push(g); target = g.rows; return; }
    if (line.startsWith('No extra')) { base.none = true; return; }
    const row = /^\| (\d+)(?:-(\d+))? \| (.*?) \| (.*?) \|$/.exec(line);
    if (row && target) {
      const names = row[3].split(' ... ');
      target.push({ lo: +row[1], hi: row[2] ? +row[2] : +row[1], first: names[0], last: names[names.length - 1], line: i + 1 });
    }
  });
  return out;
}

function functionsOfSpec(spec: string): number[] {
  if (spec === 'all') return [];
  return spec.split(/,\s*/).flatMap((p) => { const m = /^(\d+)(?:-(\d+))?$/.exec(p.trim()); return m ? range(+m[1], m[2] ? +m[2] : +m[1]) : []; });
}

function extrasFor(b: { extras: any }, fn: number | null): Entry[] | null {
  const x = b.extras;
  if (x.kind === 'list') return x.entries;
  if (x.kind === 'none') return [];
  if (x.kind === 'perFunction') {
    const g = x.groups.find((g: any) => fn !== null && g.functions.includes(fn));
    return g ? extrasFor(g, null) : [];
  }
  return null; // range / packed: checked by rule, not by list
}

function crossCheck(tables: { value: number; label: string; functions: Entry[]; extras: any }[][], vr: VrBase[]) {
  const known: string[] = [];
  const unknown: string[] = [];
  const isKnown = (side: Side, base: number, field: string, value?: number) =>
    corrections.knownDisagreements.some((d: any) => d.side === side && d.base === base && d.field === field && (d.value === undefined || d.value === value));
  const report = (side: Side, base: number, field: string, msg: string, value?: number) =>
    (isKnown(side, base, field, value) ? known : unknown).push(side + ' ' + base + ' ' + field + ': ' + msg);

  const compareRows = (side: Side, base: number, field: string, ours: Entry[], rows: VrRow[]) => {
    const byValue = new Map(ours.map((e) => [e.value, e]));
    const seen = new Set<number>();
    for (const r of rows) {
      for (let v = r.lo; v <= r.hi; v++) seen.add(v);
      for (const [v, name] of [[r.lo, r.first], [r.hi, r.last]] as [number, string][]) {
        const e = byValue.get(v);
        if (!e) report(side, base, field, v + ' ' + name + ' in VALUE_REFERENCE (line ' + r.line + '), not in Appendix A', v);
        else if (e.label !== name.trim()) report(side, base, field, v + ' Appendix A ' + JSON.stringify(e.label) + ', VALUE_REFERENCE ' + JSON.stringify(name.trim()) + ' (line ' + r.line + ')', v);
      }
    }
    for (const e of ours) if (!seen.has(e.value)) report(side, base, field, e.value + ' ' + e.label + ' in Appendix A, not in VALUE_REFERENCE', e.value);
  };

  for (const v of vr) {
    const ours = tables[v.side === 'source' ? 0 : 1].find((b) => b.value === v.value);
    if (!ours) { unknown.push(v.side + ' base ' + v.value + ' ' + v.label + ': not in Appendix A'); continue; }
    if (ours.label !== v.label) report(v.side, v.value, 'base', 'label Appendix A ' + ours.label + ', VALUE_REFERENCE ' + v.label);
    compareRows(v.side, v.value, 'function', ours.functions, v.functions);
    if (v.none && ours.extras.kind !== 'none') report(v.side, v.value, 'extra', 'VALUE_REFERENCE: no extra; Appendix A: ' + ours.extras.kind);
    for (const g of v.extras) {
      const fns = functionsOfSpec(g.spec);
      const list = extrasFor(ours, fns.length ? fns[0] : null);
      if (list === null) { report(v.side, v.value, 'extra', 'Appendix A ' + ours.extras.kind + ' (' + (ours.extras.packing ?? ours.extras.rule) + '), VALUE_REFERENCE a list of ' + g.rows.length + ' rows'); continue; }
      for (const fn of fns.slice(1)) {
        if (extrasFor(ours, fn) !== list) report(v.side, v.value, 'extra', 'functions ' + g.spec + ' share a list in VALUE_REFERENCE, not in Appendix A');
      }
      compareRows(v.side, v.value, 'extra' + (fns.length ? ' (function ' + g.spec + ')' : ''), list, g.rows);
    }
  }
  for (const side of [0, 1]) for (const b of tables[side]) {
    if (!vr.some((v) => v.side === (side ? 'destination' : 'source') && v.value === b.value)) unknown.push((side ? 'destination' : 'source') + ' base ' + b.value + ': not in VALUE_REFERENCE');
  }
  return { known, unknown };
}

// ---------------------------------------------------------------- 4. write

const raws = readAppendix();
const vr = readValueReference();
const descriptions = new Map(vr.map((v) => [key(v.side, v.value), v.description]));
const sources = raws.filter((b) => b.side === 'source').map((b) => build(b, descriptions));
const destinations = raws.filter((b) => b.side === 'destination').map((b) => build(b, descriptions));
const { known, unknown } = crossCheck([sources, destinations], vr);

// ---- CALC and SKIP: the editor's own long names and sentence patterns (sentences.json)

const skipSentences: string[] = [];
for (const b of [...sources, ...destinations]) {
  if (b.label === 'CALC') {
    if (b.functions.length !== wording.calc.length) problems.push('CALC: ' + b.functions.length + ' functions, ' + wording.calc.length + ' sentences');
    for (const f of b.functions) f.longName = wording.calcLongNames[f.value] ?? f.longName;
  }
  if (b.label === 'SKIP') {
    for (const f of b.functions) {
      const rows = Number(f.label.slice(0, 2));
      skipSentences[f.value] = wording.skip.replace('{N}', rows === 1 ? '1 row' : rows + ' rows').replace('{op}', f.label.slice(2).trim());
    }
  }
}

// ---- destination scaling: a rule that names no value of its base is a typing error
for (const rule of scaling) {
  const b: any = destinations.find((d: any) => d.label === rule.base);
  const lists = !b ? [] : b.extras.kind === 'perFunction' ? b.extras.groups.map((g: any) => g.extras) : [b.extras];
  const fits = (pattern: string | undefined, entries: Entry[]) => !pattern || entries.some((e) => new RegExp(pattern).test(e.label));
  // a range or packed extra has no listed labels to check against
  const xFits = lists.some((l: any) => l.kind === 'range' || (l.kind === 'list' && fits(rule.x, l.entries)));
  if (!b || !fits(rule.fn, b.functions) || (rule.x && !xFits)) problems.push('scaling.json: ' + JSON.stringify(rule) + ' matches nothing');
}

const body = (name: string, bases: unknown[]) =>
  'export const ' + name + ': TableBase[] = [\n' + bases.map((b: any) => {
    const { functions, extras, ...head } = b;
    const list = (entries: Entry[]) => '[\n' + entries.map((e) => '      ' + JSON.stringify(e) + ',').join('\n') + '\n    ]';
    const ext = (x: any, indent: string): string => {
      if (x.kind === 'list') return '{ kind: "list", entries: ' + list(x.entries) + (x.folds ? ', folds: ' + JSON.stringify(x.folds) : '') + ' }';
      if (x.kind === 'range') return '{ kind: "range", min: ' + x.min + ', max: ' + x.max + ', rule: "' + x.rule + '", entries: ' + list(x.entries) + ' }';
      if (x.kind === 'perFunction') return '{ kind: "perFunction", groups: [\n' + x.groups.map((g: any) =>
        indent + '  { functions: ' + JSON.stringify(g.functions) + (g.note ? ', note: ' + JSON.stringify(g.note) : '') + ', extras: ' + ext(g.extras, indent + '  ') + ' },').join('\n') + '\n' + indent + '] }';
      return JSON.stringify(x);
    };
    return '  {\n    ...' + JSON.stringify(head) + ',\n    functions: ' + list(functions) + ',\n    extras: ' + ext(extras, '    ') + ',\n  },';
  }).join('\n') + '\n];\n';

const out = '// generated, do not edit: built by tools/gen-tables (npm run gen:tables) from Appendix A of\n' +
  '// nerdseq_mapping_coding.md (firmware v3.03), tools/gen-tables/corrections.json, sentences.json and scaling.json.\n' +
  '/* eslint-disable */\n' +
  "import type { TableBase } from '../types.js';\n\n" +
  body('SOURCE_BASES', sources) + '\n' + body('DESTINATION_BASES', destinations) +
  "\n// The editor's own sentences (tools/gen-tables/sentences.json), by function value\n" +
  [['CALC_SENTENCES', wording.calc], ['SKIP_SENTENCES', skipSentences]].map(([name, list]) =>
    'export const ' + name + ': string[] = [\n' + (list as string[]).map((s) => '  ' + JSON.stringify(s) + ',').join('\n') + '\n];\n').join('') +
  'export const HALF_SENTENCES: Record<string, string> = {\n' + Object.entries(wording.halves).filter(([k]) => k !== '_about')
    .map(([k, s]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(s) + ',').join('\n') + '\n};\n' +
  'export const PORT_NAMES: string[] = ' + JSON.stringify(wording.ports) + ';\n' +
  "// How a destination scales the row result (tools/gen-tables/scaling.json), first match wins\n" +
  'export const SCALING_RULES: { base: string; fn?: string; x?: string; text: string }[] = [\n' +
  scaling.map((r) => '  ' + JSON.stringify(r) + ',').join('\n') + '\n];\n';
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, out);

const count = (bases: any[]) => bases.map((b) => b.label + ' ' + b.functions.length + 'f/' +
  (b.extras.kind === 'list' ? b.extras.entries.length + 'x' : b.extras.kind === 'perFunction' ? 'per-fn' : b.extras.kind)).join(', ');
console.log('Wrote ' + OUT);
console.log('Sources (' + sources.length + '): ' + count(sources));
console.log('Destinations (' + destinations.length + '): ' + count(destinations));
console.log('\nProblems (' + problems.length + '):' + problems.map((p) => '\n  ' + p).join(''));
const knownByField = new Map<string, string[]>();
for (const k of known) { const f = k.slice(0, k.indexOf(':')); knownByField.set(f, [...(knownByField.get(f) ?? []), k.slice(k.indexOf(':') + 2)]); }
console.log('\nKnown disagreements with VALUE_REFERENCE (' + knownByField.size + ', listed in corrections.json):' +
  [...knownByField].map(([f, lines]) => '\n  ' + f + ': ' + (lines.length === 1 ? lines[0] : lines.length + ' values, e.g. ' + lines[0])).join(''));
console.log('\nOther disagreements with VALUE_REFERENCE (' + unknown.length + '):' + unknown.map((p) => '\n  ' + p).join(''));
if (problems.length) process.exitCode = 1;
