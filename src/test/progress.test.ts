import { describe, it, expect, beforeEach } from 'vitest';
import { loadSteps, saveStep, loadCompleted, saveCompleted } from '../learning/progress';

beforeEach(() => localStorage.clear());

describe('current-step persistence', () => {
  it('returns an empty map when nothing is stored', () => {
    expect(loadSteps()).toEqual({});
  });

  it('round-trips a saved step index per tutorial', () => {
    saveStep('install-btp-provider', 2);
    saveStep('create-subaccount', 1);
    expect(loadSteps()).toEqual({ 'install-btp-provider': 2, 'create-subaccount': 1 });
  });

  it('overwrites the index for the same tutorial', () => {
    saveStep('install-btp-provider', 2);
    saveStep('install-btp-provider', 0);
    expect(loadSteps()['install-btp-provider']).toBe(0);
  });

  it('keeps step progress separate from completed set', () => {
    saveStep('t1', 3);
    saveCompleted(new Set(['t1']));
    expect(loadSteps()).toEqual({ t1: 3 });
    expect(loadCompleted().has('t1')).toBe(true);
  });
});
