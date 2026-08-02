import { useEffect, useRef, useState } from 'react';
import { TokenUsageChart } from './TokenUsageChart';
import { useConversations } from '../hooks/useConversations';
import type { MessageFontSizeOption } from '../utils/messageFontSize';
import type { ModelInfo, ModelSettings } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  messageFontSize: MessageFontSizeOption;
  onChangeMessageFontSize: (value: MessageFontSizeOption) => void;
}

export function SettingsDrawer({ isOpen, onClose, theme, onToggleTheme, messageFontSize, onChangeMessageFontSize }: Props) {
  const [tab, setTab] = useState<'appearance' | 'usage' | 'conversations' | 'model-settings'>('usage');
  const drawerRef = useRef<HTMLDivElement>(null);
  const { conversations } = useConversations();
  const [conversationStats, setConversationStats] = useState<Record<string, any>>({});
  const [loadingStats, setLoadingStats] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [settings, setSettings] = useState<ModelSettings>({
    temperature: 0.7,
    num_predict: 500,
    top_p: 0.95,
    top_k: 40,
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (tab === 'conversations' && conversations.length > 0) {
      setLoadingStats(true);
      Promise.all(
        conversations.map(async (conv) => {
          try {
            const res = await fetch(`/api/conversations/${conv.id}/stats`);
            const data = await res.json();
            return { id: conv.id, ...data };
          } catch {
            return { id: conv.id, total_tokens: 0, message_count: 0, models_used: null };
          }
        })
      ).then((stats) => {
        const statsMap = stats.reduce((acc, stat) => {
          acc[stat.id] = stat;
          return acc;
        }, {} as Record<string, any>);
        setConversationStats(statsMap);
        setLoadingStats(false);
      });
    }
  }, [tab, conversations]);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/models')
      .then((res) => res.json())
      .then((data: ModelInfo[]) => {
        setModels(data);
        if (data.length > 0) {
          const firstModel = data[0].name;
          setSelectedModel((prev) => prev || firstModel);
        }
      })
      .catch(() => setStatus('Unable to load installed models.'));
  }, [isOpen]);

  useEffect(() => {
    if (!selectedModel) return;
    fetch(`/api/model-settings/${encodeURIComponent(selectedModel)}`)
      .then((res) => res.json())
      .then((data: ModelSettings) => {
        setSettings({
          temperature: data.temperature ?? 0.7,
          num_predict: data.num_predict ?? 500,
          top_p: data.top_p ?? 0.95,
          top_k: data.top_k ?? 40,
        });
        setStatus('');
      })
      .catch(() => setStatus('Unable to load model settings.'));
  }, [selectedModel]);

  const handleSave = async () => {
    if (!selectedModel) return;
    setSaving(true);
    setStatus('');
    try {
      const res = await fetch(`/api/model-settings/${encodeURIComponent(selectedModel)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error('Failed to save settings');
      setStatus('Settings saved for this model.');
    } catch {
      setStatus('Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!selectedModel) return;
    setSaving(true);
    setStatus('');
    try {
      const res = await fetch(`/api/model-settings/${encodeURIComponent(selectedModel)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to reset settings');
      setSettings({
        temperature: 0.7,
        num_predict: 500,
        top_p: 0.95,
        top_k: 40,
      });
      setStatus('Settings reset to defaults.');
    } catch {
      setStatus('Unable to reset settings.');
    } finally {
      setSaving(false);
    }
  };

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  // Trap focus within drawer when open
  useEffect(() => {
    if (isOpen) drawerRef.current?.focus();
  }, [isOpen]);

  return (
    <>
      {/* Backdrop */}
      <div
        className={`settings-backdrop ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal panel */}
      <div
        ref={drawerRef}
        className={`settings-drawer ${isOpen ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        tabIndex={-1}
      >
        {/* Header */}
        <div className="settings-header">
          <h2 className="settings-title">Settings</h2>
          <button
            className="settings-close-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="settings-tabs">
          <button
            className={`settings-tab ${tab === 'usage' ? 'active' : ''}`}
            onClick={() => setTab('usage')}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 20V10M12 20V4M6 20v-6" />
            </svg>
            Usage
          </button>
          <button
            className={`settings-tab ${tab === 'conversations' ? 'active' : ''}`}
            onClick={() => setTab('conversations')}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            Conversations
          </button>
          <button
            className={`settings-tab ${tab === 'model-settings' ? 'active' : ''}`}
            onClick={() => setTab('model-settings')}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 3l7 4v5c0 4.4-2.8 8.4-7 9-4.2-.6-7-4.6-7-9V7l7-4z" />
            </svg>
            Model Settings
          </button>
          <button
            className={`settings-tab ${tab === 'appearance' ? 'active' : ''}`}
            onClick={() => setTab('appearance')}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
            </svg>
            Appearance
          </button>
        </div>

        {/* Tab content */}
        <div className="settings-body">
          {tab === 'usage' && (
            <section className="settings-section">
              <h3 className="settings-section-title">Token Usage</h3>
              <p className="settings-section-desc">
                Cumulative tokens generated per local model, sourced from Ollama's <code>eval_count</code>.
              </p>
              <TokenUsageChart />
            </section>
          )}

          {tab === 'conversations' && (
            <section className="settings-section">
              <h3 className="settings-section-title">Conversation Logs</h3>
              <p className="settings-section-desc">
                Token usage and statistics per conversation.
              </p>
              {loadingStats ? (
                <div className="usage-loading">Loading conversation stats…</div>
              ) : conversations.length === 0 ? (
                <div className="usage-empty">
                  <span className="usage-empty-icon">💬</span>
                  <p>No conversations yet.</p>
                </div>
              ) : (
                <table className="usage-table">
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Messages</th>
                      <th>Est. Tokens</th>
                      <th>Model</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conversations.map((conv) => {
                      const stats = conversationStats[conv.id] || {};
                      return (
                        <tr key={conv.id}>
                          <td className="usage-model-name">{conv.title}</td>
                          <td>{stats.message_count || 0}</td>
                          <td>{stats.total_tokens?.toLocaleString() || '0'}</td>
                          <td>{stats.models_used || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {tab === 'model-settings' && (
            <section className="settings-section">
              <h3 className="settings-section-title">Model Settings</h3>
              <p className="settings-section-desc">
                Configure generation defaults for each installed model. These values are sent on the next chat request.
              </p>
              <div className="settings-row">
                <div className="settings-row-info">
                  <span className="settings-row-label">Model</span>
                  <span className="settings-row-desc">Choose which installed model to configure.</span>
                </div>
                <select
                  className="settings-select"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                >
                  {models.map((model) => (
                    <option key={model.name} value={model.name}>
                      {model.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <span className="settings-row-label">Temperature</span>
                  <span className="settings-row-desc">Lower = more focused and consistent. Higher = more creative and varied.</span>
                </div>
                <div className="settings-control-stack">
                  <input
                    type="range"
                    min="0"
                    max="1.5"
                    step="0.1"
                    value={settings.temperature}
                    onChange={(e) => setSettings({ ...settings, temperature: Number(e.target.value) })}
                  />
                  <span className="settings-value-pill">{settings.temperature.toFixed(1)}</span>
                </div>
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <span className="settings-row-label">Max output tokens</span>
                  <span className="settings-row-desc">Caps how long a response can get, prevents rambling.</span>
                </div>
                <div className="settings-control-stack">
                  <input
                    type="number"
                    min="50"
                    max="2000"
                    step="1"
                    value={settings.num_predict}
                    onChange={(e) => setSettings({ ...settings, num_predict: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <span className="settings-row-label">Top P</span>
                  <span className="settings-row-desc">Controls word choice diversity — leave at defaults unless you know what you're doing.</span>
                </div>
                <div className="settings-control-stack">
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={settings.top_p}
                    onChange={(e) => setSettings({ ...settings, top_p: Number(e.target.value) })}
                  />
                  <span className="settings-value-pill">{settings.top_p.toFixed(2)}</span>
                </div>
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <span className="settings-row-label">Top K</span>
                  <span className="settings-row-desc">Controls word choice diversity — leave at defaults unless you know what you're doing.</span>
                </div>
                <div className="settings-control-stack">
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={settings.top_k}
                    onChange={(e) => setSettings({ ...settings, top_k: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="settings-actions">
                <button className="theme-toggle-pill" onClick={handleSave} disabled={saving || !selectedModel}>
                  {saving ? 'Saving…' : 'Save'}
                </button>
                <button className="settings-reset-btn" onClick={handleReset} disabled={saving || !selectedModel}>
                  Reset to defaults
                </button>
              </div>
              {status ? <p className="settings-status">{status}</p> : null}
            </section>
          )}

          {tab === 'appearance' && (
            <section className="settings-section">
              <h3 className="settings-section-title">Appearance</h3>
              <div className="settings-row">
                <div className="settings-row-info">
                  <span className="settings-row-label">Theme</span>
                  <span className="settings-row-desc">
                    {theme === 'dark' ? 'Dark mode active' : 'Light mode active'}
                  </span>
                </div>
                <button
                  className="theme-toggle-pill"
                  onClick={onToggleTheme}
                  aria-label="Toggle theme"
                >
                  <span className="theme-pill-icon">{theme === 'dark' ? '☀️' : '🌙'}</span>
                  <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                </button>
              </div>

              <div className="settings-row">
                <div className="settings-row-info">
                  <span className="settings-row-label">Message text size</span>
                  <span className="settings-row-desc">Adjust assistant and user message text without changing the rest of the UI.</span>
                </div>
                <div className="settings-control-stack" style={{ minWidth: 180 }}>
                  <select
                    className="settings-select"
                    value={messageFontSize}
                    onChange={(e) => onChangeMessageFontSize(e.target.value as MessageFontSizeOption)}
                  >
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
