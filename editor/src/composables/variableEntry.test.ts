import { describe, expect, it } from 'vitest';
import { MappingDocument, readMap, writeMap } from '@/core';
import { SetVariableValueCommand } from '../commands';
import { isOutOfRange, readVariableTyped, stepVariable, variableBoxHelp } from './variableEntry';

describe('readVariableTyped', () => {
  it('takes decimal 0–4095 and shows the hex ghost above 9', () => {
    expect(readVariableTyped('0')).toEqual({ value: 0, ghost: '0' });
    expect(readVariableTyped(' 64 ')).toEqual({ value: 64, ghost: '64 → hex 040' });
    expect(readVariableTyped('4095')).toEqual({ value: 4095, ghost: '4095 → hex FFF' });
  });
  it('says nothing for an empty box', () => {
    expect(readVariableTyped('  ')).toEqual({ ghost: '' });
  });
  it('refuses above 4095, non-numbers and negatives, naming the range', () => {
    expect(readVariableTyped('4096').error).toBe('4096 is above 4095: a variable takes 0–4095');
    for (const bad of ['12x', '-1', '1.5', '0x40', 'abc']) expect(readVariableTyped(bad).error).toContain('0–4095');
    expect(readVariableTyped('4096').value).toBeUndefined();
  });
});

describe('stepVariable', () => {
  it('steps by 1 or by 16 with Shift, held in range', () => {
    expect(stepVariable(10, 1, false)).toBe(11);
    expect(stepVariable(10, -1, true)).toBe(0);
    expect(stepVariable(4090, 1, true)).toBe(4095);
    expect(stepVariable(0, -1, false)).toBe(0);
  });
  it('starts an unknown value from the top', () => {
    expect(stepVariable(5000, -1, false)).toBe(4094);
    expect(stepVariable(5000, 1, false)).toBe(4095);
  });
});

describe('the box texts', () => {
  it('flags a value from a file above 4095', () => {
    expect(isOutOfRange(4095)).toBe(false);
    expect(isOutOfRange(4096)).toBe(true);
  });
  it('help names the range, the ghost or the refusal', () => {
    expect(variableBoxHelp(readVariableTyped('64'))).toContain('0–4095 · the value is 64 → hex 040');
    expect(variableBoxHelp(readVariableTyped('9999'))).toBe('9999 is above 4095: a variable takes 0–4095');
  });
});

describe('a start value through the command', () => {
  it('is written in the .MAP, undone and redone as one step', () => {
    const doc = new MappingDocument();
    const cmd = new SetVariableValueCommand(2, 1234, doc);
    cmd.execute();
    expect(readMap(writeMap(doc)).document.variables[2].value).toBe(1234);
    cmd.undo();
    expect(readMap(writeMap(doc)).document.variables[2].value).toBe(0);
    cmd.execute();
    expect(doc.variables[2].value).toBe(1234);
  });
  it('keeps a value above 4095 as read until another is typed', () => {
    const bytes = writeMap(new MappingDocument());
    bytes[1470 + 2 * 2] = 0x88; bytes[1470 + 2 * 2 + 1] = 0x13; // 5000, little endian
    const doc = readMap(bytes).document;
    expect(doc.variables[2].value).toBe(5000);
    expect(writeMap(doc)[1470 + 4]).toBe(0x88);
    const cmd = new SetVariableValueCommand(2, 7, doc);
    cmd.execute();
    cmd.undo();
    expect(doc.variables[2].value).toBe(5000);
  });
});
