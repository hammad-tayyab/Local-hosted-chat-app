import { Router } from 'express';
import { getAppSetting, setAppSetting } from '../services/appSettings.js';

const router = Router();

router.get('/:key', (req, res) => {
  try {
    res.json({ key: req.params.key, value: getAppSetting(req.params.key, null) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:key', (req, res) => {
  try {
    const saved = setAppSetting(req.params.key, req.body?.value ?? req.body);
    res.json({ key: req.params.key, value: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
