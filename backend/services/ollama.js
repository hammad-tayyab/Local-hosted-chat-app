import { getOptionsForModel } from './modelSettings.js';

const OLLAMA_BASE = process.env.OLLAMA_URL || 'http://localhost:11434';
const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const CHAT_STREAM_START_TIMEOUT_MS = 60_000;
const CHAT_STREAM_IDLE_TIMEOUT_MS = 60_000;

function createAbortError(message) {
  const error = new Error(message);
  error.name = 'AbortError';
  return error;
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const signal = options.signal;
  let cleanupSignalListener = () => {};

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      const onAbort = () => controller.abort();
      signal.addEventListener('abort', onAbort, { once: true });
      cleanupSignalListener = () => signal.removeEventListener('abort', onAbort);
    }
  }

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw createAbortError(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    cleanupSignalListener();
  }
}

async function readWithTimeout(reader, signal, timeoutMs) {
  if (signal?.aborted) {
    throw createAbortError('Request aborted');
  }

  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(createAbortError(`Stream idle timeout after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([reader.read(), timeoutPromise]);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function getModels() {
  const res = await fetchWithTimeout(`${OLLAMA_BASE}/api/tags`, {}, DEFAULT_REQUEST_TIMEOUT_MS);
  if (!res.ok) throw new Error(`Ollama tags failed: ${res.status}`);
  const data = await res.json();
  return (data.models || []).map((m) => ({
    name: m.name,
    size: m.size,
    modified_at: m.modified_at,
  }));
}

export async function getLoadedModels() {
  const res = await fetchWithTimeout(`${OLLAMA_BASE}/api/ps`, {}, DEFAULT_REQUEST_TIMEOUT_MS);
  if (!res.ok) throw new Error(`Ollama ps failed: ${res.status}`);
  const data = await res.json();
  return (data.models || []).map((m) => m.name);
}

export async function isModelLoaded(model) {
  const loaded = await getLoadedModels();
  return loaded.some((name) => name === model || name.startsWith(`${model}:`));
}

export async function modelSupportsTools(model) {
  try {
    const res = await fetchWithTimeout(`${OLLAMA_BASE}/api/show`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: model }),
    }, DEFAULT_REQUEST_TIMEOUT_MS);
    if (!res.ok) return false;
    const data = await res.json();
    return data.capabilities?.includes('tools') || false;
  } catch {
    return false;
  }
}

export async function loadModel(model) {
  const loaded = await isModelLoaded(model);
  if (loaded) return;

  const res = await fetchWithTimeout(`${OLLAMA_BASE}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt: ' ',
      stream: false,
      keep_alive: -1,
    }),
  }, DEFAULT_REQUEST_TIMEOUT_MS);
  if (!res.ok) throw new Error(`Ollama load failed: ${res.status}`);

  // Gemma models experience CUDA compilation warm-up penalties on the first prompt after loading.
  // Send a tiny throwaway warm-up prompt to absorb the CUDA warm-up cost upfront.
  if (model.toLowerCase().includes('gemma')) {
    try {
      await fetchWithTimeout(`${OLLAMA_BASE}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: 'hi',
          stream: false,
          keep_alive: -1,
        }),
      }, DEFAULT_REQUEST_TIMEOUT_MS);
    } catch {
      // Ignore warm-up errors
    }
  }
}

export async function unloadModel(model) {
  const res = await fetchWithTimeout(`${OLLAMA_BASE}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt: '',
      stream: false,
      keep_alive: 0,
    }),
  }, DEFAULT_REQUEST_TIMEOUT_MS);
  if (!res.ok) throw new Error(`Ollama unload failed: ${res.status}`);
}

export async function* streamChat(model, messages, signal, tools = null) {
  const options = getOptionsForModel(model);
  const body = {
    model,
    messages,
    stream: true,
    keep_alive: -1,
    options,
  };
  
  if (tools) {
    body.tools = tools;
  }
  
  const res = await fetchWithTimeout(`${OLLAMA_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  }, CHAT_STREAM_START_TIMEOUT_MS);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama chat failed: ${res.status} ${text}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await readWithTimeout(reader, signal, CHAT_STREAM_IDLE_TIMEOUT_MS);
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const json = JSON.parse(line);
        if (json.message?.content) {
          yield { content: json.message.content };
        }
        if (json.message?.tool_calls) {
          yield { tool_calls: json.message.tool_calls };
        }
        if (json.done) {
          yield {
            stats: {
              eval_count: json.eval_count ?? null,
              eval_duration: json.eval_duration ?? null,
              prompt_eval_count: json.prompt_eval_count ?? null,
              prompt_eval_duration: json.prompt_eval_duration ?? null,
              total_duration: json.total_duration ?? null,
              load_duration: json.load_duration ?? null,
            },
          };
          return;
        }
      } catch {
        // skip malformed lines
      }
    }
  }
}
