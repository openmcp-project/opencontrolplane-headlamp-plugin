import type { VerificationRule } from './types';
import { getApiProxy } from '../api';

export type VerificationResult =
  | { status: 'pass' }
  | { status: 'fail'; reason: string }
  | { status: 'error'; reason: string };

function resolvePath(obj: unknown, path: string): unknown {
  // path like ".spec.region" or ".status.conditions[0].status"
  const parts = path.replace(/^\./, '').split(/\.|\[(\d+)\]/).filter(Boolean);
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function buildApiPath(rule: VerificationRule): string {
  const { apiVersion, kind, name, namespace } = rule;
  const [group, version] = apiVersion.includes('/')
    ? apiVersion.split('/')
    : ['', apiVersion];

  const kindPlural = kind.toLowerCase() + 's';
  const base = group ? `/apis/${group}/${version}` : `/api/${version}`;
  const nsPart = namespace ? `/namespaces/${namespace}` : '';
  let path = name
    ? `${base}${nsPart}/${kindPlural}/${name}`
    : `${base}${nsPart}/${kindPlural}`;

  // Label selector only applies to list requests (no name).
  if (!name && rule.labelSelector && Object.keys(rule.labelSelector).length) {
    const sel = Object.entries(rule.labelSelector)
      .map(([k, v]) => `${k}=${v}`)
      .join(',');
    path += `?labelSelector=${encodeURIComponent(sel)}`;
  }
  return path;
}

// Check a single resource object against the rule's conditions and fields.
function matchesResource(resource: any, rule: VerificationRule): boolean {
  if (rule.conditions?.length) {
    const conditions: unknown[] = resource?.status?.conditions ?? [];
    const allMet = rule.conditions.every((expected) =>
      conditions.some((c: any) => c.type === expected.type && c.status === expected.status),
    );
    if (!allMet) return false;
  }

  if (rule.fields?.length) {
    for (const field of rule.fields) {
      const value = resolvePath(resource, field.path);
      if (field.exists !== undefined) {
        const present = value !== undefined && value !== null;
        if (field.exists && !present) return false;
        if (!field.exists && present) return false;
      }
      if (field.equals !== undefined && String(value) !== String(field.equals)) {
        return false;
      }
    }
  }

  return true;
}

export async function runVerification(rule: VerificationRule): Promise<VerificationResult> {
  const proxy = getApiProxy();
  const path = buildApiPath(rule);

  let response: any;
  try {
    response = await proxy.request(path, { isJSON: true });
  } catch (e: any) {
    // ApiProxy throws a plain Error with a numeric `.status` (404/403/401/502/408…).
    const status = typeof e?.status === 'number' ? e.status : undefined;
    if (status === 404) {
      // Expected before the user creates the resource — keep it a non-alarming "fail".
      return { status: 'fail', reason: `${rule.kind} "${rule.name ?? '*'}" not created yet.` };
    }
    if (status === 401 || status === 403) {
      return {
        status: 'error',
        reason: `Permission denied — your kubeconfig may lack access to ${rule.kind}.`,
      };
    }
    return {
      status: 'error',
      reason: `Couldn't reach the cluster${status ? ` (status ${status})` : ''}. Try again.`,
    };
  }

  if (!response) {
    return { status: 'fail', reason: `${rule.kind} "${rule.name ?? '*'}" not created yet.` };
  }

  // Named request returns a single object; unnamed returns a List with items[].
  const isList = Array.isArray(response.items);
  const candidates: any[] = isList ? response.items : [response];

  if (!candidates.length) {
    return { status: 'fail', reason: `No ${rule.kind} resources found` };
  }

  const matched = candidates.some((r) => matchesResource(r, rule));
  if (!matched) {
    if (rule.conditions?.length) {
      const expected = rule.conditions.map((c) => `${c.type}=${c.status}`).join(', ');
      return { status: 'fail', reason: `No ${rule.kind} meets conditions: ${expected}` };
    }
    return { status: 'fail', reason: `No ${rule.kind} matches the required fields` };
  }

  return { status: 'pass' };
}
