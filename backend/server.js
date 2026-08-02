import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { randomUUID, randomBytes } from 'crypto';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import db from './db/db.js';
import conversationsRouter from './routes/conversations.js';
import modelsRouter from './routes/models.js';
import usageRouter from './routes/usage.js';
import modelSettingsRouter from './routes/modelSettings.js';
import appSettingsRouter from './routes/appSettings.js';
import {
  loadModel,
  unloadModel,
  streamChat,
  isModelLoaded,
} from './services/ollama.js';
import { ThinkingParser } from './services/thinkingParser.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
const GRACE_PERIOD_MS = 3000;

const app = express();
app.use(express.json());

app.use('/api/conversations', conversationsRouter);
app.use('/api/models', modelsRouter);
app.use('/api/usage', usageRouter);
app.use('/api/model-settings', modelSettingsRouter);
app.use('/api/app-settings', appSettingsRouter);

const frontendDist = join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(join(frontendDist, 'index.html'), (err) => {
    if (err) next();
  });
});

const server = createServer(app);
const wss = new WebSocketServer({ server });

const clients = new Map();
const pendingUnloads = new Map();

function send(ws, data) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function cancelPendingUnload(model) {
  const timer = pendingUnloads.get(model);
  if (timer) {
    clearTimeout(timer);
    pendingUnloads.delete(model);
  }
}

function scheduleUnload(model) {
  cancelPendingUnload(model);
  const timer = setTimeout(async () => {
    pendingUnloads.delete(model);
    try {
      const stillConnected = [...clients.values()].some(
        (c) => c.model === model
      );
      if (!stillConnected) {
        await unloadModel(model);
      }
    } catch (err) {
      console.error('Unload error:', err.message);
    }
  }, GRACE_PERIOD_MS);
  pendingUnloads.set(model, timer);
}

