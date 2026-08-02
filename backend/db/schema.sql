CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  title TEXT,
  model TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT CHECK(role IN ('user', 'assistant')),
  content TEXT,
  thinking TEXT,
  images TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);

CREATE TABLE IF NOT EXISTS model_usage (
  model_name TEXT PRIMARY KEY,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  total_requests INTEGER NOT NULL DEFAULT 0,
  total_eval_duration_ns INTEGER NOT NULL DEFAULT 0,
  last_used DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS model_settings (
  model_name TEXT PRIMARY KEY,
  temperature REAL DEFAULT 0.7,
  num_predict INTEGER DEFAULT 500,
  top_p REAL DEFAULT 0.95,
  top_k INTEGER DEFAULT 40,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
