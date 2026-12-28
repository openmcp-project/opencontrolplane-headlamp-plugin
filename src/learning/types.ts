export interface VerificationRule {
  apiVersion: string;
  kind: string;
  name?: string;
  namespace?: string;
  labelSelector?: Record<string, string>;
  conditions?: Array<{ type: string; status: string }>;
  fields?: Array<{ path: string; exists?: boolean; equals?: string }>;
}

export interface TutorialStep {
  id: string;
  title: string;
  content: string; // Markdown instruction — no verification at step level
}

export interface Tutorial {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  order: number;
  dependsOn?: string[]; // tutorial ids that must be completed first
  steps: TutorialStep[];
  verify?: VerificationRule; // single verification for the whole tutorial
}

export interface Category {
  id: string;
  title: string;
  description?: string;
  order: number;
  tutorials: Tutorial[];
}
