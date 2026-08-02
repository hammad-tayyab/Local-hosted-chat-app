import type { Status } from '../types';

interface Props {
  status: Status;
}

const labels: Record<Status, string> = {
  idle: 'Ready',
  thinking: 'Thinking…',
  generating: 'Generating…',
};

export function StatusIndicator({ status }: Props) {
  const isActive = status !== 'idle';

  return (
    <div className={`status-indicator ${isActive ? 'active' : ''}`}>
      {isActive && (
        <span className="status-dot" aria-hidden="true" />
      )}
      <span className="status-label">
        {labels[status]}
      </span>
    </div>
  );
}
