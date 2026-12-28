import type { Category, Tutorial } from './types';
import { load as yamlLoad } from 'js-yaml';

// Each category YAML is imported as a raw string via the ?raw Vite suffix,
// then parsed at runtime. This keeps content in plain YAML files and avoids
// any build-time bundler plugins.
function parse(raw: string): Category {
  const cat = yamlLoad(raw) as Category;
  // Normalise: ensure categoryId is set on each tutorial and tutorials are sorted.
  cat.tutorials = (cat.tutorials ?? [])
    .map((t) => ({ ...t, categoryId: cat.id }))
    .sort((a, b) => a.order - b.order);
  return cat;
}

// Add a new category by importing its YAML here and appending to the list.
import crossplaneEssentialsRaw from '../learning-content/categories/crossplane-essentials.yaml?raw';
import gitopsRaw from '../learning-content/categories/gitops.yaml?raw';
import kyvernoRaw from '../learning-content/categories/kyverno.yaml?raw';
import kymaRaw from '../learning-content/categories/kyma.yaml?raw';
import secretsVaultRaw from '../learning-content/categories/secrets-vault.yaml?raw';

export const categories: Category[] = [
  parse(crossplaneEssentialsRaw),
  parse(gitopsRaw),
  parse(kyvernoRaw),
  parse(kymaRaw),
  parse(secretsVaultRaw),
].sort((a, b) => a.order - b.order);

export function getCategory(id: string): Category | undefined {
  return categories.find((c) => c.id === id);
}

export function tutorialsForCategory(id: string): Tutorial[] {
  return getCategory(id)?.tutorials ?? [];
}
