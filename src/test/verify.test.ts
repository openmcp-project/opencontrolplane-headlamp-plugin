import { describe, it, expect, vi, beforeEach } from 'vitest';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@kinvolk/headlamp-plugin/lib', () => ({
  K8s: { ApiProxy: { request } },
}));

import { runVerification } from '../learning/verify';
import type { VerificationRule } from '../learning/types';

const rule: VerificationRule = {
  apiVersion: 'pkg.crossplane.io/v1',
  kind: 'Provider',
  name: 'provider-btp',
  conditions: [{ type: 'Healthy', status: 'True' }],
};

function httpError(status: number): Error {
  const e = new Error(`status ${status}`) as Error & { status: number };
  e.status = status;
  return e;
}

beforeEach(() => request.mockReset());

describe('runVerification error mapping', () => {
  it('passes when the resource meets its conditions', async () => {
    request.mockResolvedValueOnce({
      status: { conditions: [{ type: 'Healthy', status: 'True' }] },
    });
    expect(await runVerification(rule)).toEqual({ status: 'pass' });
  });

  it('maps 404 to a non-alarming "not created yet" fail', async () => {
    request.mockRejectedValueOnce(httpError(404));
    const res = await runVerification(rule);
    expect(res.status).toBe('fail');
    expect(res.status === 'fail' && res.reason).toMatch(/not created yet/i);
  });

  it('maps 403 to a permission error (not a fail)', async () => {
    request.mockRejectedValueOnce(httpError(403));
    const res = await runVerification(rule);
    expect(res.status).toBe('error');
    expect(res.status === 'error' && res.reason).toMatch(/permission denied/i);
  });

  it('maps 401 to a permission error', async () => {
    request.mockRejectedValueOnce(httpError(401));
    expect((await runVerification(rule)).status).toBe('error');
  });

  it('maps a network/other status to a retryable cluster error', async () => {
    request.mockRejectedValueOnce(httpError(502));
    const res = await runVerification(rule);
    expect(res.status).toBe('error');
    expect(res.status === 'error' && res.reason).toMatch(/couldn't reach the cluster/i);
  });

  it('fails (not errors) when the resource exists but conditions are unmet', async () => {
    request.mockResolvedValueOnce({
      status: { conditions: [{ type: 'Healthy', status: 'False' }] },
    });
    const res = await runVerification(rule);
    expect(res.status).toBe('fail');
    expect(res.status === 'fail' && res.reason).toMatch(/meets conditions/i);
  });
});
