import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageBubble } from './MessageBubble';
import { StatusIndicator } from './StatusIndicator';
import { ModelSwitcher } from './ModelSwitcher';
import type { Message, Status } from '../types';

interface Props {
  messages: Message[];
  status: Status;
  errorMessage?: string | null;
  onSend: (content: string, images?: string[]) => void;
  onStop: () => void;
  disabled?: boolean;
  selectedModel: string | null;
  onSelectModel: (model: string) => void;
}

export function ChatWindow({
  messages,
  status,
  errorMessage,
  onSend,
  onStop,
  disabled,
  selectedModel,
  onSelectModel,
}: Props) {
  const [input, setInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isStreaming = status === 'generating' || status === 'thinking';

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [input, adjustHeight]);

  /** Reads image files, stores raw base64 (WITHOUT data-URI prefix) */
  const processFiles = (files: FileList | File[]) => {
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (result) {
          // Strip the "data:image/...;base64," prefix — only store raw base64
          const base64 = result.includes(';base64,')
            ? result.split(';base64,')[1]
            : result;
          setImages((prev) => [...prev, base64]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (e.clipboardData.files && e.clipboardData.files.length > 0) {
      const imageFiles = Array.from(e.clipboardData.files).filter((f) =>
        f.type.startsWith('image/')
      );
      if (imageFiles.length > 0) {
        processFiles(imageFiles);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = () => {
    const trimmed = input.trim();
    if ((!trimmed && images.length === 0) || disabled || isStreaming) return;
    // images are already raw base64 — pass directly
    onSend(trimmed, images.length > 0 ? images : undefined);
    setInput('');
    setImages([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const canSend = (input.trim().length > 0 || images.length > 0) && !disabled;
  const isEmpty = messages.length === 0 && !isStreaming;

  const inputArea = (
    <div className="input-area">
      <div className="input-card">
        {images.length > 0 && (
          <div className="image-previews-bar">
            {images.map((img, idx) => (
              <div key={idx} className="image-preview-thumb">
                <img
                  src={`data:image/png;base64,${img}`}
                  alt={`Attachment ${idx + 1}`}
                />
                <button
                  type="button"
                  className="remove-image-btn"
                  onClick={() => removeImage(idx)}
                  title="Remove image"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="input-row">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            multiple
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="input-icon-btn attach-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || isStreaming}
            title="Attach image (or paste/drag)"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>

          <textarea
            ref={textareaRef}
            className="chat-input"
            placeholder="Message… (Shift+Enter for new line)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            rows={1}
            disabled={disabled}
          />

          <ModelSwitcher
            selectedModel={selectedModel}
            onSelect={onSelectModel}
            variant="inline"
          />

          {isStreaming ? (
            <button className="send-btn stop" onClick={onStop} title="Stop generation">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <rect x="4" y="4" width="16" height="16" rx="2" />
              </svg>
            </button>
          ) : (
            <button
              className="send-btn"
              onClick={handleSend}
              disabled={!canSend}
              title="Send message"
              aria-label="Send message"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <path d="m13 6 6 6-6 6" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {!isEmpty && (
        <p className="input-hint">
          Enter to send · Shift+Enter for new line · Paste or drag images
        </p>
      )}
    </div>
  );

  return (
    <div
      className={`chat-window ${isDragging ? 'drag-over' : ''} ${isEmpty ? 'is-empty' : 'has-messages'}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="drag-overlay">
          <div className="drag-overlay-card">
            <span className="drag-icon">📎</span>
            <span>Drop images here to attach</span>
          </div>
        </div>
      )}

      {isEmpty && <div className="empty-state-glow" aria-hidden="true" />}

      <div className="messages-area">
        {isEmpty && (
          <div className="empty-state">
            <h2>What can I help you with?</h2>
            <p>
              {selectedModel
                ? `Using ${selectedModel} — start typing or attach an image`
                : 'Select a model below to get started'}
            </p>
          </div>
        )}

        {errorMessage && (
          <div className="error-banner" role="alert">
            <div className="error-banner-icon">⚠</div>
            <div>
              <div className="error-banner-title">Request failed</div>
              <div className="error-banner-message">{errorMessage}</div>
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <MessageBubble
            key={msg.id || i}
            message={msg}
            streaming={isStreaming && i === messages.length - 1 && msg.role === 'assistant'}
          />
        ))}

        {isStreaming && (
          <div className="status-in-messages">
            <StatusIndicator status={status} />
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {inputArea}
    </div>
  );
}
