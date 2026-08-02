# Local Chat — Claude-Style Interface for Local Ollama Models

A self-hosted, fully offline chat app for local Ollama models. No cloud, no API keys, no data leaves your machine.

![platform](https://img.shields.io/badge/platform-Windows-lightgrey)
![license](https://img.shields.io/badge/license-MIT-green)

## Screenshots

![Landing page](./screenshots/landing-page.png)
![Chat view](./screenshots/chat-view.png)
![Token usage panel](./screenshots/token-usage.png)

## Features

- Claude/Gemini-style streaming chat UI, markdown + LaTeX rendering, collapsible thinking panel
- Persistent conversation history (SQLite)
- Instant model switching mid-conversation
- Auto load/unload — model loads into GPU on tab open, unloads on tab close (`keep_alive`)
- Auto-start at login (Windows Task Scheduler) — open the tab, nothing to run manually
- Per-model settings (temperature, max tokens, top-p/top-k), persisted
- Token usage analytics (per-model and per-conversation)
- Vision support for multimodal models, image upload

## Tech Stack

React + Vite + TypeScript · Node.js + Express + WebSocket · SQLite · Ollama (local REST API) · `react-markdown` + `remark-math`/`rehype-katex` · Recharts

## Architecture

```
[React SPA] <--WebSocket/REST--> [Node/Express backend] <--HTTP--> [Ollama :11434]
                                          |
                                    [SQLite: conversations.db]
```

Backend is the single source of truth — frontend never talks to Ollama directly.

## Prerequisites

- [Node.js](https://nodejs.org) (LTS)
- [Ollama](https://ollama.com) installed and running
- Windows (auto-start uses Task Scheduler; Mac/Linux works manually, needs your own `launchd`/`systemd` for auto-start)

## Setup

```bash
git clone <your-repo-url>
cd local-chat-app
cd frontend && npm install && cd ../backend && npm install
node server.js
```
Open `http://localhost:3000`.

**Enable auto-start (Windows, run PowerShell as Administrator):**
```powershell
.\setup-autostart.ps1
```
Remove it later with `.\teardown-autostart.ps1`.

## Choose a Model for Your Hardware

Check your GPU's VRAM first:
```powershell
nvidia-smi
```
Then pull models sized to fit:

| VRAM | Pull these | Notes |
|---|---|---|
| **4GB or less** | `gemma3:1b`, `gemma3:4b`, `qwen2.5-coder:3b` | 4b is tight — close other GPU apps for best speed |
| **6-8GB** | `gemma3:4b`, `qwen2.5-coder:7b`, `llama3.2:3b` | Comfortable headroom |
| **12GB+** | `qwen2.5-coder:14b`, larger Gemma/Qwen tiers | Room for longer context too |

```bash
ollama pull <model-name>
```

**Rule of thumb:** pick a model whose file size is meaningfully under your total VRAM (leave 1-1.5GB headroom for context). After pulling, verify it's running fully on GPU:
```bash
ollama ps
```
`100% GPU` = good. A CPU/GPU split (e.g. `40%/60%`) means the model is too large for your card and will run much slower — drop to a smaller size.

**By use case**, once installed, set as your default in-app:
- **Fast/simple chat** → smallest model that fits (e.g. `gemma3:1b`)
- **Reasoning/math/writing** → mid-size general model (e.g. `gemma3:4b`)
- **Coding** → a Coder-specific model (e.g. `qwen2.5-coder:3b`/`7b`) — check its license before commercial use (some sizes are research-only)

## Known Limitations

- Windows-only auto-start
- No web search / internet tool use — intentional, keeps the app fully offline
- Long conversations increase context sent to Ollama, which can slow generation on lower-VRAM GPUs

## License

MIT