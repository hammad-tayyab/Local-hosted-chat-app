import { useCallback, useEffect, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { ChatWindow } from './components/ChatWindow';
import { SettingsDrawer } from './components/SettingsDrawer';
import { useWebSocket } from './hooks/useWebSocket';
import { useConversations } from './hooks/useConversations';
import { getMessageFontSizeValue, type MessageFontSizeOption } from './utils/messageFontSize';
import type { Message, Status, WsMessage } from './types';

function App() {
  const {
    conversations,
    activeId,
    messages,
    loading,
    setMessages,
    createConversation,
    selectConversation,
    deleteConversation,
    renameConversation,
    updateConversationModel,
    refreshConversations,
  } = useConversations();

  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [streamingMsgId] = useState(() => 'streaming');
  const startTimeRef = useRef<number | null>(null);

  // UI state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    // Theme preference is fine to keep in localStorage (not conversation data)
    return (localStorage.getItem('theme') as 'dark' | 'light') || 'dark';
  });
  const [messageFontSize, setMessageFontSize] = useState<MessageFontSizeOption>('medium');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  useEffect(() => {
    let cancelled = false;

    fetch('/api/app-settings/message-font-size')
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data?.value) {
          setMessageFontSize(data.value as MessageFontSizeOption);
        }
      })
      .catch(() => {
        // Keep the default if the backend is unavailable.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty('--message-font-size', getMessageFontSizeValue(messageFontSize));

    fetch('/api/app-settings/message-font-size', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: messageFontSize }),
    }).catch(() => {
      // Ignore persistence failures so the UI still works locally.
    });
  }, [messageFontSize]);

  const handleWsMessage = useCallback(
    (msg: WsMessage) => {
      switch (msg.type) {
        case 'status':
          if (msg.status) {
            setStatus(msg.status);
            if (msg.status === 'thinking' || msg.status === 'generating') {
              setErrorMessage(null);
            }
          }
          break;
        case 'token':
          setErrorMessage(null);
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.id === streamingMsgId) {
              return [
                ...prev.slice(0, -1),
                {
                  ...last,
                  content: msg.content || '',
                  thinking: msg.thinking ?? last.thinking,
                },
              ];
            }
            return [
              ...prev,
              {
                id: streamingMsgId,
                role: 'assistant' as const,
                content: msg.content || '',
                thinking: msg.thinking,
              },
            ];
          });
          break;
        case 'done':
          setErrorMessage(null);
          setMessages((prev) => {
            const filtered = prev.filter((m) => m.id !== streamingMsgId);
            const duration =
              startTimeRef.current != null
                ? Math.round((Date.now() - startTimeRef.current) / 100) / 10
                : null;
            startTimeRef.current = null;
            return [
              ...filtered,
              {
                id: msg.messageId || crypto.randomUUID(),
                role: 'assistant' as const,
                content: msg.content || '',
                thinking: msg.thinking,
                duration,
                stats: msg.stats ?? null,
              },
            ];
          });
          refreshConversations();
          // Dispatch custom event to refresh usage data
          window.dispatchEvent(new CustomEvent('usage-refresh'));
          break;
        case 'error':
          console.error('WS error:', msg.message);
          setErrorMessage(msg.message || 'The request failed. Please try again.');
          setStatus('idle');
          setMessages((prev) => prev.filter((m) => m.id !== streamingMsgId));
          startTimeRef.current = null;
          break;
      }
    },
    [setMessages, streamingMsgId, refreshConversations]
  );

  const { send, connected } = useWebSocket(handleWsMessage);

  useEffect(() => {
    if (selectedModel && connected) {
      send({ type: 'set_model', model: selectedModel });
    }
  }, [selectedModel, connected, send]);

  const activeConversation = conversations.find((c) => c.id === activeId);

  useEffect(() => {
    if (activeConversation?.model && !selectedModel) {
      setSelectedModel(activeConversation.model);
    }
  }, [activeConversation, selectedModel]);

  const handleNewChat = async () => {
    await createConversation(selectedModel);
  };

  const handleSelectModel = async (model: string) => {
    setSelectedModel(model);
    if (activeId) {
      await updateConversationModel(activeId, model);
    }
    send({ type: 'set_model', model });
  };

  const handleSend = async (content: string, images?: string[]) => {
    if (!selectedModel) return;

    let convId = activeId;
    if (!convId) {
      const conv = await createConversation(selectedModel);
      convId = conv.id;
    }

    setErrorMessage(null);

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      images,
    };
    setMessages((prev) => [...prev, userMsg]);
    startTimeRef.current = Date.now();

    send({
      type: 'chat',
      conversationId: convId,
      content,
      model: selectedModel,
      images,
    });
  };

  const handleStop = () => {
    send({ type: 'stop' });
    setStatus('idle');
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <span>Loading…</span>
      </div>
    );
  }

  const hasMessages = messages.length > 0;

  return (
    <div className={`app ${hasMessages ? 'has-messages' : 'is-empty'}`}>
      {hasMessages && (
        <header className="top-bar">
          <div className="top-bar-right">
            <button
              className="icon-btn"
              aria-label="More options"
              title="More options"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="5" r="1.5" />
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="12" cy="19" r="1.5" />
              </svg>
            </button>
          </div>
        </header>
      )}

      <div className="main-layout">
        <Sidebar
          conversations={conversations}
          activeId={activeId}
          onSelect={selectConversation}
          onNew={handleNewChat}
          onDelete={deleteConversation}
          onRename={renameConversation}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <ChatWindow
          messages={messages}
          status={status}
          errorMessage={errorMessage}
          onSend={handleSend}
          onStop={handleStop}
          disabled={!selectedModel}
          selectedModel={selectedModel}
          onSelectModel={handleSelectModel}
        />
      </div>

      <SettingsDrawer
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
        messageFontSize={messageFontSize}
        onChangeMessageFontSize={setMessageFontSize}
      />
    </div>
  );
}

export default App;
