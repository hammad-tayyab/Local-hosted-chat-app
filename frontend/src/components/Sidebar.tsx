import { useState } from 'react';
import { Logo } from './Logo';
import type { Conversation } from '../types';

interface Props {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onRename,
  onOpenSettings,
}: Props) {
  const [menuId, setMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const startRename = (conv: Conversation) => {
    setRenamingId(conv.id);
    setRenameValue(conv.title);
    setMenuId(null);
  };

  const commitRename = (id: string) => {
    if (renameValue.trim()) {
      onRename(id, renameValue.trim());
    }
    setRenamingId(null);
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const groups: { label: string; items: Conversation[] }[] = [
    {
      label: 'Today',
      items: conversations.filter((c) => new Date(c.updated_at) >= today),
    },
    {
      label: 'Yesterday',
      items: conversations.filter(
        (c) => new Date(c.updated_at) >= yesterday && new Date(c.updated_at) < today
      ),
    },
    {
      label: 'This week',
      items: conversations.filter(
        (c) => new Date(c.updated_at) >= weekAgo && new Date(c.updated_at) < yesterday
      ),
    },
    {
      label: 'Older',
      items: conversations.filter((c) => new Date(c.updated_at) < weekAgo),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <aside className="sidebar icon-rail">
      <div className="sidebar-inner">
        <div className="sidebar-rail-top">
          <div className="sidebar-logo">
            <Logo />
          </div>

          <button
            className="rail-icon-btn"
            onClick={onNew}
            aria-label="New Chat"
            title="New Chat"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </button>

          <div className="sidebar-flyout-trigger">
            <button
              className="rail-icon-btn"
              aria-label="Search and history"
              title="Search and history"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </button>

            <nav className="conversation-list flyout-panel">
              {groups.map((group) => (
                <div key={group.label} className="conv-group">
                  <span className="conv-group-label">{group.label}</span>
                  {group.items.map((conv) => (
                    <div
                      key={conv.id}
                      className={`conversation-item ${activeId === conv.id ? 'active' : ''}`}
                    >
                      {renamingId === conv.id ? (
                        <input
                          className="rename-input"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => commitRename(conv.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(conv.id);
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          autoFocus
                        />
                      ) : (
                        <button
                          className="conversation-title"
                          onClick={() => {
                            onSelect(conv.id);
                            setMenuId(null);
                          }}
                        >
                          <span className="conv-title-text">{conv.title}</span>
                          {conv.model && (
                            <span className="conv-model-badge">{conv.model.split(':')[0]}</span>
                          )}
                        </button>
                      )}

                      <button
                        className="conversation-menu-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuId(menuId === conv.id ? null : conv.id);
                        }}
                        aria-label="Conversation options"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                          <circle cx="12" cy="5" r="1.5" />
                          <circle cx="12" cy="12" r="1.5" />
                          <circle cx="12" cy="19" r="1.5" />
                        </svg>
                      </button>

                      {menuId === conv.id && (
                        <div className="conversation-menu">
                          <button
                            onClick={() => startRename(conv)}
                            className="conv-menu-item"
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z" />
                            </svg>
                            Rename
                          </button>
                          <button
                            className="conv-menu-item danger"
                            onClick={() => {
                              onDelete(conv.id);
                              setMenuId(null);
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14H6L5 6" />
                              <path d="M10 11v6M14 11v6" />
                              <path d="M9 6V4h6v2" />
                            </svg>
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}

              {conversations.length === 0 && (
                <div className="sidebar-empty">
                  <p>No conversations yet</p>
                </div>
              )}
            </nav>
          </div>
        </div>

        <div className="sidebar-rail-bottom">
          <button
            className="rail-icon-btn"
            onClick={onOpenSettings}
            aria-label="Settings"
            title="Settings"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>

          <div className="profile-avatar" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
          </div>
        </div>
      </div>
    </aside>
  );
}
