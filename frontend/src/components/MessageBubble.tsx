import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { ThinkingPanel } from './ThinkingPanel';
import type { Message, OllamaStats } from '../types';

interface Props {
  message: Message;
  streaming?: boolean;
}

function ns(n: number | null | undefined): string {
  if (n == null) return '—';
  if (n < 1_000) return `${n} ns`;
  if (n < 1_000_000) return `${(n / 1_000).toFixed(1)} µs`;
  if (n < 1_000_000_000) return `${(n / 1_000_000).toFixed(1)} ms`;
  return `${(n / 1_000_000_000).toFixed(2)} s`;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="code-block-wrapper">
      <div className="code-block-header">
        <span className="code-lang">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ opacity: 0.6 }}>
            <polyline points="16 18 22 12 16 6" />
            <polyline points="8 6 2 12 8 18" />
          </svg>
          {language || 'code'}
        </span>
        <button className="copy-code-btn" onClick={handleCopy}>
          {copied ? (
            <>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Copied
            </>
          ) : (
            <>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              Copy
            </>
          )}
        </button>
      </div>
      <SyntaxHighlighter
        style={oneDark}
        language={language}
        PreTag="div"
        customStyle={{ margin: 0, borderRadius: '0 0 12px 12px', fontSize: '13px' }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

function StatsPanel({ stats }: { stats: OllamaStats }) {
  const tokPerSec =
    stats.eval_count != null && stats.eval_duration
      ? (stats.eval_count / (stats.eval_duration / 1e9)).toFixed(1)
      : null;

  const rows: [string, string][] = [
    ['🚀 Tokens / sec', tokPerSec ? `${tokPerSec} tok/s` : '—'],
    ['📝 Generated', stats.eval_count?.toLocaleString() ?? '—'],
    ['💬 Prompt tokens', stats.prompt_eval_count?.toLocaleString() ?? '—'],
    [
      '📊 Total tokens',
      stats.eval_count != null && stats.prompt_eval_count != null
        ? (stats.eval_count + stats.prompt_eval_count).toLocaleString()
        : '—',
    ],
    ['⏱ Total time', ns(stats.total_duration)],
    ['🔄 Model load', ns(stats.load_duration)],
    ['📥 Prompt eval', ns(stats.prompt_eval_duration)],
    ['📤 Generation', ns(stats.eval_duration)],
  ];

  return (
    <div className="stats-panel">
      <table className="stats-table">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <td className="stats-label">{label}</td>
              <td className="stats-value">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MessageBubble({ message, streaming }: Props) {
  const isUser = message.role === 'user';
  const [showStats, setShowStats] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCopyMessage = () => {
    if (!message.content) return;
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`message-row ${isUser ? 'user' : 'assistant'}`}>
      {lightboxImg && (
        <div className="lightbox-overlay" onClick={() => setLightboxImg(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImg} alt="Enlarged preview" />
            <button className="lightbox-close-btn" onClick={() => setLightboxImg(null)}>
              ✕
            </button>
          </div>
        </div>
      )}

      <div className={`message-bubble ${isUser ? 'user' : 'assistant'}`}>
        {!isUser && message.thinking && (
          <ThinkingPanel thinking={message.thinking} />
        )}

        {message.images && message.images.length > 0 && (
          <div className="message-images-grid">
            {message.images.map((img, idx) => {
              const src = img.startsWith('data:') ? img : `data:image/png;base64,${img}`;
              return (
                <img
                  key={idx}
                  src={src}
                  alt={`Attachment ${idx + 1}`}
                  className="message-image-thumb"
                  onClick={() => setLightboxImg(src)}
                />
              );
            })}
          </div>
        )}

        {isUser ? (
          /* Bug fix: whitespace-pre-wrap via CSS class preserves newlines */
          <p className="user-message-text">{message.content}</p>
        ) : (
          <div className="assistant-markdown">
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex]}
              components={{
                code({ className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className || '');
                  const codeStr = String(children).replace(/\n$/, '');
                  if (match) {
                    return <CodeBlock language={match[1]} code={codeStr} />;
                  }
                  return (
                    <code className={`inline-code ${className ?? ''}`} {...props}>
                      {children}
                    </code>
                  );
                },
                h1: ({ children }) => <h1 className="md-h1">{children}</h1>,
                h2: ({ children }) => <h2 className="md-h2">{children}</h2>,
                h3: ({ children }) => <h3 className="md-h3">{children}</h3>,
                a: ({ href, children }) => (
                  <a
                    href={href}
                    className="md-link"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {children}
                  </a>
                ),
                p: ({ children }) => <p className="md-p">{children}</p>,
                ul: ({ children }) => <ul className="md-ul">{children}</ul>,
                ol: ({ children }) => <ol className="md-ol">{children}</ol>,
                li: ({ children }) => <li className="md-li">{children}</li>,
                blockquote: ({ children }) => (
                  <blockquote className="md-blockquote">{children}</blockquote>
                ),
              }}
            >
              {message.content || (streaming ? '▍' : '')}
            </ReactMarkdown>
          </div>
        )}

        {!isUser && (message.duration != null || message.stats) && (
          <div className="message-footer">
            {message.duration != null && (
              <span className="message-duration">{message.duration}s</span>
            )}
          </div>
        )}

        {showStats && message.stats && <StatsPanel stats={message.stats} />}

        {!isUser && !streaming && message.content && (
          <div className="message-actions">
            <button className="msg-action-btn" title="Good response" aria-label="Good response">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M7 10v12" />
                <path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" />
              </svg>
            </button>
            <button className="msg-action-btn" title="Bad response" aria-label="Bad response">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M17 14V2" />
                <path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" />
              </svg>
            </button>
            <button className="msg-action-btn" title="Regenerate" aria-label="Regenerate">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
              </svg>
            </button>
            <button
              className="msg-action-btn"
              title={copied ? 'Copied' : 'Copy'}
              aria-label="Copy"
              onClick={handleCopyMessage}
            >
              {copied ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              )}
            </button>
            {message.stats && (
              <button
                className={`msg-action-btn ${showStats ? 'active' : ''}`}
                title="Model performance metrics"
                aria-label="More"
                onClick={() => setShowStats((v) => !v)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <circle cx="12" cy="5" r="1.5" />
                  <circle cx="12" cy="12" r="1.5" />
                  <circle cx="12" cy="19" r="1.5" />
                </svg>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
