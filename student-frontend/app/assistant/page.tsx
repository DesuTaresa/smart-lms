'use client';

import React, { useEffect, useState } from 'react';
import { Bot, Send, Plus, BookOpen, Trash2, Copy, Check, Loader2, Globe, ExternalLink } from 'lucide-react';
import { StudentShell } from '@/components/StudentShell';
import { useAuth } from '@/components/AuthProvider';
import { apiRequest } from '@/lib/api';

interface Citation {
  moduleTitle: string;
  courseTitle: string;
  snippet: string;
}

interface ExternalSource {
  title: string;
  url: string;
  snippet: string;
  provider: string;
}

interface ChatMessage {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  citations?: Citation[];
  externalSources?: ExternalSource[];
  mode?: string;
}

interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

function MessageContentRenderer({ content }: { content: string }) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const segments = content.split(/```(\w*)\n([\s\S]*?)```/g);

  if (segments.length === 1) {
    return <div className="whitespace-pre-wrap leading-relaxed">{content}</div>;
  }

  const elements: React.ReactNode[] = [];
  for (let i = 0; i < segments.length; i += 3) {
    const plain = segments[i];
    const lang = segments[i + 1];
    const code = segments[i + 2];
    if (plain) {
      elements.push(
        <div key={`p-${i}`} className="whitespace-pre-wrap leading-relaxed">
          {plain}
        </div>
      );
    }
    if (code !== undefined) {
      const idx = i;
      elements.push(
        <div key={`c-${i}`} className="my-2 rounded-xl overflow-hidden border border-slate-700 bg-slate-950 text-slate-100">
          <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-[11px]">
            <span className="font-mono text-slate-400">{lang || 'code'}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(code.trim());
                setCopiedIndex(idx);
                setTimeout(() => setCopiedIndex(null), 1500);
              }}
              className="flex items-center gap-1 text-slate-300 hover:text-white"
            >
              {copiedIndex === idx ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedIndex === idx ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>
          <pre className="p-3 text-xs font-mono overflow-x-auto">{code.trim()}</pre>
        </div>
      );
    }
  }
  return <div className="space-y-1">{elements}</div>;
}

export default function StudentAssistantPage() {
  const { lang, t } = useAuth();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const loadConversations = async () => {
    const list = await apiRequest<ConversationSummary[]>('/ai/conversations');
    setConversations(list);
  };

  useEffect(() => {
    loadConversations().catch(() => {});
  }, []);

  const openConversation = async (id: string) => {
    const conv = await apiRequest<{ id: string; messages: ChatMessage[] }>(`/ai/conversations/${id}`);
    setActiveConvId(conv.id);
    setMessages(conv.messages || []);
  };

  const clearCurrentConversation = async () => {
    if (activeConvId) {
      await apiRequest(`/ai/conversations/${activeConvId}`, { method: 'DELETE' }).catch(() => {});
      await loadConversations();
    }
    setActiveConvId(null);
    setMessages([]);
  };

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;

    if (!promptText) setInput('');
    setSending(true);
    setMessages((prev) => [...prev, { id: `tmp-${Date.now()}`, role: 'USER', content: text }]);

    try {
      const res = await apiRequest<{
        conversationId: string;
        assistantMessage: ChatMessage;
        citations: Citation[];
        externalSources?: ExternalSource[];
        mode: string;
      }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId || undefined,
          message: text,
          language: lang
        })
      });
      setActiveConvId(res.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          ...res.assistantMessage,
          citations: res.citations,
          externalSources: res.externalSources || [],
          mode: res.mode
        }
      ]);
      loadConversations().catch(() => {});
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'ASSISTANT',
          content: err instanceof Error ? err.message : 'Unable to reach AI assistant.'
        }
      ]);
    } finally {
      setSending(false);
    }
  };

  const quickPrompts = [
    'What is Newton’s second law in Physics and how is ROI calculated in Business?',
    'Solve (25 * 4 + 20) / 6 step by step',
    'Explain Module 1 TypeScript interfaces from my uploaded module',
    'How do I join a live class and check my attendance?'
  ];

  const modeBadgeLabel = (mode?: string) => {
    if (mode === 'LLM_HYBRID') return 'AI Tutor (General + Modules + Search)';
    if (mode === 'HYBRID_COMBINED') return 'Combined: Uploaded Modules + External Sources';
    if (mode === 'MODULE_RAG') return 'Uploaded Module Context';
    if (mode === 'GENERAL_KNOWLEDGE') return 'General Knowledge & External Search';
    if (mode === 'WEBSITE_GUIDE') return 'Platform Guide';
    return null;
  };

  return (
    <StudentShell>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 h-[calc(100vh-8.5rem)]">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col">
          <button
            onClick={() => {
              setActiveConvId(null);
              setMessages([]);
            }}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>{t.newChat}</span>
          </button>

          <div className="mt-4 space-y-1.5 overflow-y-auto flex-1">
            {conversations.map((c) => (
              <button
                key={c.id}
                onClick={() => openConversation(c.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate ${
                  activeConvId === c.id ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900">{t.assistant}</div>
                <div className="text-[11px] text-slate-500">
                  General Multi-Subject Tutor (Programming, Math, Science, Business) + External Search + Course Modules
                </div>
              </div>
            </div>
            {(messages.length > 0 || activeConvId) && (
              <button
                onClick={clearCurrentConversation}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-red-50 hover:text-red-700 text-xs flex items-center gap-1.5 text-slate-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.clearChat}</span>
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 && (
              <div className="space-y-4 py-6">
                <p className="text-sm text-slate-600">
                  Ask anything — programming, math, science, business, general topics with external citations, uploaded course module explanations, or platform navigation help:
                </p>
                <div className="flex flex-wrap gap-2">
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      onClick={() => handleSend(q)}
                      className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:border-blue-400 text-slate-700 text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                    m.role === 'USER'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-900 border border-slate-200'
                  }`}
                >
                  {m.role === 'ASSISTANT' && modeBadgeLabel(m.mode) && (
                    <div className="mb-1.5">
                      <span className="inline-block px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                        {modeBadgeLabel(m.mode)}
                      </span>
                    </div>
                  )}
                  <MessageContentRenderer content={m.content} />
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 pt-2 border-t border-slate-200/70 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                        <BookOpen className="h-3 w-3" /> Referenced Uploaded Modules:
                      </div>
                      {m.citations.map((c, idx) => (
                        <div key={idx} className="text-[11px] text-slate-600">
                          • {c.courseTitle} — {c.moduleTitle}
                        </div>
                      ))}
                    </div>
                  )}
                  {m.externalSources && m.externalSources.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/70 space-y-1">
                      <div className="text-[11px] font-semibold text-blue-700 flex items-center gap-1">
                        <Globe className="h-3 w-3" /> External Reference Sources:
                      </div>
                      {m.externalSources.map((src, idx) => (
                        <a
                          key={idx}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          <span>
                            {src.title} ({src.provider})
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                <span>Thinking and checking sources...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-4 border-t border-slate-200 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.aiPlaceholder}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-1.5"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{t.send}</span>
            </button>
          </form>
        </div>
      </div>
    </StudentShell>
  );
}
