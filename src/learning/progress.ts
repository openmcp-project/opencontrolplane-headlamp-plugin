// Persist completed-tutorial progress in localStorage, keyed per cluster so
// different clusters keep independent progress. Cluster id is read from the
// path on web (/c/<cluster>/...) or the hash on desktop (file://...#/c/<cluster>/).

function currentCluster(): string {
  try {
    const hashRouting =
      window.location.protocol === 'file:' || window.location.hash.startsWith('#/');
    const routePath = hashRouting
      ? window.location.hash.replace(/^#/, '')
      : window.location.pathname;
    const match = routePath.match(/^\/c\/([^/]+)/);
    return match ? match[1] : 'default';
  } catch {
    return 'default';
  }
}

function storageKey(): string {
  return `ocp-learning-progress_${currentCluster()}`;
}

function stepKey(): string {
  return `ocp-learning-step_${currentCluster()}`;
}

export function loadCompleted(): Set<string> {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return new Set();
    const ids: string[] = JSON.parse(raw);
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

export function saveCompleted(completed: Set<string>): void {
  try {
    localStorage.setItem(storageKey(), JSON.stringify([...completed]));
  } catch {
    // ignore storage failures (private mode, quota, etc.)
  }
}

// Per-tutorial "current step" index, so leaving and returning resumes where you
// left off. Stored per cluster, keyed by tutorial id.
export function loadSteps(): Record<string, number> {
  try {
    const raw = localStorage.getItem(stepKey());
    if (!raw) return {};
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' ? (obj as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveStep(tutorialId: string, index: number): void {
  try {
    const steps = loadSteps();
    steps[tutorialId] = index;
    localStorage.setItem(stepKey(), JSON.stringify(steps));
  } catch {
    // ignore storage failures (private mode, quota, etc.)
  }
}
