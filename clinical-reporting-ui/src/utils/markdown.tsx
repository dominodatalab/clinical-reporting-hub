import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { MONO_STACK } from '../constants';
import { color } from '../theme';

/**
 * Renders a string of text as inline Markdown, supporting paragraphs, bullet lists, horizontal rules, bold text, and inline code.
 *
 * @param text The string of text to render as Markdown.
 * @returns A ReactNode representing the rendered Markdown.
 */
export function renderInlineMd(text?: string | null): ReactNode {
  if (!text) return null;
  const blocks = String(text).split(/\n\s*\n/);
  return blocks.map((block, bi) => {
    const trimmed = block.trim();
    if (!trimmed) return null;
    if (trimmed === '---') {
      return <hr key={bi} style={{ border: 'none', borderTop: '1px solid #E0E0E0', margin: '8px 0' }} />;
    }
    const isBullets = trimmed.split('\n').every((l) => /^\s*[-*]\s/.test(l));
    if (isBullets) {
      const items = trimmed.split('\n').map((l) => l.replace(/^\s*[-*]\s+/, ''));
      return (
        <ul key={bi} style={{ margin: '4px 0 4px 20px', padding: 0 }}>
          {items.map((it, ii) => (
            <li key={ii} style={{ fontSize: 11.5, lineHeight: 1.5, marginBottom: 2 }}>
              {renderInlineFragments(it)}
            </li>
          ))}
        </ul>
      );
    }
    const lines = trimmed.split('\n');
    return (
      <p key={bi} style={{ margin: '4px 0', fontSize: 11.5, lineHeight: 1.5, color: '#2E2E38' }}>
        {lines.map((ln, li) => (
          <Fragment key={li}>
            {renderInlineFragments(ln)}
            {li < lines.length - 1 ? <br /> : null}
          </Fragment>
        ))}
      </p>
    );
  });
}

/**
 * Renders a string of text with inline formatting, supporting bold text and inline code.
 *
 * @param text The string of text to render with inline formatting.
 * @returns A ReactNode representing the rendered inline formatting.
 */
export function renderInlineFragments(text?: string | null): ReactNode {
  if (!text) return null;
  const out: ReactNode[] = [];
  let rest = String(text);
  let k = 0;
  while (rest.length) {
    const bm = rest.match(/^\*\*([^*]+)\*\*/);
    const cm = rest.match(/^`([^`]+)`/);
    if (bm) {
      out.push(<strong key={k++}>{bm[1]}</strong>);
      rest = rest.slice(bm[0].length);
      continue;
    }
    if (cm) {
      out.push(
        <code
          key={k++}
          style={{ fontFamily: MONO_STACK, fontSize: 12, background: color.bgInset, padding: '1px 5px', borderRadius: 3 }}
        >
          {cm[1]}
        </code>,
      );
      rest = rest.slice(cm[0].length);
      continue;
    }
    const next = rest.search(/\*\*|`/);
    if (next === -1) {
      out.push(rest);
      break;
    }
    out.push(rest.slice(0, next));
    rest = rest.slice(next);
  }
  return out;
}
