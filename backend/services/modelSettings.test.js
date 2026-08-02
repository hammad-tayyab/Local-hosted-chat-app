import assert from 'node:assert/strict';
import { getModelSettings, saveModelSettings, resetModelSettings, getOptionsForModel } from './modelSettings.js';

const model = 'test-model:1b';
resetModelSettings(model);

const defaults = getModelSettings(model);
assert.equal(defaults.temperature, 0.7);
assert.equal(defaults.num_predict, 500);
assert.equal(defaults.top_p, 0.95);
assert.equal(defaults.top_k, 40);

const saved = saveModelSettings(model, { temperature: 0.5, num_predict: 300, top_p: 0.9, top_k: 20 });
assert.equal(saved.temperature, 0.5);
assert.equal(saved.num_predict, 300);
assert.equal(saved.top_p, 0.9);
assert.equal(saved.top_k, 20);

const options = getOptionsForModel(model);
assert.deepEqual(options, {
  temperature: 0.5,
  num_predict: 300,
  top_p: 0.9,
  top_k: 20,
});

const reset = resetModelSettings(model);
assert.equal(reset.temperature, 0.7);
assert.equal(reset.num_predict, 500);
assert.equal(reset.top_p, 0.95);
assert.equal(reset.top_k, 40);

console.log('modelSettings tests passed');
