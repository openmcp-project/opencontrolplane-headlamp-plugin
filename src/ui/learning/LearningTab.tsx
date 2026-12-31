import React, { useState, useCallback } from 'react';
import { Icon } from '@iconify/react';
import checkIcon from '@iconify/icons-mdi/check';
import lockIcon from '@iconify/icons-mdi/lock';
import cloudOutline from '@iconify/icons-mdi/cloud-outline';
import sourceBranch from '@iconify/icons-mdi/source-branch';
import shieldCheckOutline from '@iconify/icons-mdi/shield-check-outline';
import schoolOutline from '@iconify/icons-mdi/school-outline';
import bookOpenVariant from '@iconify/icons-mdi/book-open-variant';
import packageVariant from '@iconify/icons-mdi/package-variant-closed';
import kubernetesIcon from '@iconify/icons-mdi/kubernetes';
import keyChainVariant from '@iconify/icons-mdi/key-chain-variant';
import type { Category, Tutorial } from '../../learning/types';
import { categories } from '../../learning';
import { loadCompleted, saveCompleted } from '../../learning/progress';
import { useHorizonTokens } from '../../theme';
import type { HorizonTokens } from '../../theme/horizon';
import { TutorialStepper } from './TutorialStepper';
import { NavButton } from './NavButton';
import { Breadcrumbs } from './Breadcrumbs';

// Per-category icon; falls back to a generic book for unknown categories.
const CATEGORY_ICONS: Record<string, object> = {
  'crossplane-essentials': cloudOutline,
  gitops: sourceBranch,
  kyverno: shieldCheckOutline,
  'btp-services': packageVariant,
  kyma: kubernetesIcon,
  'secrets-vault': keyChainVariant,
};
const categoryIcon = (id: string) => CATEGORY_ICONS[id] ?? bookOpenVariant;


type View =
  | { level: 'categories' }
  | { level: 'tutorials'; category: Category }
  | { level: 'tutorial'; category: Category; tutorial: Tutorial };

