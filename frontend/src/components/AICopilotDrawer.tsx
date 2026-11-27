import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api/client';
import {
  Sparkles,
  Bot,
  Send,
  X,
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  Receipt,
  CheckCircle,
  MessageSquare
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  category?: string;
  suggestedActions?: string[];
  timestamp: string;
}

export const AICopilotDrawer: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [modelOnline, setModelOnline] = useState<boolean | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initial welcome message and status check
  useEffect(() => {
    checkEngineStatus();
    setMessages([
      {
        id: 'welcome-1',
        role: 'assistant',
        content: `👋 **Welcome to the WY Argo AI Operations Copilot!**\n\nI am connected to your live dairy enterprise database. You can ask me about **today's sales**, **FEFO batch expiry risks**, **operating expenses**, or **inventory levels**.`,
        suggestedActions: [
          'What are today\'s sales?',
          'Any batches expiring soon?',
          'Today\'s expense summary',
          'Inventory overview'
        ],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, []);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  const checkEngineStatus = async () => {
    try {
      const status = await api.aiStatus();
      setModelOnline(status.online);
    } catch {
      setModelOnline(false);
    }
  };

  const handleSend = async (queryText?: string) => {
    const textToSend = (queryText || inputQuery).trim();
    if (!textToSend || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setLoading(true);

    try {
      // Build history for context
      const history = messages
        .filter((m) => m.id !== 'welcome-1')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await api.aiChat(textToSend, history);

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        category: res.category,
        suggestedActions: res.suggestedActions,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: `⚠️ Failed to get AI response: ${err.message || 'Network error'}. Please verify backend connection.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        content: `💬 Chat reset. What would you like to review in today's dairy operations?`,
        suggestedActions: [
          'What are today\'s sales?',
          'Which batches expire in 48 hours?',
          'Procurement expenses summary'
        ],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  return (
    <>
      {/* Floating launcher trigger */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-40 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white p-3.5 rounded-full shadow-2xl hover:shadow-indigo-500/50 hover:scale-105 active:scale-95 transition-all duration-300 flex items-center gap-2.5 group border border-white/20"
          title="Open AI Operations Copilot"
        >
          <div className="relative">
            <Bot className="w-6 h-6 animate-pulse" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-slate-900"></span>
          </div>
          <span className="text-xs font-bold font-sans tracking-wide pr-1 hidden sm:inline-block">
            AI Copilot
          </span>
        </button>
      )}

      {/* Slide-out Drawer */}
      {isOpen && (
        <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[450px] bg-slate-950 text-slate-100 shadow-2xl border-l border-slate-800 flex flex-col font-sans animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="px-5 py-4 bg-slate-900/90 border-b border-slate-800/80 flex items-center justify-between backdrop-blur-sm">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-inner">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold tracking-tight text-white">AI Operations Copilot</h3>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800">
                    Qwen 1.7B
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-400">
                  <span className={`w-2 h-2 rounded-full ${modelOnline ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50' : 'bg-amber-400'}`}></span>
                  <span>{modelOnline ? 'Local Engine Connected' : 'Rule Engine Active'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={clearChat}
                title="Clear conversation"
                className="p-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Close drawer"
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick pills bar */}
          <div className="px-4 py-2 bg-slate-900/40 border-b border-slate-800/50 flex items-center gap-1.5 overflow-x-auto text-[11px] scrollbar-none">
            <button
              onClick={() => handleSend("What are today's sales?")}
              className="px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-indigo-900/60 text-slate-300 hover:text-indigo-200 border border-slate-700/60 whitespace-nowrap transition-colors flex items-center gap-1"
            >
              <TrendingUp className="w-3 h-3 text-emerald-400" />
              Today's Sales
            </button>
            <button
              onClick={() => handleSend("Which batches expire soon?")}
              className="px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-indigo-900/60 text-slate-300 hover:text-indigo-200 border border-slate-700/60 whitespace-nowrap transition-colors flex items-center gap-1"
            >
              <AlertTriangle className="w-3 h-3 text-amber-400" />
              Expiry FEFO
            </button>
            <button
              onClick={() => handleSend("Summarize operating expenses")}
              className="px-2.5 py-1 rounded-full bg-slate-800/80 hover:bg-indigo-900/60 text-slate-300 hover:text-indigo-200 border border-slate-700/60 whitespace-nowrap transition-colors flex items-center gap-1"
            >
              <Receipt className="w-3 h-3 text-blue-400" />
              Expenses
            </button>
          </div>

          {/* Messages scroll area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white rounded-br-xs'
                      : 'bg-slate-900 text-slate-200 border border-slate-800 rounded-bl-xs'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {/* Suggested action pills from assistant */}
                  {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                      {msg.suggestedActions.map((act, i) => (
                        <button
                          key={i}
                          onClick={() => handleSend(act)}
                          className="text-[10px] font-medium px-2 py-1 rounded-md bg-slate-800 hover:bg-indigo-600 hover:text-white text-indigo-300 border border-indigo-900/50 transition-colors flex items-center gap-1"
                        >
                          <span>{act}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-slate-500 font-mono mt-1 px-1">
                  {msg.timestamp}
                </span>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-indigo-400 bg-slate-900/80 border border-slate-800 p-3 rounded-2xl max-w-[80%] animate-pulse">
                <Bot className="w-4 h-4 animate-spin" />
                <span>Qwen 1.7B analyzing live database...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <div className="p-4 bg-slate-900/80 border-t border-slate-800">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder="Ask about sales, expiring batches, expenses..."
                disabled={loading}
                className="flex-1 bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={!inputQuery.trim() || loading}
                className="p-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white rounded-xl transition-all shadow-md flex items-center justify-center"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <p className="text-[10px] text-slate-500 text-center mt-2 font-mono">
              Grounds answers strictly on WY Argo live database context
            </p>
          </div>
        </div>
      )}
    </>
  );
};
