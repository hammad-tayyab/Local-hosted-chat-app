import { Router } from 'express';
import db from '../db/db.js';

const router = Router();

/**
 * GET /api/usage
 * Returns cumulative token usage per local model, ordered by most tokens generated.
 */
router.get('/', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT
         model_name,
         total_tokens,
         total_requests,
         total_eval_duration_ns,
         last_used
       FROM model_usage
       ORDER BY total_tokens DESC`
    )
    .all();
  res.json(rows);
});

/**
 * DELETE /api/usage
 * Clears all usage statistics from the model_usage table.
 */
router.delete('/', (_req, res) => {
  db.prepare(`DELETE FROM model_usage`).run();
  res.json({ success: true });
});

export default router;