export function LearningTab() {
  const t = useHorizonTokens();
  const [view, setView] = useState<View>({ level: 'categories' });
  const [completed, setCompleted] = useState<Set<string>>(() => loadCompleted());

  const markComplete = useCallback((tutorialId: string) => {
    setCompleted((prev) => {
      const next = new Set(prev);
      next.add(tutorialId);
      saveCompleted(next);
      return next;
    });
  }, []);

  const isUnlocked = useCallback(
    (tut: Tutorial) => (tut.dependsOn ?? []).every((dep) => completed.has(dep)),
    [completed],
  );

  // ── Level 3: a single tutorial (stepper) ──
  if (view.level === 'tutorial') {
    return (
      <TutorialStepper
        tutorial={view.tutorial}
        categoryTitle={view.category.title}
        onToCategories={() => setView({ level: 'categories' })}
        onBack={() => setView({ level: 'tutorials', category: view.category })}
        onComplete={() => markComplete(view.tutorial.id)}
      />
    );
  }

  // ── Level 2: tutorials within a category ──
  if (view.level === 'tutorials') {
    const { category } = view;
    return (
      <div>
        <Breadcrumbs
          segments={[
            { label: 'Learning', onClick: () => setView({ level: 'categories' }) },
            { label: category.title },
          ]}
        />
        <h2 style={headerTitleStyle(t)}>{category.title}</h2>
        {category.description && <p style={headerDescStyle(t)}>{category.description}</p>}

        <div style={gridStyle}>
          {category.tutorials.map((tut) => {
            const done = completed.has(tut.id);
            const unlocked = isUnlocked(tut);
            return (
              <button
                key={tut.id}
                type="button"
                style={cardStyle(t, unlocked)}
                disabled={!unlocked}
                onClick={() => unlocked && setView({ level: 'tutorial', category, tutorial: tut })}
              >
                <div style={cardTitleRowStyle}>
                  <span style={statusBadgeStyle(t, done, unlocked)}>
                    {done ? (
                      <Icon icon={checkIcon} width={14} height={14} />
                    ) : unlocked ? (
                      tut.order
                    ) : (
                      <Icon icon={lockIcon} width={13} height={13} />
                    )}
                  </span>
                  <span style={cardTitleStyle(t)}>{tut.title}</span>
                </div>
                <div style={cardDescStyle(t)}>{tut.description}</div>
                <div style={cardMetaStyle(t)}>
                  {tut.steps.length} steps{done ? ' · completed' : unlocked ? '' : ' · locked'}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Level 1: categories ──
  // Find the next actionable tutorial: unlocked, not yet completed, lowest order
  // across categories in order. Drives the "Continue where you left off" action.
  const sortedCats = [...categories].sort((a, b) => a.order - b.order);
  let next: { category: Category; tutorial: Tutorial } | null = null;
  for (const c of sortedCats) {
    const tut = [...c.tutorials]
      .sort((a, b) => a.order - b.order)
      .find((x) => !completed.has(x.id) && isUnlocked(x));
    if (tut) {
      next = { category: c, tutorial: tut };
      break;
    }
  }
  const allTutorials = categories.flatMap((c) => c.tutorials);
  const everythingDone = allTutorials.length > 0 && allTutorials.every((x) => completed.has(x.id));
  const anythingStarted = completed.size > 0;

  return (
    <div>
      <div style={heroStyle(t)}>
        <div style={heroIconStyle(t)}>
          <Icon icon={schoolOutline} width={28} height={28} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={heroTitleStyle(t)}>
            {everythingDone ? 'All caught up' : anythingStarted ? 'Keep going' : 'Start learning'}
          </div>
          <div style={heroSubtitleStyle(t)}>
            {everythingDone
              ? "You've completed every tutorial. Revisit any path below to review."
              : 'Guided, hands-on paths for your control plane. Follow the steps, then verify each tutorial against your live cluster.'}
          </div>
          {next && (
            <div style={{ marginTop: 14 }}>
              <NavButton
                label={`${anythingStarted ? 'Continue' : 'Start'}: ${next.tutorial.title}`}
                icon="right"
                variant="contained"
                onClick={() => setView({ level: 'tutorial', category: next!.category, tutorial: next!.tutorial })}
              />
            </div>
          )}
        </div>
      </div>

      <div style={gridStyle}>
        {categories.map((c) => {
          const total = c.tutorials.length;
          const doneCount = c.tutorials.filter((tut) => completed.has(tut.id)).length;
          const pct = total === 0 ? 0 : Math.round((doneCount / total) * 100);
          return (
            <button
              key={c.id}
              type="button"
              style={categoryCardStyle(t)}
              onClick={() => setView({ level: 'tutorials', category: c })}
            >
              <div style={categoryIconStyle(t)}>
                <Icon icon={categoryIcon(c.id)} width={26} height={26} />
              </div>
              <div style={cardTitleStyle(t)}>{c.title}</div>
              {c.description && <div style={cardDescStyle(t)}>{c.description}</div>}
              <div style={progressTrackStyle(t)}>
                <div style={progressFillStyle(t, pct)} />
              </div>
              <div style={cardMetaStyle(t)}>
                {doneCount} / {total} completed
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const gridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 340px))',
  gap: 20,
  padding: '8px 0',
};

// ── Level 1 hero + category cards ──
const heroStyle = (t: HorizonTokens): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  gap: 20,
  background: t.surfaceMuted,
  border: `1px solid ${t.border}`,
  borderRadius: t.radius,
  padding: '24px 28px',
  marginBottom: 28,
});
const heroIconStyle = (t: HorizonTokens): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 56,
  height: 56,
  borderRadius: '50%',
  flexShrink: 0,
  background: t.surface,
  color: t.brand,
  border: `1px solid ${t.border}`,
});
const heroTitleStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 22,
  fontWeight: 700,
  color: t.text,
  marginBottom: 4,
});
const heroSubtitleStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 14,
  color: t.label,
  lineHeight: 1.5,
  maxWidth: 620,
});

const categoryCardStyle = (t: HorizonTokens): React.CSSProperties => ({
  background: t.surface,
  border: `1px solid ${t.border}`,
  borderRadius: t.radius,
  padding: '24px',
  textAlign: 'left',
  cursor: 'pointer',
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  transition: 'box-shadow 0.15s, border-color 0.15s, transform 0.15s',
});
const categoryIconStyle = (t: HorizonTokens): React.CSSProperties => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 48,
  height: 48,
  borderRadius: 10,
  marginBottom: 4,
  background: t.surfaceMuted,
  color: t.brand,
});
const progressTrackStyle = (t: HorizonTokens): React.CSSProperties => ({
  height: 6,
  borderRadius: 3,
  background: t.surfaceMuted,
  overflow: 'hidden',
  marginTop: 'auto',
});
const progressFillStyle = (t: HorizonTokens, pct: number): React.CSSProperties => ({
  width: `${pct}%`,
  height: '100%',
  borderRadius: 3,
  background: pct === 100 ? t.positive : t.brand,
  transition: 'width 0.3s',
});

const cardStyle = (t: HorizonTokens, enabled: boolean): React.CSSProperties => ({
  background: t.surface,
  border: `1px solid ${t.border}`,
  borderRadius: t.radius,
  padding: '20px',
  textAlign: 'left',
  cursor: enabled ? 'pointer' : 'default',
  opacity: enabled ? 1 : 0.55,
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  transition: 'box-shadow 0.15s',
});

const cardTitleRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};

const statusBadgeStyle = (t: HorizonTokens, done: boolean, unlocked: boolean): React.CSSProperties => {
  const color = done ? t.positive : unlocked ? t.brand : t.neutral;
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 22,
    height: 22,
    borderRadius: '50%',
    flexShrink: 0,
    fontSize: 11,
    fontWeight: 700,
    border: `1.5px solid ${color}`,
    color,
  };
};

const cardTitleStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 16,
  fontWeight: 600,
  color: t.text,
});

const cardDescStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 14,
  color: t.label,
  lineHeight: 1.5,
  flex: 1,
});

const cardMetaStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 12,
  color: t.label,
  fontWeight: 500,
});

const headerTitleStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 20,
  fontWeight: 600,
  margin: '0 0 4px',
  color: t.text,
});

const headerDescStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 14,
  color: t.label,
  margin: '0 0 16px',
});
