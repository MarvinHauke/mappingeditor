import { describe, expect, it } from 'vitest';
import { rightTabs } from './rightTabs';

const both = { variables: true, log: true };

describe('the right column\'s tabs', () => {
  it('show Variables, History and Problems, nothing pinned', () => {
    expect(rightTabs(both, 'variables', null)).toEqual({ shown: ['variables', 'history', 'problems'], pinned: null, main: ['variables', 'history', 'problems'], open: 'variables' });
  });
  it('open the wanted tab', () => {
    expect(rightTabs(both, 'problems', null).open).toBe('problems');
  });
  it('a pinned tab leaves the main part; the main part keeps Variables and the other log tab', () => {
    const tabs = rightTabs(both, 'history', 'history');
    expect(tabs.pinned).toBe('history');
    expect(tabs.main).toEqual(['variables', 'problems']);
    expect(tabs.open).toBe('variables');
  });
  it('without Variables or the log there is nothing to pin', () => {
    expect(rightTabs({ variables: false, log: true }, 'history', 'history')).toMatchObject({ pinned: null, main: ['history', 'problems'], open: 'history' });
    expect(rightTabs({ variables: true, log: false }, 'history', 'problems')).toMatchObject({ pinned: null, main: ['variables'], open: 'variables' });
  });
  it('have no tab when both panels are off', () => {
    expect(rightTabs({ variables: false, log: false }, 'variables', null).open).toBeNull();
  });
});
