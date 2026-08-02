import { Router } from 'express';
import { randomUUID } from 'crypto';
import db from '../db/db.js';

const router = Router();

router.get('/', (_req, res) => {
  const conversations = db
    .prepare(
      `SELECT id, title, model, created_at, updated_at
       FROM conversations
       ORDER BY updated_at DESC`
    )
    .all();
  res.json(conversations);
});

router.post('/', (req, res) => {
  const { title = 'New Chat', model = null } = req.body;
  const id = randomUUID();
  db.prepare(
    `INSERT INTO conversations (id, title, model) VALUES (?, ?, ?)`
  ).run(id, title, model);
  const conversation = db
    .prepare(`SELECT * FROM conversations WHERE id = ?`)
    .get(id);
  res.status(201).json(conversation);
});

router.get('/:id', (req, res) => {
  const conversation = db
    .prepare(`SELECT * FROM conversations WHERE id = ?`)
    .get(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Not found' });
  res.json(conversation);
});

router.patch('/:id', (req, res) => {
  const { title, model } = req.body;
  const existing = db
    .prepare(`SELECT * FROM conversations WHERE id = ?`)
    .get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  if (title !== undefined) {
    db.prepare(
      `UPDATE conversations SET title = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(title, req.params.id);
  }
  if (model !== undefined) {
    db.prepare(
      `UPDATE conversations SET model = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(model, req.params.id);
  }

  const conversation = db
    .prepare(`SELECT * FROM conversations WHERE id = ?`)
    .get(req.params.id);
  res.json(conversation);
});

router.delete('/:id', (req, res) => {
  const existing = db
    .prepare(`SELECT * FROM conversations WHERE id = ?`)
    .get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });

  db.prepare(`DELETE FROM messages WHERE conversation_id = ?`).run(req.params.id);
  db.prepare(`DELETE FROM conversations WHERE id = ?`).run(req.params.id);
  res.status(204).end();
});

router.get('/:id/messages', (req, res) => {
  const conversation = db
    .prepare(`SELECT * FROM conversations WHERE id = ?`)
    .get(req.params.id);
  if (!conversation) return res.status(404).json({ error: 'Not found' });

  const messages = db
    .prepare(
      `SELECT id, role, content, thinking, images, created_at
       FROM messages
       WHERE conversation_id = ?
       ORDER BY created_at ASC`
    )
    .all(req.params.id)
    .map((m) => ({
      ...m,
      images: m.images ? JSON.parse(m.images) : undefined,
    }));
  res.json(messages);
});

/**
 * GET /api/conversations/:id/stats
 * Returns token usage statistics for a specific conversation.
 * Note: Since we don't store per-message token usage, this returns message count and model info.
 */
router.get('/:id/stats', (req, res) => {
  const { id } = req.params;
  
  const conversation = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(id);
  if (!conversation) return res.status(404).json({ error: 'Not found' });
  
  const messageCount = db.prepare(`
    SELECT COUNT(*) as count
    FROM messages 
    WHERE conversation_id = ?
  `).get(id);
  
  // Get assistant message count (for estimation)
  const assistantCount = db.prepare(`
    SELECT COUNT(*) as count
    FROM messages 
    WHERE conversation_id = ? AND role = 'assistant'
  `).get(id);
  
  // Get average tokens per request for this model to estimate conversation tokens
  let estimatedTokens = 0;
  if (conversation.model && assistantCount.count > 0) {
    const modelStats = db.prepare(`
      SELECT total_tokens, total_requests
      FROM model_usage
      WHERE model_name = ?
    `).get(conversation.model);
    if (modelStats && modelStats.total_requests > 0) {
      const avgTokensPerRequest = modelStats.total_tokens / modelStats.total_requests;
      estimatedTokens = Math.round(avgTokensPerRequest * assistantCount.count);
    }
  }
  
  res.json({
    total_tokens: estimatedTokens,
    message_count: messageCount.count || 0,
    models_used: conversation.model || null,
    assistant_message_count: assistantCount.count || 0,
  });
});

export default router;
