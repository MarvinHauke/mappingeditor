import { describe, it, expect } from 'vitest';
import { leftTabs } from './leftTabs';

const both = { selection: true, connections: true };

describe('the left column\'s tabs', () => {
  it('draw the wanted one', () => {
    expect(leftTabs(both, 'connections', null)).toEqual({ shown: ['selection', 'connections'], pinned: null, open: 'connections' });
  });
  it('draw the other one below a pinned one', () => {
    expect(leftTabs(both, 'selection', 'selection')).toMatchObject({ pinned: 'selection', open: 'connections' });
    expect(leftTabs(both, 'connections', 'connections')).toMatchObject({ pinned: 'connections', open: 'selection' });
  });
  it('leave out a panel that is switched off, and the pin with it', () => {
    expect(leftTabs({ selection: false, connections: true }, 'selection', 'selection'))
      .toEqual({ shown: ['connections'], pinned: null, open: 'connections' });
    expect(leftTabs({ selection: false, connections: false }, 'selection', null)).toEqual({ shown: [], pinned: null, open: null });
  });
});
