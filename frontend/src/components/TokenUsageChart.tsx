import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell  
} from 'recharts';
import type { ModelUsage } from '../types';

function shortModelName(name: string): string {
  // e.g. "gemma3:4b" -> "gemma3:4b", keep short
  return name.length > 18 ? name.slice(0, 17) + '…' : name;
}

const BAR_COLORS = [
  '#d97706', '#0ea5e9', '#10b981', '#8b5cf6', '#f43f5e', '#f59e0b',
];

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; payload: ModelUsage }>;
  label?: string;
}

function CustomTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const tokPerSec =
    d.total_eval_duration_ns > 0 && d.total_tokens > 0
      ? (d.total_tokens / (d.total_eval_duration_ns / 1e9)).toFixed(1)
      : null;

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">{d.model_name}</p>
      <p>Tokens: <strong>{d.total_tokens.toLocaleString()}</strong></p>
      <p>Requests: <strong>{d.total_requests.toLocaleString()}</strong></p>
      {tokPerSec && <p>Avg speed: <strong>{tokPerSec} tok/s</strong></p>}
    </div>
  );
}

export function TokenUsageChart() {
  const [data, setData] = useState<ModelUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const fetchData = useCallback(() => {
    setLoading(true);
    fetch('/api/usage')
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch(() => setError('Failed to load usage data.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Listen for usage refresh events from parent
  useEffect(() => {
    const handleRefresh = () => {
      fetchData();
    };
    window.addEventListener('usage-refresh', handleRefresh);
    return () => window.removeEventListener('usage-refresh', handleRefresh);
  }, [fetchData]);

  const handleReset = async () => {
    try {
      await fetch('/api/usage', { method: 'DELETE' });
      fetchData();
      setShowResetConfirm(false);
    } catch {
      setError('Failed to reset usage data.');
    }
  };

  if (loading) {
    return <div className="usage-loading">Loading usage data…</div>;
  }

  if (error) {
    return <div className="usage-error">{error}</div>;
  }

  if (data.length === 0) {
    return (
      <div className="usage-empty">
        <span className="usage-empty-icon">📊</span>
        <p>No usage data yet.</p>
        <p className="usage-empty-sub">Send a message to start tracking token usage.</p>
      </div>
    );
  }

  const chartData = data.map((d) => ({
    ...d,
    name: shortModelName(d.model_name),
  }));

  return (
    <div className="usage-container">
      <div className="usage-header">
        <h4 className="usage-title">Token Usage</h4>
        <button 
          className="usage-reset-btn"
          onClick={() => setShowResetConfirm(true)}
          title="Reset all usage statistics"
        >
          Reset
        </button>
      </div>

      {showResetConfirm && (
        <div className="usage-reset-confirm">
          <p>This will permanently delete all usage stats. Are you sure?</p>
          <div className="usage-reset-actions">
            <button 
              className="usage-reset-cancel"
              onClick={() => setShowResetConfirm(false)}
            >
              Cancel
            </button>
            <button 
              className="usage-reset-confirm-btn"
              onClick={handleReset}
            >
              Delete All
            </button>
          </div>
        </div>
      )}

      {selectedModel ? (
        <div className="usage-model-detail">
          <button 
            className="usage-back-btn"
            onClick={() => setSelectedModel(null)}
          >
            ← Back to overview
          </button>
          <h4 className="usage-detail-title">{selectedModel}</h4>
          <div className="usage-detail-stats">
            <div className="usage-detail-stat">
              <span className="usage-detail-label">Total Tokens</span>
              <span className="usage-detail-value">
                {data.find(d => d.model_name === selectedModel)?.total_tokens.toLocaleString() || '0'}
              </span>
            </div>
            <div className="usage-detail-stat">
              <span className="usage-detail-label">Total Requests</span>
              <span className="usage-detail-value">
                {data.find(d => d.model_name === selectedModel)?.total_requests.toLocaleString() || '0'}
              </span>
            </div>
            <div className="usage-detail-stat">
              <span className="usage-detail-label">Avg Speed</span>
              <span className="usage-detail-value">
                {(() => {
                  const model = data.find(d => d.model_name === selectedModel);
                  if (!model || model.total_eval_duration_ns === 0 || model.total_tokens === 0) return '—';
                  return `${(model.total_tokens / (model.total_eval_duration_ns / 1e9)).toFixed(1)} tok/s`;
                })()}
              </span>
            </div>
            <div className="usage-detail-stat">
              <span className="usage-detail-label">Last Used</span>
              <span className="usage-detail-value">
                {new Date(data.find(d => d.model_name === selectedModel)?.last_used || '').toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="usage-chart-wrap">
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--accent-glow)' }} />
                <Bar dataKey="total_tokens" radius={[6, 6, 0, 0]}>
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <table className="usage-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Tokens</th>
                <th>Requests</th>
                <th>Avg tok/s</th>
                <th>Last used</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => {
                const avgTps =
                  row.total_eval_duration_ns > 0 && row.total_tokens > 0
                    ? (row.total_tokens / (row.total_eval_duration_ns / 1e9)).toFixed(1)
                    : '—';
                const lastUsed = new Date(row.last_used).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <tr 
                    key={row.model_name} 
                    className="usage-clickable-row"
                    onClick={() => setSelectedModel(row.model_name)}
                  >
                    <td className="usage-model-name">{row.model_name}</td>
                    <td>{row.total_tokens.toLocaleString()}</td>
                    <td>{row.total_requests}</td>
                    <td>{avgTps !== '—' ? `${avgTps} tok/s` : '—'}</td>
                    <td className="usage-last-used">{lastUsed}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
