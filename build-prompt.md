# Build Prompt: Local Ollama Chat App (Claude-like Interface)

Copy everything below into Cursor / Antigravity as the initial project instruction.

---

## Project Overview

Build a full-stack local web application that provides a Claude.ai-style chat interface for locally-installed Ollama models. It must run entirely on the user's own laptop (Windows), with the Node backend auto-starting at login and the Ollama model auto-loading/unloading based on whether the browser tab is open — no manual `ollama run` needed.

## Tech Stack

- **Frontend**: React + Vite + TypeScript, plain CSS (no Tailwind unless you prefer it — keep it simple and hand-styled to match Claude's aesthetic: clean, minimal, warm off-white background, rounded message bubbles, sidebar for chat history).
- **Backend**: Node.js + Express + `ws` (WebSocket library).
- **Database**: SQLite via `better-sqlite3` (single file DB, no server needed).
- **Model runtime**: Ollama, accessed via its local REST API at `http://localhost:11434`.
- **Process management**: Windows Task Scheduler entry to auto-launch the backend at user login (write a `setup-autostart.ps1` script that does this, don't rely on the user setting it up manually).

## Architecture

```
[Browser: React SPA] <--WebSocket + REST--> [Node/Express backend] <--HTTP--> [Ollama local API :11434]
                                                     |
                                                [SQLite: conversations.db]
```

Backend is the single source of truth. Frontend never talks to Ollama directly.

## Core Feature Requirements

### 1. Chat Interface (Claude-like)
- Central chat column, message bubbles (user right-aligned/darker, assistant left-aligned/lighter).
- Streaming responses token-by-token (use Ollama's `stream: true` and pipe over WebSocket).
- Markdown rendering for assistant responses (code blocks with syntax highlighting — use `react-markdown` + `react-syntax-highlighter`).
- Input box fixed at bottom, auto-resizing textarea, Enter to send / Shift+Enter for newline.
- Stop-generation button while streaming.

### 2. Conversation History (persistent, local)
- Left sidebar listing past conversations (title = first user message, truncated).
- Click to load a past conversation into the main view.
- New chat button.
- Delete/rename conversation options.
- SQLite schema:
  ```sql
  CREATE TABLE conversations (
    id TEXT PRIMARY KEY,
    title TEXT,
    model TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT REFERENCES conversations(id),
    role TEXT CHECK(role IN ('user','assistant')),
    content TEXT,
    thinking TEXT,       -- extracted <think> content, nullable
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  ```
- All CRUD via REST endpoints (`/api/conversations`, `/api/conversations/:id/messages`), frontend fetches on load.

### 3. Live Status Indicator ("what it's doing")
- Small animated status line above the input or near the last message: states like `Thinking...`, `Generating...`, `Idle`.
- Driven by backend events sent over the WebSocket (`status: "thinking" | "generating" | "idle"`).
- Reserve a `browsing` status for a future web-search tool integration — build the UI slot for it now (icon + label), but the actual web search tool-calling logic is out of scope for v1 (stub it, don't implement).

### 4. "Show Thinking" Toggle
- For reasoning models (e.g. `deepseek-r1`) that emit `<think>...</think>` in their raw output:
  - Backend parses out the `<think>` block from the stream and sends it as a separate `thinking` field distinct from the visible `content` field.
  - Frontend renders it as a collapsible panel above the final answer, collapsed by default, with a toggle labeled "Show thinking" — same interaction pattern as Claude's extended thinking UI.
  - If the selected model doesn't emit `<think>` tags, hide the toggle entirely for that message.

### 5. Model Switcher
- Dropdown/button group in the top bar showing all locally installed models.
- Backend endpoint `GET /api/models` calls `GET http://localhost:11434/api/tags` and returns the list.
- Selecting a model sets it for the current conversation (stored in the `conversations.model` column) and all subsequent messages in that chat use it.
- Show currently active/loaded model with a small "active" dot indicator (query `/api/ps` equivalent — Ollama's `/api/ps` endpoint shows currently loaded models).

### 6. Branding
- Simple custom logo (SVG, abstract geometric mark — not a copy of Claude's or any existing brand's logo) in the top-left, plus an app name (placeholder: "Local Chat" — user will rename later).
- Favicon generated from the same SVG.

### 7. Auto Start / Auto Stop Model Loading (the key requirement)
This is the most important non-standard part — implement carefully:

- **On WebSocket connect** (i.e., when the user opens the tab): backend sends a lightweight request to Ollama for the selected model with `"keep_alive": -1` (or a long duration) so it loads into memory and stays loaded while the tab is active. Use a trivial payload (e.g. an empty/near-empty prompt with `stream:false`) purely to trigger load if the model isn't already resident — do not do this if it's already loaded (check `/api/ps` first).
- **On WebSocket disconnect** (tab closed or navigated away): backend immediately sends a request to Ollama with `"keep_alive": 0` for the currently loaded model, which forces Ollama to unload it from memory right away.
- **Debounce**: if the user briefly refreshes the page (disconnect immediately followed by reconnect within ~3 seconds), don't unload/reload — track a short grace period in the backend before actually issuing the unload command.
- The Node backend process itself should stay running persistently in the background (near-zero idle resource cost) — only the LLM's memory footprint should be gated by tab open/close. Do not attempt to start/stop the Ollama service itself (`ollama serve`) — assume it's already running as a background service; we only control model load/unload via `keep_alive`.

### 8. Auto-Start Backend at Login
- Provide a PowerShell script `setup-autostart.ps1` that:
  - Registers a Windows Task Scheduler task to run `node server.js` (or the built backend) at user logon, hidden/no window.
  - Include a `teardown-autostart.ps1` to unregister it if the user wants to remove it later.
- Document in the README that the user runs `setup-autostart.ps1` once, and after that, opening the browser tab (e.g. `http://localhost:3000`) is the only action ever needed.

## File Structure

```
/local-chat-app
  /backend
    server.js
    /db
      schema.sql
      db.js
    /routes
      conversations.js
      models.js
    /services
      ollama.js         // handles keep_alive load/unload logic, streaming
      thinkingParser.js  // extracts <think> blocks from stream
    package.json
  /frontend
    /src
      /components
        Sidebar.tsx
        ChatWindow.tsx
        MessageBubble.tsx
        ThinkingPanel.tsx
        ModelSwitcher.tsx
        StatusIndicator.tsx
        Logo.tsx
      /hooks
        useWebSocket.ts
        useConversations.ts
      App.tsx
      main.tsx
    package.json
    vite.config.ts
  setup-autostart.ps1
  teardown-autostart.ps1
  README.md
```

## Non-Goals for V1 (explicitly skip these — do not build)
- Actual web search / browsing tool execution (UI status slot only, no backend logic).
- Multi-user auth/accounts — this is single-user, local only.
- Cloud deployment / public hosting.
- Mobile responsiveness beyond basic usability.

## Deliverable
A working local app where:
1. Running `setup-autostart.ps1` once registers the backend to launch at login.
2. Opening `http://localhost:3000` in a browser immediately shows a Claude-like chat UI.
3. Selecting a model and sending a message causes that model to load into memory (visible via `ollama ps` in a terminal) and stream a response back with live status updates.
4. Conversation is saved and reappears in the sidebar on reload.
5. Closing the tab causes the model to unload from memory within a few seconds (verify via `ollama ps` showing empty).
6. Reopening the tab reloads the model automatically on the next message — no manual commands ever required.

Build this incrementally: backend + DB + Ollama service layer first and test with `curl`/Postman, then build the frontend against the working API.
