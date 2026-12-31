import React from 'react';
import { Icon } from '@iconify/react';
import chevronRight from '@iconify/icons-mdi/chevron-right';
import { useHorizonTokens } from '../../theme';
import type { HorizonTokens } from '../../theme/horizon';

export interface Crumb {
  label: string;
  onClick?: () => void;
}

interface Props {
  segments: Crumb[];
}

// Clickable breadcrumb trail for the Learning section. The last segment is
// always inert (the current location); earlier segments with an onClick are
// rendered as text buttons.
export function Breadcrumbs({ segments }: Props) {
  const t = useHorizonTokens();
  return (
    <nav style={rowStyle} aria-label="Breadcrumb">
      {segments.map((seg, idx) => {
        const isLast = idx === segments.length - 1;
        return (
          <React.Fragment key={`${seg.label}-${idx}`}>
            {idx > 0 && (
              <Icon icon={chevronRight} width={16} height={16} style={{ color: t.label, flexShrink: 0 }} />
            )}
            {seg.onClick && !isLast ? (
              <button type="button" style={linkStyle(t)} onClick={seg.onClick}>
                {seg.label}
              </button>
            ) : (
              <span style={currentStyle(t, isLast)}>{seg.label}</span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  flexWrap: 'wrap',
  padding: '0 0 16px',
};

const linkStyle = (t: HorizonTokens): React.CSSProperties => ({
  background: 'none',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
  color: t.label,
  fontSize: 13,
});

const currentStyle = (t: HorizonTokens, isLast: boolean): React.CSSProperties => ({
  fontSize: 13,
  fontWeight: isLast ? 600 : 400,
  color: isLast ? t.text : t.label,
});
