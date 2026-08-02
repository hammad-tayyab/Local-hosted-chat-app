import assert from 'node:assert/strict';
import { fetchWithTimeout } from './ollama.js';

const originalFetch = globalThis.fetch;

try {
  globalThis.fetch = (_url, { signal }) =>
    new Promise((_, reject) => {
      signal.addEventListener('abort', () => {
        const error = new Error('The operation was aborted');
        error.name = 'AbortError';
        reject(error);
      });
    });

  await assert.rejects(
    () => fetchWithTimeout('http://example.test/api/chat', {}, 10),
    (err) => {
      assert.equal(err.name, 'AbortError');
      assert.match(err.message, /timed out/i);
      return true;
    }
  );

  console.log('ollama timeout tests passed');
} finally {
  globalThis.fetch = originalFetch;
}
