import db from '../db/db.js';

export const DEFAULT_MODEL_SETTINGS = Object.freeze({
  temperature: 0.7,
  num_predict: 500,
  top_p: 0.95,
  top_k: 40,
});

function clampNumber(value, min, max) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return min;
  return Math.min(max, Math.max(min, parsed));
}

function clampInteger(value, min, max) {
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed)) return min;
  return Math.min(max, Math.max(min, parsed));
}

function normalizeSettings(raw = {}) {
  return {
    temperature: clampNumber(raw.temperature ?? DEFAULT_MODEL_SETTINGS.temperature, 0, 1.5),
    num_predict: clampInteger(raw.num_predict ?? DEFAULT_MODEL_SETTINGS.num_predict, 50, 2000),
    top_p: clampNumber(raw.top_p ?? DEFAULT_MODEL_SETTINGS.top_p, 0, 1),
    top_k: clampInteger(raw.top_k ?? DEFAULT_MODEL_SETTINGS.top_k, 1, 100),
  };
}

export function getDefaultModelSettings() {
  return { ...DEFAULT_MODEL_SETTINGS };
}

export function getModelSettings(model) {
  const row = db
    .prepare('SELECT model_name, temperature, num_predict, top_p, top_k FROM model_settings WHERE model_name = ?')
    .get(model);

  if (!row) {
    return { model_name: model, ...getDefaultModelSettings() };
  }

  return {
    model_name: row.model_name,
    ...normalizeSettings(row),
  };
}

export function getAllModelSettings() {
  const rows = db
    .prepare(
      'SELECT model_name, temperature, num_predict, top_p, top_k FROM model_settings ORDER BY model_name'
    )
    .all();

  return rows.map((row) => ({
    model_name: row.model_name,
    ...normalizeSettings(row),
  }));
}

export function saveModelSettings(model, incoming = {}) {
  const normalized = normalizeSettings(incoming);

  db.prepare(`
    INSERT INTO model_settings (model_name, temperature, num_predict, top_p, top_k, updated_at)
    VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(model_name) DO UPDATE SET
      temperature = excluded.temperature,
      num_predict = excluded.num_predict,
      top_p = excluded.top_p,
      top_k = excluded.top_k,
      updated_at = CURRENT_TIMESTAMP
  `).run(model, normalized.temperature, normalized.num_predict, normalized.top_p, normalized.top_k);

  return getModelSettings(model);
}

export function resetModelSettings(model) {
  db.prepare('DELETE FROM model_settings WHERE model_name = ?').run(model);
  return getModelSettings(model);
}

export function getOptionsForModel(model) {
  const settings = getModelSettings(model);
  return {
    temperature: settings.temperature,
    num_predict: settings.num_predict,
    top_p: settings.top_p,
    top_k: settings.top_k,
  };
}
