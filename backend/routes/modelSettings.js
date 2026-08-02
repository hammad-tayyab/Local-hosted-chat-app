import { Router } from 'express';
import {
  getAllModelSettings,
  getModelSettings,
  saveModelSettings,
  resetModelSettings,
} from '../services/modelSettings.js';

const router = Router();

router.get('/', (_req, res) => {
  try {
    res.json(getAllModelSettings());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:model', (req, res) => {
  try {
    const model = req.params.model;
    console.log('[model-settings] GET', model);
    res.json(getModelSettings(model));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:model', (req, res) => {
  try {
    const model = req.params.model;
    console.log('[model-settings] PUT', model, req.body);
    const saved = saveModelSettings(model, req.body || {});
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:model', (req, res) => {
  try {
    const model = req.params.model;
    console.log('[model-settings] DELETE', model);
    res.json(resetModelSettings(model));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
