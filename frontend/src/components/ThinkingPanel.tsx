import { useState } from 'react';

interface Props {
  thinking: string;
}

export function ThinkingPanel({ thinking }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="thinking-panel">
      <button
        className="thinking-toggle"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span className="thinking-chevron">{open ? '▾' : '▸'}</span>
        Show thinking
      </button>
      {open && (
        <div className="thinking-content">
          <pre>{thinking}</pre>
        </div>
      )}
    </div>
  );
}
