import { Router } from 'express';
import { getModels, getLoadedModels, modelSupportsTools } from '../services/ollama.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const models = await getModels();
    // Add tools capability info to each model
    const modelsWithCapabilities = await Promise.all(
      models.map(async (model) => ({
        ...model,
        supports_tools: await modelSupportsTools(model.name)
      }))
    );
    res.json(modelsWithCapabilities);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

router.get('/loaded', async (_req, res) => {
  try {
    const loaded = await getLoadedModels();
    res.json(loaded);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

export default router;
