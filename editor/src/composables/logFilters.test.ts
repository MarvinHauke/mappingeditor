import { describe, expect, it } from 'vitest';
import { defaultFilters, parseFilters, stringifyFilters } from './logFilters';

describe('the kept Log filters', () => {
  it('start with everything shown', () => {
    expect(parseFilters(null)).toEqual(defaultFilters());
  });
  it('come back as they were stored', () => {
    const filters = { types: ['warning' as const], sources: ['analyzer' as const, 'system' as const], noticed: false, edits: false };
    expect(parseFilters(stringifyFilters(filters))).toEqual(filters);
  });
  it('fall back to the defaults for what is damaged, and drop unknown values', () => {
    expect(parseFilters('{not json')).toEqual(defaultFilters());
    const parsed = parseFilters('{"types":["info","debug","nope"],"sources":"x","noticed":3}');
    expect(parsed.types).toEqual(['info']);
    expect(parsed.sources).toEqual(defaultFilters().sources);
    expect(parsed.noticed).toBe(true);
  });
});
