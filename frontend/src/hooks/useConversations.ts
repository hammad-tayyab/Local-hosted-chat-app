import { useCallback, useEffect, useState } from 'react';
import type { Conversation, Message } from '../types';

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchConversations = useCallback(async () => {
    const res = await fetch('/api/conversations');
    const data = await res.json();
    setConversations(data);
    return data as Conversation[];
  }, []);

  const fetchMessages = useCallback(async (id: string) => {
    const res = await fetch(`/api/conversations/${id}/messages`);
    const data = await res.json();
    setMessages(data);
    return data as Message[];
  }, []);

  useEffect(() => {
    fetchConversations().finally(() => setLoading(false));
  }, [fetchConversations]);

  const createConversation = useCallback(
    async (model: string | null = null) => {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New Chat', model }),
      });
      const conv = await res.json();
      setConversations((prev) => [conv, ...prev]);
      setActiveId(conv.id);
      setMessages([]);
      return conv as Conversation;
    },
    []
  );

  const selectConversation = useCallback(
    async (id: string) => {
      setActiveId(id);
      await fetchMessages(id);
    },
    [fetchMessages]
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) {
        setActiveId(null);
        setMessages([]);
      }
    },
    [activeId]
  );

  const renameConversation = useCallback(async (id: string, title: string) => {
    const res = await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    const updated = await res.json();
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? updated : c))
    );
  }, []);

  const updateConversationModel = useCallback(
    async (id: string, model: string) => {
      await fetch(`/api/conversations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model }),
      });
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, model } : c))
      );
    },
    []
  );

  const refreshConversations = useCallback(async () => {
    await fetchConversations();
  }, [fetchConversations]);

  return {
    conversations,
    activeId,
    messages,
    loading,
    setMessages,
    createConversation,
    selectConversation,
    deleteConversation,
    renameConversation,
    updateConversationModel,
    refreshConversations,
  };
}
