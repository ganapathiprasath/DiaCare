import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, X, Send, Maximize2, Loader2, ArrowRight } from 'lucide-react';
import api from '../services/api';

const QUICK_PROMPTS = [
  'Plan today’s diet',
  'What should I do next today?',
  'Analyze my glucose trend'
];

function formatLines(text) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className={line.trim() === '' ? 'h-1.5' : 'leading-relaxed'}>
        {parts.map((part, idx) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={idx} className="font-semibold">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <span key={idx}>{part}</span>
          )
        )}
      </p>
    );
  });
}

export default function AiChatWidget() {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/ai/context');
      setMessages(data.messages || []);
      setLoaded(true);
    } catch {
      // ignore until user retries
    }
  }, []);

  useEffect(() => {
    if (open && !loaded) {
      loadHistory();
    }
  }, [open, loaded, loadHistory]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, sending]);

  // Hide floating widget on the dedicated full-page AI Assistant route
  if (location.pathname === '/ai-assistant') {
    return null;
  }

  const sendMessage = async (textToSend) => {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || sending) return;

    setInput('');
    setError('');
    setSending(true);
    try {
      const { data } = await api.post('/ai/chat', { message: trimmed });
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not reach AI assistant.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleAction = async (action) => {
    if (action.type === 'navigate') {
      setOpen(false);
      navigate(action.target || '/dashboard');
    } else if (action.type === 'regenerate_diet') {
      await api.post('/diet/generate');
      setOpen(false);
      navigate('/diet');
    } else if (action.type === 'log_water') {
      await api.post('/water', { amountMl: action.payload?.amountMl || 250, source: 'quick_250' });
      navigate(0);
    } else if (action.type === 'request_help') {
      await api.post('/caretaker/request-help', {
        message: 'Patient requested caretaker support from DiaCare AI chatbox.'
      });
    }
  };

  return (
    <div className="fixed bottom-20 right-4 z-40 lg:bottom-6 lg:right-6">
      {open ? (
        <div className="flex h-[480px] w-[360px] max-w-[92vw] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              <div>
                <p className="text-xs font-bold">DiaCare AI Assistant</p>
                <p className="text-[10px] text-teal-100">Diet &amp; Daily Health Guide</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/ai-assistant');
                }}
                className="rounded-lg p-1.5 text-teal-50 hover:bg-white/15"
                title="Open full page"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-teal-50 hover:bg-white/15"
                aria-label="Close chatbox"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-3">
            {messages.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-xs font-semibold text-slate-700">
                  Ask me about your meals, glucose, or today&apos;s care steps
                </p>
                <div className="mt-3 flex flex-col gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="rounded-xl border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div key={m._id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${
                      m.role === 'user'
                        ? 'bg-teal-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    <div className="space-y-1">{formatLines(m.content)}</div>
                    {m.role === 'assistant' && m.actions?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                        {m.actions.map((act, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleAction(act)}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 hover:bg-teal-100"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="h-2.5 w-2.5" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
                <span>Thinking...</span>
              </div>
            )}
            {error && <p className="text-[11px] font-medium text-rose-600">{error}</p>}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about diet or healthcare..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-teal-500"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="rounded-xl bg-teal-600 p-2 text-white hover:bg-teal-700 disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-lg transition hover:scale-105 hover:shadow-xl"
        >
          <Bot className="h-5 w-5" />
          <span>AI Care Chat</span>
        </button>
      )}
    </div>
  );
}
