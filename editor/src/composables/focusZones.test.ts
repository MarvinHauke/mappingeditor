import { describe, expect, it } from 'vitest';
import { groupOfCol, moveGroup, neighbourArea, newGroupMemory, rememberGroup } from './focusZones';

describe('table groups', () => {
  it('Tab goes number → source → destination and stops there', () => {
    const memory = newGroupMemory();
    expect(moveGroup({ row: 3, col: 0 }, 1, memory)).toEqual({ row: 3, col: 1 });
    expect(moveGroup({ row: 3, col: 2 }, 1, memory)).toEqual({ row: 3, col: 4 });
    expect(moveGroup({ row: 3, col: 6 }, 1, memory)).toBeNull();
  });
  it('Shift+Tab goes back and stops at the row number', () => {
    const memory = newGroupMemory();
    expect(moveGroup({ row: 3, col: 5 }, -1, memory)).toEqual({ row: 3, col: 1 });
    expect(moveGroup({ row: 3, col: 1 }, -1, memory)).toEqual({ row: 3, col: 0 });
    expect(moveGroup({ row: 3, col: 0 }, -1, memory)).toBeNull();
  });
  it('a half returns to the field it was left on', () => {
    const memory = newGroupMemory();
    rememberGroup(memory, { row: 0, col: 3 });
    rememberGroup(memory, { row: 0, col: 6 });
    rememberGroup(memory, { row: 0, col: 0 });
    expect(moveGroup({ row: 9, col: 0 }, 1, memory)).toEqual({ row: 9, col: 3 });
    expect(moveGroup({ row: 9, col: 3 }, 1, memory)).toEqual({ row: 9, col: 6 });
  });
  it('names the group of a column', () => {
    expect([0, 1, 3, 4, 6].map(groupOfCol)).toEqual(['number', 'source', 'source', 'destination', 'destination']);
  });
});

describe('areas', () => {
  it('step to the neighbour that is there, without wrapping', () => {
    expect(neighbourArea(['left', 'table', 'right'], 'table', -1)).toBe('left');
    expect(neighbourArea(['left', 'table', 'right'], 'table', 1)).toBe('right');
    expect(neighbourArea(['left', 'table', 'right'], 'right', 1)).toBeNull();
    expect(neighbourArea(['left', 'table', 'right'], 'left', -1)).toBeNull();
  });
  it('skip an area that is not on screen', () => {
    expect(neighbourArea(['table', 'right'], 'table', -1)).toBeNull();
    expect(neighbourArea(['left', 'table'], 'left', 1)).toBe('table');
  });
});
