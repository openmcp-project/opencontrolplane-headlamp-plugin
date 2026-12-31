import React from 'react';
import { Icon } from '@iconify/react';
import chevronLeft from '@iconify/icons-mdi/chevron-left';
import chevronRight from '@iconify/icons-mdi/chevron-right';
import { Button } from '../../mui';
import { useHorizonTokens } from '../../theme';
import type { HorizonTokens } from '../../theme/horizon';

type Variant = 'text' | 'outlined' | 'contained';
type IconSide = 'left' | 'right';

interface Props {
  label: string;
  onClick: () => void;
  variant?: Variant;
  icon?: IconSide;
  disabled?: boolean;
}

// Navigation button used across the Learning UI. Prefers the host's MUI Button
// (so it matches the rest of Headlamp), and falls back to a themed <button> when
// MUI isn't exposed (e.g. in tests). Uses mdi chevron icons instead of text arrows.
export function NavButton({ label, onClick, variant = 'text', icon, disabled }: Props) {
  const t = useHorizonTokens();
  const chevron =
    icon === 'left' ? <Icon icon={chevronLeft} width={18} height={18} /> :
    icon === 'right' ? <Icon icon={chevronRight} width={18} height={18} /> :
    null;

  const content = (
    <>
      {icon === 'left' && chevron}
      {label}
      {icon === 'right' && chevron}
    </>
  );

  if (Button) {
    return (
      <Button
        size="small"
        variant={variant}
        onClick={onClick}
        disabled={disabled}
        style={{ textTransform: 'none', gap: 4 }}
      >
        {content}
      </Button>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} style={fallbackStyle(t, variant)}>
      {content}
    </button>
  );
}

function fallbackStyle(t: HorizonTokens, variant: Variant): React.CSSProperties {
  const base: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '6px 14px',
    borderRadius: 4,
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: 14,
  };
  if (variant === 'contained') return { ...base, border: 'none', background: t.brand, color: '#fff' };
  if (variant === 'outlined') return { ...base, border: `1px solid ${t.border}`, background: 'transparent', color: t.label };
  return { ...base, border: 'none', background: 'none', color: t.label };
}
