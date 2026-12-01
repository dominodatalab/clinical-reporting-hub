import type { CSSProperties, ReactNode } from 'react';
import { useRef } from 'react';

// ── Resizable Header Cell ─────────────────────────────────────
// Wraps each <th> with a draggable resize handle on the right edge.
interface ResizableHeaderCellProps {
  width?: number;
  onResize?: (width: number) => void;
  children?: ReactNode;
  style?: CSSProperties;
  [key: string]: unknown;
}

function ResizableHeaderCell(props: ResizableHeaderCellProps) {
  const width = props.width;
  const onResize = props.onResize;
  // Extract non-DOM props to pass through
  const rest: Record<string, unknown> = {};
  Object.keys(props).forEach(function (k: string) {
    if (k !== 'width' && k !== 'onResize') rest[k] = props[k];
  });

  if (!width || !onResize) {
    return <th {...rest}>{props.children}</th>;
  }

  const _dragging = useRef(false);
  const _startX = useRef(0);
  const _startW = useRef(0);

  function handleMouseDown(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    _dragging.current = true;
    _startX.current = e.clientX;
    _startW.current = width as number;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    function handleMouseMove(ev: MouseEvent) {
      if (!_dragging.current) return;
      const diff = ev.clientX - _startX.current;
      const newWidth = Math.max(50, _startW.current + diff);
      (onResize as (width: number) => void)(newWidth);
    }
    function handleMouseUp() {
      _dragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    }
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }

  return (
    <th {...Object.assign({}, rest, { style: Object.assign({}, (rest.style as CSSProperties) || {}, { position: 'relative' }) })}>
      {props.children}
      <div
        className="resize-handle"
        onMouseDown={handleMouseDown}
      />
    </th>
  );
}

export default ResizableHeaderCell;
