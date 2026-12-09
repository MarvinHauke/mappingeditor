import { beforeEach, describe, expect, it } from 'vitest';
import { resetWarningLog, useWarningLog } from './useWarningLog';

describe('useWarningLog caps', () => {
  beforeEach(() => resetWarningLog());
  it('keeps a notice while debug lines pile up', () => {
    const log = useWarningLog();
    log.addWarning('system', 'import warning');
    for (let i = 0; i < 700; i++) log.addDebug('system', 'line ' + i);
    expect(log.notices.value.map((e) => e.message)).toEqual(['import warning']);
    expect(log.entries.value.filter((e) => e.type === 'debug').length).toBe(500);
  });
  it('keeps the newest 100 notices', () => {
    const log = useWarningLog();
    for (let i = 0; i < 101; i++) log.addWarning('system', 'w' + i);
    expect(log.notices.value.length).toBe(100);
    expect(log.notices.value.some((e) => e.message === 'w0')).toBe(false);
  });
  it('clears the notices and keeps the debug lines', () => {
    const log = useWarningLog();
    log.addError('system', 'x');
    log.addDebug('system', 'd');
    log.clearLog();
    expect(log.notices.value).toEqual([]);
    expect(log.entries.value.length).toBe(1);
  });
});
