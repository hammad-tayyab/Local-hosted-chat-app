import { useCallback, useEffect, useRef, useState } from 'react';
import type { Status, WsMessage } from '../types';

const WS_URL =
  import.meta.env.DEV
    ? `ws://${window.location.hostname}:3001`
    : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

const MAX_BACKOFF_MS = 30_000;

export function useWebSocket(onMessage: (msg: WsMessage) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const onMessageRef = useRef(onMessage);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptsRef = useRef(0);
  const destroyedRef = useRef(false);
  onMessageRef.current = onMessage;

  const connect = useCallback(() => {
    if (destroyedRef.current) return;
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      attemptsRef.current = 0;
    };

    ws.onclose = () => {
      setConnected(false);
      if (destroyedRef.current) return;
      const delay = Math.min(500 * 2 ** attemptsRef.current, MAX_BACKOFF_MS);
      attemptsRef.current += 1;
      retryRef.current = setTimeout(connect, delay);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as WsMessage;
        onMessageRef.current(msg);
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    destroyedRef.current = false;
    connect();
    return () => {
      destroyedRef.current = true;
      if (retryRef.current) clearTimeout(retryRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((data: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return { send, connected };
}

export function useStatus() {
  const [status, setStatus] = useState<Status>('idle');
  return { status, setStatus };
}

