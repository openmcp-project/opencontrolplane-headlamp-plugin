import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Icon } from '@iconify/react';
import checkIcon from '@iconify/icons-mdi/check';
import type { Tutorial } from '../../learning/types';
import { runVerification } from '../../learning/verify';
import { loadSteps, saveStep } from '../../learning/progress';
import { useHorizonTokens } from '../../theme';
import type { HorizonTokens } from '../../theme/horizon';
import { SimpleMarkdown } from './SimpleMarkdown';
import { NavButton } from './NavButton';
import { Breadcrumbs } from './Breadcrumbs';

interface Props {
  tutorial: Tutorial;
  categoryTitle: string;
  onToCategories: () => void;
  onBack: () => void;
  onComplete: () => void;
}

// Auto-recheck cadence while waiting for a resource to provision.
const RECHECK_INTERVAL_MS = 5000;
const RECHECK_MAX_MS = 120000;

type VerifyStatus = 'idle' | 'checking' | 'pass' | 'fail' | 'error';

export function TutorialStepper({ tutorial, categoryTitle, onToCategories, onBack, onComplete }: Props) {
  const t = useHorizonTokens();
  // Resume at the last-visited step for this tutorial, clamped to a valid index.
  const [current, setCurrent] = useState(() => {
    const saved = loadSteps()[tutorial.id] ?? 0;
    return Math.min(Math.max(saved, 0), Math.max(tutorial.steps.length - 1, 0));
  });
  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>('idle');
  const [failReason, setFailReason] = useState<string | undefined>();
  const [autoChecking, setAutoChecking] = useState(false);

  const isLastStep = current === tutorial.steps.length - 1;

  // Persist the current step whenever it changes.
  const goToStep = useCallback(
    (idx: number) => {
      setCurrent(idx);
      saveStep(tutorial.id, idx);
    },
    [tutorial.id],
  );

  // A single verification pass. Returns whether the outcome is retryable
  // (resource not ready yet, or a transient network error) so the caller can
  // decide whether to keep auto-checking.
  const runCheck = useCallback(async (): Promise<'pass' | 'retry' | 'stop'> => {
    if (!tutorial.verify) {
      setVerifyStatus('pass');
      onComplete();
      return 'pass';
    }
    const result = await runVerification(tutorial.verify);
    if (result.status === 'pass') {
      setVerifyStatus('pass');
      onComplete();
      return 'pass';
    }
    if (result.status === 'error') {
      // Permission errors are not retryable; network blips are.
      const permission = /permission denied/i.test(result.reason);
      setVerifyStatus('error');
      setFailReason(result.reason);
      return permission ? 'stop' : 'retry';
    }
    // 'fail' — resource not present yet or conditions unmet; worth retrying.
    setVerifyStatus('fail');
    setFailReason(result.reason);
    return 'retry';
  }, [tutorial.verify, onComplete]);

  // Auto-recheck loop: started after the first manual Check yields a retryable
  // outcome. Polls until pass, a non-retryable error, the time cap, or Stop.
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deadlineRef = useRef<number>(0);

  const stopAuto = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setAutoChecking(false);
  }, []);

  const startAuto = useCallback(() => {
    stopAuto();
    deadlineRef.current = Date.now() + RECHECK_MAX_MS;
    setAutoChecking(true);
    intervalRef.current = setInterval(async () => {
      if (Date.now() > deadlineRef.current) {
        stopAuto();
        return;
      }
      const outcome = await runCheck();
      if (outcome !== 'retry') stopAuto();
    }, RECHECK_INTERVAL_MS);
  }, [runCheck, stopAuto]);

  const handleCheck = useCallback(async () => {
    setVerifyStatus('checking');
    const outcome = await runCheck();
    if (outcome === 'retry') startAuto();
  }, [runCheck, startAuto]);

  // Clean up the interval on unmount and whenever the tutorial/step changes.
  useEffect(() => stopAuto, [stopAuto]);
  useEffect(() => {
    stopAuto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tutorial.id, current]);

  return (
    <div>
      <Breadcrumbs
        segments={[
          { label: 'Learning', onClick: onToCategories },
          { label: categoryTitle, onClick: onBack },
          { label: tutorial.title },
        ]}
      />
      <div style={containerStyle(t)}>
        {/* Left panel: step list */}
        <nav style={navStyle(t)}>
          <div style={tutorialTitleStyle(t)}>{tutorial.title}</div>
          <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {tutorial.steps.map((step, idx) => {
              const isActive = idx === current;
              const visited = idx < current;
              return (
                <li
                  key={step.id}
                  style={stepItemStyle(t, isActive)}
                  onClick={() => goToStep(idx)}
                  aria-current={isActive ? 'step' : undefined}
                >
                  <span style={stepIconStyle(t, isActive, visited)} aria-hidden="true">
                    {visited ? <Icon icon={checkIcon} width={14} height={14} /> : idx + 1}
                  </span>
                  <span>{step.title}</span>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Right panel: content */}
        <main style={mainStyle}>
          <div style={stepHeaderStyle}>
            <span style={stepCounterStyle(t)}>Step {current + 1} of {tutorial.steps.length}</span>
            <h2 style={stepTitleStyle(t)}>{tutorial.steps[current].title}</h2>
          </div>

          <div style={contentStyle}>
            <SimpleMarkdown content={tutorial.steps[current].content} />
          </div>

          <div style={actionsStyle(t)}>
            {current > 0 && (
              <NavButton label="Previous" icon="left" variant="outlined" onClick={() => goToStep(current - 1)} />
            )}

            {!isLastStep && (
              <NavButton label="Next" icon="right" variant="contained" onClick={() => goToStep(current + 1)} />
            )}

            {isLastStep && verifyStatus !== 'pass' && (
              <button
                type="button"
                style={checkBtnStyle(t, verifyStatus)}
                onClick={handleCheck}
                disabled={verifyStatus === 'checking' || autoChecking}
              >
                {verifyStatus === 'checking'
                  ? 'Checking…'
                  : !tutorial.verify
                    ? 'Mark done'
                    : verifyStatus === 'idle'
                      ? 'Check'
                      : 'Check again'}
              </button>
            )}

            {autoChecking && (
              <>
                <span style={waitingStyle(t)}>Waiting for the resource… (checking automatically)</span>
                <NavButton label="Stop" variant="outlined" onClick={stopAuto} />
              </>
            )}

            {!autoChecking && verifyStatus === 'fail' && failReason && (
              <span style={failReasonStyle(t)}>{failReason}</span>
            )}

            {!autoChecking && verifyStatus === 'error' && failReason && (
              <span style={errorReasonStyle(t)}>{failReason}</span>
            )}

            {verifyStatus === 'pass' && (
              <span style={doneStyle(t)}>Tutorial complete</span>
            )}

            {verifyStatus === 'pass' && (
              <NavButton label="Back to list" variant="contained" onClick={onBack} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const containerStyle = (t: HorizonTokens): React.CSSProperties => ({
  display: 'flex',
  height: '100%',
  minHeight: 480,
  gap: 0,
  color: t.text,
});

const navStyle = (t: HorizonTokens): React.CSSProperties => ({
  width: 240,
  flexShrink: 0,
  borderRight: `1px solid ${t.border}`,
  padding: '16px 0',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
});

const tutorialTitleStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: t.label,
  padding: '0 16px 12px',
  borderBottom: `1px solid ${t.border}`,
  marginBottom: 8,
});

function stepItemStyle(t: HorizonTokens, active: boolean): React.CSSProperties {
  return {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '8px 16px',
    cursor: 'pointer',
    background: active ? t.sidebarSelectedBg : 'transparent',
    color: active ? t.sidebarSelectedFg : t.text,
    borderLeft: active ? `3px solid ${t.brand}` : '3px solid transparent',
    fontSize: 14,
    transition: 'background 0.15s',
  };
}

function stepIconStyle(t: HorizonTokens, active: boolean, visited: boolean): React.CSSProperties {
  const color = visited ? t.positive : active ? t.brand : t.neutral;
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 22,
    height: 22,
    borderRadius: '50%',
    border: `1.5px solid ${color}`,
    color,
    fontSize: 11,
    fontWeight: 700,
    flexShrink: 0,
  };
}

const mainStyle: React.CSSProperties = {
  flex: 1,
  padding: '24px 32px',
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
};

const stepHeaderStyle: React.CSSProperties = { marginBottom: 20 };
const stepCounterStyle = (t: HorizonTokens): React.CSSProperties => ({ fontSize: 12, color: t.label });
const stepTitleStyle = (t: HorizonTokens): React.CSSProperties => ({ fontSize: 20, fontWeight: 600, margin: '4px 0 0', color: t.text });
const contentStyle: React.CSSProperties = { flex: 1 };

const actionsStyle = (t: HorizonTokens): React.CSSProperties => ({
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  marginTop: 24,
  paddingTop: 16,
  borderTop: `1px solid ${t.border}`,
  flexWrap: 'wrap',
});

function checkBtnStyle(t: HorizonTokens, status: VerifyStatus): React.CSSProperties {
  return {
    padding: '8px 20px',
    border: 'none',
    borderRadius: 4,
    cursor: status === 'checking' ? 'wait' : 'pointer',
    fontWeight: 600,
    fontSize: 14,
    background: status === 'error' ? t.negative : t.brand,
    color: '#fff',
  };
}

// "Not ready yet" — expected, non-alarming (resource not created / conditions unmet).
const failReasonStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 13,
  color: t.label,
});

// A real problem — permission denied or cluster unreachable.
const errorReasonStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 13,
  fontWeight: 600,
  color: t.negative,
});

const waitingStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 13,
  color: t.label,
});

const doneStyle = (t: HorizonTokens): React.CSSProperties => ({
  fontSize: 16,
  fontWeight: 600,
  color: t.positive,
});
