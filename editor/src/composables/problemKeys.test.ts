import { describe, it, expect } from 'vitest';
import { ref } from 'vue';
import { setRowNumberFormat } from '../services/rowWords';
import { useStaticAnalyzer } from './useStaticAnalyzer';

const word = (key: number) => ({ key, keyOrValue: key, abbr: '', description: '' });
const half = (key: number) => ({ type: word(key), function: word(0), extra: word(0) });
// Six rows writing the same destination: row 0's conflict names five others, so its text is shortened ("+n")
const rows = Array.from({ length: 6 }, (_, index) => ({
  index, source: half(1), destination: half(1), channel: 0, minValue: 0, maxValue: 0, offset: 0,
}));

function problemsWith(asHex: boolean) {
  setRowNumberFormat(asHex);
  const { problems, analyzeDocument } = useStaticAnalyzer(ref({ rows }));
  analyzeDocument();
  return problems.value.map((p) => ({ key: p.key, message: p.message }));
}

describe('the key of a problem (seen marks)', () => {
  it('does not change with the Row Index Format', () => {
    const hex = problemsWith(true);
    const dec = problemsWith(false);
    setRowNumberFormat(true);
    expect(hex.length).toBeGreaterThan(0);
    expect(dec.map((p) => p.key)).toEqual(hex.map((p) => p.key));
    expect(dec.map((p) => p.message)).not.toEqual(hex.map((p) => p.message)); // the texts do change
  });
  it('does not hold the shortened "+n" text', () => {
    const list = problemsWith(true);
    const shortened = list.filter((p) => /\+\d/.test(p.message));
    expect(shortened.length).toBeGreaterThan(0);
    for (const p of shortened) expect(p.key).not.toMatch(/\+\d/);
  });
});
