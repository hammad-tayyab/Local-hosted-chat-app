export interface Conversation {
  id: string;
  title: string;
  model: string | null;
  created_at: string;
  updated_at: string;
}

export interface OllamaStats {
  eval_count: number | null;
  eval_duration: number | null;       // nanoseconds
  prompt_eval_count: number | null;
  prompt_eval_duration: number | null; // nanoseconds
  total_duration: number | null;       // nanoseconds
  load_duration: number | null;        // nanoseconds
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thinking?: string | null;
  images?: string[];
  created_at?: string;
  duration?: number | null; // seconds (client-side)
  stats?: OllamaStats | null;
}

export type Status = 'idle' | 'thinking' | 'generating';

export interface ModelInfo {
  name: string;
  size: number;
  modified_at: string;
  supports_tools?: boolean;
}

export interface WsMessage {
  type: string;
  status?: Status;
  content?: string;
  thinking?: string | null;
  images?: string[];
  messageId?: string;
  message?: string;
  model?: string;
  stats?: OllamaStats | null;
}

export interface ModelUsage {
  model_name: string;
  total_tokens: number;
  total_requests: number;
  total_eval_duration_ns: number;
  last_used: string;
}

export interface ModelSettings {
  temperature: number;
  num_predict: number;
  top_p: number;
  top_k: number;
}