wss.on('connection', (ws) => {
  const clientId = randomUUID();
  clients.set(ws, { id: clientId, model: null, abortController: null });

  ws.on('message', async (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      send(ws, { type: 'error', message: 'Invalid JSON' });
      return;
    }

    const client = clients.get(ws);

    switch (msg.type) {
      case 'set_model': {
        const { model } = msg;
        if (client.model && client.model !== model) {
          scheduleUnload(client.model);
        }
        client.model = model;
        cancelPendingUnload(model);
        send(ws, { type: 'status', status: 'thinking' });
        try {
          await loadModel(model);
          send(ws, { type: 'status', status: 'idle' });
          send(ws, { type: 'model_loaded', model });
        } catch (err) {
          send(ws, { type: 'error', message: err.message });
          send(ws, { type: 'status', status: 'idle' });
        }
        break;
      }

      case 'chat': {
        const { conversationId, content, model, images } = msg;
        if (!model || (!content && (!images || !images.length))) {
          send(ws, { type: 'error', message: 'model and content/images required' });
          return;
        }

        if (client.model && client.model !== model) {
          scheduleUnload(client.model);
        }
        client.model = model;
        cancelPendingUnload(model);

        if (client.abortController) {
          client.abortController.abort();
        }
        const abortController = new AbortController();
        client.abortController = abortController;
        client.abortReason = null;

        const userMsgId = randomUUID();
        const imagesJson = images && images.length ? JSON.stringify(images) : null;
        db.prepare(
          `INSERT INTO messages (id, conversation_id, role, content, images) VALUES (?, ?, 'user', ?, ?)`
        ).run(userMsgId, conversationId, content || '', imagesJson);

        const conv = db
          .prepare(`SELECT * FROM conversations WHERE id = ?`)
          .get(conversationId);

        if (conv && conv.title === 'New Chat') {
          const promptText = content || (images && images.length ? '[Image attached]' : 'New Chat');
          const title =
            promptText.length > 50 ? promptText.slice(0, 50) + '…' : promptText;
          db.prepare(
            `UPDATE conversations SET title = ?, model = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
          ).run(title, model, conversationId);
        } else if (conv) {
          db.prepare(
            `UPDATE conversations SET model = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
          ).run(model, conversationId);
        }

        const history = db
          .prepare(
            `SELECT role, content, images FROM messages WHERE conversation_id = ? ORDER BY created_at ASC`
          )
          .all(conversationId)
          .map((m) => {
            const item = { role: m.role, content: m.content || '' };
            if (m.images) {
              try {
                const parsed = JSON.parse(m.images);
                if (Array.isArray(parsed) && parsed.length > 0) {
                  item.images = parsed.map((img) =>
                    img.includes(';base64,') ? img.split(';base64,')[1] : img
                  );
                }
              } catch {}
            }
            return item;
          });

        send(ws, { type: 'status', status: 'thinking' });

        try {
          await loadModel(model);

          send(ws, { type: 'status', status: 'generating' });

          const parser = new ThinkingParser();
          const assistantMsgId = randomUUID();
          let rawStats = null;

          for await (const chunk of streamChat(
            model,
            history,
            abortController.signal
          )) {
            if (chunk.stats) {
              rawStats = chunk.stats;
              continue;
            }
            parser.feed(chunk.content);
            const partial = parser.getPartial();
            send(ws, {
              type: 'token',
              content: partial.content,
              thinking: partial.thinking,
            });
          }

          const final = parser.finish();

          db.prepare(
            `INSERT INTO messages (id, conversation_id, role, content, thinking) VALUES (?, ?, 'assistant', ?, ?)`
          ).run(
            assistantMsgId,
            conversationId,
            final.content,
            final.thinking
          );

          // Upsert token usage for this model
          if (rawStats?.eval_count != null) {
            const evalDurationNs = rawStats.eval_duration ?? 0;
            console.log(`[Usage] Model: ${model}, eval_count: ${rawStats.eval_count}, eval_duration_ns: ${evalDurationNs}`);
            db.prepare(`
              INSERT INTO model_usage (model_name, total_tokens, total_requests, total_eval_duration_ns, last_used)
              VALUES (?, ?, 1, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(model_name) DO UPDATE SET
                total_tokens = total_tokens + excluded.total_tokens,
                total_requests = total_requests + 1,
                total_eval_duration_ns = total_eval_duration_ns + excluded.total_eval_duration_ns,
                last_used = CURRENT_TIMESTAMP
            `).run(
              model,
              rawStats.eval_count,
              evalDurationNs,
            );
          }

          send(ws, {
            type: 'done',
            messageId: assistantMsgId,
            content: final.content,
            thinking: final.thinking,
            stats: rawStats,
          });

          send(ws, { type: 'status', status: 'idle' });
        } catch (err) {
          if (err.name === 'AbortError' && client.abortReason === 'stop') {
            send(ws, { type: 'status', status: 'idle' });
          } else {
            const message = err.message || 'The model did not respond in time. It may be overloaded or stuck — try again or check that Ollama is running.';
            send(ws, { type: 'error', message });
            send(ws, { type: 'status', status: 'idle' });
          }
        } finally {
          if (client.abortController === abortController) {
            client.abortController = null;
          }
        }
        break;
      }

      case 'stop': {
        client.abortReason = 'stop';
        if (client.abortController) {
          client.abortController.abort();
          client.abortController = null;
        }
        send(ws, { type: 'status', status: 'idle' });
        break;
      }

      default:
        send(ws, { type: 'error', message: `Unknown type: ${msg.type}` });
    }
  });

  ws.on('close', () => {
    const client = clients.get(ws);
    if (client?.abortController) {
      client.abortController.abort();
    }
    if (client?.model) {
      scheduleUnload(client.model);
    }
    clients.delete(ws);
  });
});

server.listen(PORT, () => {
  console.log(`Local Chat backend running on http://localhost:${PORT}`);
});
