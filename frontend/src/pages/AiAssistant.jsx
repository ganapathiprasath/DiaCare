import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  Send,
  Sparkles,
  Trash2,
  ShieldCheck,
  Loader2,
  Utensils,
  Droplets,
  Pill,
  GlassWater,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import api from '../services/api';

const STARTER_PROMPTS = [
  'Plan my diabetes-friendly meals for today',
  'What should I do next for my health today?',
  'Analyze my recent blood glucose trend',
  'Suggest a healthy evening snack avoiding my allergies',
  'Check my medicine and hydration status'
];

function renderFormattedText(text) {
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={i} className={line.trim() === '' ? 'h-2' : 'leading-relaxed'}>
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

export default function AiAssistant() {
  const navigate = useNavigate();
  const [context, setContext] = useState(null);
  const [configuredEngine, setConfiguredEngine] = useState('clinical_rule_engine');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  const loadContext = useCallback(async () => {
    try {
      const { data } = await api.get('/ai/context');
      setContext(data.context);
      setConfiguredEngine(data.configuredEngine || 'clinical_rule_engine');
      setMessages(data.messages || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load AI Care Assistant.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend) => {
    const trimmed = String(textToSend || '').trim();
    if (!trimmed || sending) return;

    setInput('');
    setError('');
    setSending(true);

    try {
      const { data } = await api.post('/ai/chat', { message: trimmed });
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
      if (data.contextSummary) {
        setContext((prev) => ({ ...prev, ...data.contextSummary }));
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to get a response right now. Please try again.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleAction = async (action) => {
    setError('');
    setFeedback('');

    if (action.type === 'navigate') {
      navigate(action.target || '/dashboard');
      return;
    }

    setActionBusy(action.label);
    try {
      if (action.type === 'regenerate_diet') {
        await api.post('/diet/generate');
        setFeedback('Generated a fresh daily meal rotation in Daily Diet Plan.');
        navigate('/diet');
      } else if (action.type === 'log_water') {
        const ml = action.payload?.amountMl || 250;
        await api.post('/water', { amountMl: ml, source: 'quick_250' });
        setFeedback(`Logged +${ml} ml water to MongoDB.`);
        await loadContext();
      } else if (action.type === 'request_help') {
        const { data } = await api.post('/caretaker/request-help', {
          message: 'Patient requested caretaker support from DiaCare AI Care Assistant.'
        });
        setFeedback(data.message);
      } else if (action.type === 'sync_reminders') {
        await api.post('/notifications/sync-reminders');
        setFeedback('Reminders synchronized.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not complete action.');
    } finally {
      setActionBusy('');
      setTimeout(() => setFeedback(''), 5000);
    }
  };

  const handleClearChat = async () => {
    if (!window.confirm('Clear your AI Care Assistant conversation history?')) return;
    try {
      await api.delete('/ai/history');
      setMessages([]);
    } catch {
      setError('Failed to clear chat history.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  const engineLabel =
    configuredEngine === 'gemini'
      ? 'Gemini AI + Live Health Context'
      : configuredEngine === 'openai'
        ? 'OpenAI + Live Health Context'
        : 'Smart Clinical Rule Engine';

  return (
    <div className="flex h-[calc(100vh-9.5rem)] flex-col gap-4 lg:h-[calc(100vh-7.5rem)]">
      {/* Header & Live Context Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-500 text-white shadow-sm">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">DiaCare AI Care &amp; Diet Assistant</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                  <Sparkles className="h-3 w-3" />
                  {engineLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Personalized diet planning, glucose guidance, and daily healthcare actions grounded in your live MongoDB records.
              </p>
            </div>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Chat
            </button>
          )}
        </div>

        {/* Patient Live Context Pills */}
        {context && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-[11px]">
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
              {context.diabetesType} • {context.dietStyle?.replace('_', ' ')}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
              <Utensils className="h-3 w-3" />
              Allergies avoided: {context.allergies?.length ? context.allergies.join(', ') : 'None'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1 font-semibold text-teal-800">
              <Droplets className="h-3 w-3" />
              Latest Glucose:{' '}
              {context.latestGlucose ? `${context.latestGlucose.glucoseValue} mg/dL` : 'Not logged'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">
              <Pill className="h-3 w-3" />
              Pending Meds: {context.pendingMedsCount ?? 0}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
              <GlassWater className="h-3 w-3 text-teal-600" />
              Water: {((context.waterConsumedMl || 0) / 1000).toFixed(2)} /{' '}
              {((context.waterTargetMl || 2000) / 1000).toFixed(2)} L
            </span>
          </div>
        )}
      </div>

      {/* Safety Notice */}
      <div className="flex items-start gap-2 rounded-xl border border-teal-100 bg-teal-50/70 px-3.5 py-2.5 text-[11px] text-teal-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
        <span>
          <strong className="font-semibold">Medical Safety:</strong> This assistant supports meal planning and daily self-care using your saved records. It never prescribes or changes medications or diagnoses medical conditions—contact your clinician for urgent symptoms.
        </span>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Chat Thread */}
      <div className="flex-1 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
              <Bot className="h-6 w-6" />
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900">
              Ask me to plan your meals or guide your daily care
            </h2>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              I automatically check your latest glucose, allergies, medicine schedule, and hydration progress from MongoDB.
            </p>
            <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="rounded-xl border border-teal-200 bg-teal-50/60 px-3.5 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-100"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg._id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:max-w-[75%] sm:text-sm ${
                      isUser
                        ? 'bg-teal-600 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="space-y-1">{renderFormattedText(msg.content)}</div>

                    {!isUser && Array.isArray(msg.actions) && msg.actions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200/80 pt-2.5">
                        {msg.actions.map((act, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={actionBusy === act.label}
                            onClick={() => handleAction(act)}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 shadow-xs transition hover:bg-teal-50 disabled:opacity-60"
                          >
                            <span>{actionBusy === act.label ? 'Working...' : act.label}</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600" />
                  <span>Reviewing your diet profile and health logs...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about today's diet plan, snacks, glucose trend, or what to do next..."
          className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
