import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { ModelInfo } from '../types';

interface Props {
  selectedModel: string | null;
  onSelect: (model: string) => void;
  /** 'inline' = compact pill inside the input row, 'standalone' = original top-bar style */
  variant?: 'inline' | 'standalone';
}

export function ModelSwitcher({ selectedModel, onSelect, variant = 'standalone' }: Props) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [loaded, setLoaded] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [dropdownStyle, setDropdownStyle] = useState<CSSProperties>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLUListElement>(null);

  const toggleOpen = useCallback(() => {
    setOpen((prev) => {
      const next = !prev;
      console.log('[ModelSwitcher] dropdown open:', next);
      return next;
    });
  }, []);

  useEffect(() => {
    fetch('/api/models')
      .then((r) => r.json())
      .then((data) => {
        setModels(data);
        if (!selectedModel && Array.isArray(data) && data.length > 0) {
          // Prefer a model that supports tools if available
          const toolModel = data.find((m: ModelInfo) => m.supports_tools);
          onSelect(toolModel ? toolModel.name : data[0].name);
        }
      })
      .catch(() => setModels([]));

    const poll = () => {
      fetch('/api/models/loaded')
        .then((r) => r.json())
        .then(setLoaded)
        .catch(() => setLoaded([]));
    };
    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, [selectedModel, onSelect]);

  // Position portal dropdown relative to the trigger button
  useEffect(() => {
    if (!open || !buttonRef.current) return;

    const updatePosition = () => {
      const rect = buttonRef.current!.getBoundingClientRect();
      const gap = 6;
      const isUpward = variant === 'inline';

      setDropdownStyle({
        position: 'fixed',
        right: window.innerWidth - rect.right,
        ...(isUpward
          ? { bottom: window.innerHeight - rect.top + gap }
          : { top: rect.bottom + gap }),
        minWidth: Math.max(220, rect.width),
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, variant]);

  // Close dropdown when clicking outside (button + portaled panel)
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const isLoaded = (name: string) =>
    loaded.some((l) => l === name || l.startsWith(`${name}:`));

  const displayName = selectedModel
    ? selectedModel.length > 22
      ? selectedModel.slice(0, 21) + '…'
      : selectedModel
    : 'Select model';

  return (
    <div
      ref={containerRef}
      className={`model-switcher ${variant}`}
    >
      <button
        ref={buttonRef}
        type="button"
        className="model-switcher-btn"
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={selectedModel ?? 'Select a model'}
      >
        {variant === 'inline' && (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0 }}>
            <ellipse cx="12" cy="5" rx="9" ry="3" />
            <path d="M3 5v14a9 3 0 0 0 18 0V5" />
            <path d="M3 12a9 3 0 0 0 18 0" />
          </svg>
        )}
        <span className="model-btn-label">{displayName}</span>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={`chevron ${open ? 'up' : ''}`}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open &&
        createPortal(
          <ul
            ref={dropdownRef}
            className="model-dropdown model-dropdown-portal"
            style={dropdownStyle}
            role="listbox"
          >
            {models.length === 0 && (
              <li className="model-option disabled">No models found</li>
            )}
            {models.map((m) => (
              <li
                key={m.name}
                role="option"
                aria-selected={selectedModel === m.name}
                className={`model-option ${selectedModel === m.name ? 'selected' : ''}`}
                onClick={() => {
                  onSelect(m.name);
                  setOpen(false);
                }}
              >
                <div className="model-option-info">
                  <span className="model-option-name">{m.name}</span>
                  <span className="model-option-size">
                    {(m.size / 1e9).toFixed(1)} GB
                  </span>
                </div>
                <div className="model-option-badges">
                  {m.supports_tools && (
                    <span className="model-badge tool-badge" title="Supports web search">🌐</span>
                  )}
                  {isLoaded(m.name) && (
                    <span className="active-dot" title="Loaded in memory" />
                  )}
                </div>
              </li>
            ))}
          </ul>,
          document.body
        )}
    </div>
  );
}
