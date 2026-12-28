import React, { useState } from 'react';
import { Icon } from '@iconify/react';
import contentCopyIcon from '@iconify/icons-mdi/content-copy';
import checkIcon from '@iconify/icons-mdi/check';
import { useHorizonTokens } from '../../theme';
import type { HorizonTokens } from '../../theme/horizon';

interface Props {
  content: string;
}

function CodeBlock({ code, lang, t }: { code: string; lang: string; t: HorizonTokens }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback for non-secure contexts (e.g. file:// in the desktop app),
      // where navigator.clipboard is unavailable.
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch { /* ignore */ }
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <pre style={codeBlockStyle(t)}>
      {lang && <span style={langLabelStyle(t)}>{lang}</span>}
      <button
        type="button"
        onClick={handleCopy}
        style={copyBtnStyle(t, copied)}
        aria-label={copied ? 'Copied' : 'Copy to clipboard'}
        title="Copy"
      >
        <Icon icon={copied ? checkIcon : contentCopyIcon} width={16} height={16} />
      </button>
      <code>{code}</code>
    </pre>
  );
}

// Lightweight Markdown renderer — handles headings, bold, inline code,
// fenced code blocks, and paragraphs. No external dependency needed.
export function SimpleMarkdown({ content }: Props) {
  const t = useHorizonTokens();
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trimStart().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      elements.push(<CodeBlock key={i} code={codeLines.join('\n')} lang={lang} t={t} />);
      i++;
      continue;
    }

    // Headings
    const h3 = line.match(/^### (.+)/);
    const h2 = line.match(/^## (.+)/);
    const h1 = line.match(/^# (.+)/);
    if (h3) { elements.push(<h3 key={i} style={h3Style(t)}>{inline(t, h3[1])}</h3>); i++; continue; }
    if (h2) { elements.push(<h2 key={i} style={h2Style(t)}>{inline(t, h2[1])}</h2>); i++; continue; }
    if (h1) { elements.push(<h1 key={i} style={h1Style(t)}>{inline(t, h1[1])}</h1>); i++; continue; }

    // Blank line
    if (line.trim() === '') { i++; continue; }

    // Paragraph
    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== '' && !lines[i].match(/^#{1,3} /) && !lines[i].trimStart().startsWith('```')) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length) {
      elements.push(<p key={i} style={paraStyle(t)}>{inline(t, paraLines.join(' '))}</p>);
    }
  }

  return <div>{elements}</div>;
}

function inline(t: HorizonTokens, text: string): React.ReactNode[] {
  // Split on **bold** and `code` patterns
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={idx} style={inlineCodeStyle(t)}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

const h1Style = (t: HorizonTokens): React.CSSProperties => ({ fontSize: 20, fontWeight: 600, margin: '0 0 12px', color: t.text });
const h2Style = (t: HorizonTokens): React.CSSProperties => ({ fontSize: 17, fontWeight: 600, margin: '20px 0 8px', color: t.text });
const h3Style = (t: HorizonTokens): React.CSSProperties => ({ fontSize: 15, fontWeight: 600, margin: '16px 0 6px', color: t.text });
const paraStyle = (t: HorizonTokens): React.CSSProperties => ({ margin: '0 0 12px', lineHeight: 1.6, color: t.text });

const codeBlockStyle = (t: HorizonTokens): React.CSSProperties => ({
  position: 'relative',
  background: t.surfaceMuted,
  border: `1px solid ${t.border}`,
  borderRadius: 6,
  padding: '32px 16px 12px',
  overflowX: 'auto',
  fontSize: 13,
  fontFamily: 'monospace',
  margin: '0 0 16px',
  lineHeight: 1.5,
  color: t.text,
});

const langLabelStyle = (t: HorizonTokens): React.CSSProperties => ({
  position: 'absolute',
  top: 8,
  left: 12,
  fontSize: 11,
  color: t.label,
  fontFamily: 'sans-serif',
});

const copyBtnStyle = (t: HorizonTokens, copied: boolean): React.CSSProperties => ({
  position: 'absolute',
  top: 6,
  right: 8,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 28,
  height: 28,
  border: '1px solid transparent',
  borderRadius: 4,
  background: 'transparent',
  color: copied ? t.positive : t.label,
  cursor: 'pointer',
  padding: 0,
});

const inlineCodeStyle = (t: HorizonTokens): React.CSSProperties => ({
  background: t.surfaceMuted,
  borderRadius: 3,
  padding: '1px 5px',
  fontSize: '0.9em',
  fontFamily: 'monospace',
  color: t.text,
});
