import { describe, expect, it } from 'vitest';
import { nearestItem, groupOfCol, moveGroup, neighbourArea, newGroupMemory, rememberGroup } from './focusZones';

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

describe('items in a side column', () => {
  // a line of three buttons, a line of two under them, and a single one below
  const box = (left: number, top: number): { left: number; top: number; right: number; bottom: number } => ({ left, top, right: left + 40, bottom: top + 20 });
  const boxes = [box(0, 0), box(50, 0), box(100, 0), box(0, 30), box(50, 30), box(0, 60)];
  it('left and right stay on the line and stop at its ends', () => {
    expect(nearestItem(boxes, 0, 'right')).toBe(1);
    expect(nearestItem(boxes, 2, 'left')).toBe(1);
    expect(nearestItem(boxes, 2, 'right')).toBeNull();
    expect(nearestItem(boxes, 3, 'left')).toBeNull();
  });
  it('up and down go to the nearest line, the one most across', () => {
    expect(nearestItem(boxes, 0, 'down')).toBe(3);
    expect(nearestItem(boxes, 1, 'down')).toBe(4);
    expect(nearestItem(boxes, 2, 'down')).toBe(4);
    expect(nearestItem(boxes, 5, 'up')).toBe(3);
    expect(nearestItem(boxes, 0, 'up')).toBeNull();
    expect(nearestItem(boxes, 5, 'down')).toBeNull();
  });
});
