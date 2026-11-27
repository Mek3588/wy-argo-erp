import React, { useState, useEffect } from 'react';
import { api } from '../api/client';
import {
  Sparkles,
  Bot,
  Send,
  AlertTriangle,
  FileText,
  Percent,
  CheckCircle,
  RefreshCw,
  TrendingUp,
  Clock,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  category?: string;
  suggestedActions?: string[];
  dataContext?: any;
  timestamp: string;
}

export const AIAssistantPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'copilot' | 'radar' | 'brief'>('copilot');

  // Copilot State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuery, setInputQuery] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [modelOnline, setModelOnline] = useState<boolean | null>(null);

  // Radar State
  const [radarData, setRadarData] = useState<any>(null);
  const [radarLoading, setRadarLoading] = useState(false);

  // Brief State
  const [briefData, setBriefData] = useState<any>(null);
  const [briefLoading, setBriefLoading] = useState(false);

  useEffect(() => {
    checkEngineStatus();
    setMessages([
      {
        id: 'welcome-page',
        role: 'assistant',
        content: `👋 **Welcome to the WY Argo Enterprise AI Operations Command Center.**\n\nI am connected directly to your SQLite production database and local **Qwen 1.7B LLM engine**. You can inquire about today's sales and Telebirr breakdowns, monitor perishable batches nearing shelf-life limits, or audit operational expenses.`,
        suggestedActions: [
          'What are today\'s sales?',
          'Which batches expire in 48 hours?',
          'Summarize today\'s expenses',
          'Inventory stock overview'
        ],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    loadRadar();
  }, []);

  const checkEngineStatus = async () => {
    try {
      const res = await api.aiStatus();
      setModelOnline(res.online);
    } catch {
      setModelOnline(false);
    }
  };

  const loadRadar = async () => {
    setRadarLoading(true);
    try {
      const res = await api.aiSpoilageRisk();
      setRadarData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setRadarLoading(false);
    }
  };

  const generateBrief = async () => {
    setBriefLoading(true);
    try {
      const res = await api.aiDailyBrief();
      setBriefData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setBriefLoading(false);
    }
  };

  const handleSendChat = async (queryText?: string) => {
    const textToSend = (queryText || inputQuery).trim();
    if (!textToSend || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setChatLoading(true);

    try {
      const history = messages
        .filter((m) => m.id !== 'welcome-page')
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await api.aiChat(textToSend, history);

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        category: res.category,
        suggestedActions: res.suggestedActions,
        dataContext: res.dataContext,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      const errReply: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: `⚠️ Error communicating with AI: ${err.message}.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errReply]);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto font-sans">
      {/* Top Header Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">AI Operations Intelligence Center</h1>
                <p className="text-xs text-slate-400 mt-0.5">
                  Local Qwen 1.7B LLM intelligence for dairy logistics, inventory fresh-flow, and shift auditing
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/80 text-xs">
              <span className={`w-2.5 h-2.5 rounded-full ${modelOnline ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50' : 'bg-amber-400'}`}></span>
              <span className="font-semibold text-slate-200">
                {modelOnline ? 'Qwen 1.7B Active' : 'Rule Engine Active'}
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-400 font-mono text-[11px]">Local CPU</span>
            </div>

            <button
              onClick={() => {
                checkEngineStatus();
                if (activeTab === 'radar') loadRadar();
              }}
              title="Refresh status"
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors border border-slate-700"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-2 mt-6 pt-5 border-t border-slate-800 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('copilot')}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'copilot'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Bot className="w-4 h-4" />
            Interactive Copilot
          </button>
          <button
            onClick={() => {
              setActiveTab('radar');
              if (!radarData) loadRadar();
            }}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'radar'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            FEFO Spoilage Radar & Discounts
            {radarData?.highRiskBatchesCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-600 text-white font-mono">
                {radarData.highRiskBatchesCount}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setActiveTab('brief');
              if (!briefData) generateBrief();
            }}
            className={`px-4 py-2 rounded-xl transition-all flex items-center gap-2 ${
              activeTab === 'brief'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <FileText className="w-4 h-4 text-emerald-400" />
            Executive Morning Brief
          </button>
        </div>
      </div>

      {/* Tab 1: Interactive Copilot */}
      {activeTab === 'copilot' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[650px] overflow-hidden">
            {/* Quick Action Suggestion Bar */}
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto text-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider pl-1">Prompts:</span>
              <button
                onClick={() => handleSendChat("What are today's sales?")}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 shadow-xs whitespace-nowrap transition-colors flex items-center gap-1.5 font-medium"
              >
                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                What are today's sales?
              </button>
              <button
                onClick={() => handleSendChat("Which batches expire in 48 hours?")}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 shadow-xs whitespace-nowrap transition-colors flex items-center gap-1.5 font-medium"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                Expiring batches (FEFO)
              </button>
              <button
                onClick={() => handleSendChat("Summarize today's expenses")}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 shadow-xs whitespace-nowrap transition-colors flex items-center gap-1.5 font-medium"
              >
                <FileText className="w-3.5 h-3.5 text-blue-500" />
                Operating expenses
              </button>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs ${
                      m.role === 'user'
                        ? 'bg-blue-600 text-white rounded-br-xs'
                        : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-xs'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{m.content}</div>

                    {m.suggestedActions && m.suggestedActions.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                        {m.suggestedActions.map((act, i) => (
                          <button
                            key={i}
                            onClick={() => handleSendChat(act)}
                            className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-700 border border-blue-200 transition-colors flex items-center gap-1"
                          >
                            <span>{act}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono mt-1 px-1">
                    {m.timestamp}
                  </span>
                </div>
              ))}

              {chatLoading && (
                <div className="flex items-center gap-2 text-xs text-indigo-600 bg-white border border-indigo-100 p-3 rounded-2xl max-w-[70%] shadow-xs animate-pulse">
                  <Bot className="w-4 h-4 animate-spin text-indigo-600" />
                  <span>Qwen 1.7B retrieving database context and analyzing operations...</span>
                </div>
              )}
            </div>

            {/* Input Form */}
            <div className="p-4 bg-white border-t border-slate-200">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputQuery}
                  onChange={(e) => setInputQuery(e.target.value)}
                  placeholder="Ask a question about sales, batches, expenses, cash flow..."
                  disabled={chatLoading}
                  className="flex-1 bg-slate-50 border border-slate-300 focus:border-blue-500 focus:bg-white rounded-xl px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition-colors"
                />
                <button
                  type="submit"
                  disabled={!inputQuery.trim() || chatLoading}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl font-medium text-xs transition-colors shadow-sm flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>

          {/* Right Info Sidebar */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                Live AI Grounding Engine
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                The operations copilot combines deterministic SQLite aggregations with on-device LLM reasoning. No data leaves your server.
              </p>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-800">FEFO Shelf-Life Enforcement</span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Prioritizes oldest perishable batches to minimize milk curdling and spoilage write-offs.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-800">Tender Reconciliation</span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Audits Cash, Telebirr, and CBE Bank Wire amounts directly against the cash flow ledger.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-800">Dynamic Markdown Prompter</span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Calculates margin-safe discounts for products approaching shelf expiration.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-indigo-900 to-purple-950 rounded-2xl p-5 text-white shadow-md">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-300">
                AI Engine Specifications
              </span>
              <h4 className="text-sm font-bold mt-1">Qwen 2.5 (1.5B/1.7B Instruct)</h4>
              <p className="text-xs text-indigo-200 mt-1 leading-relaxed">
                Lightweight model optimized for low-latency operational summaries on standard CPU hardware.
              </p>
              <div className="mt-3 pt-3 border-t border-indigo-800/80 flex items-center justify-between text-[11px] font-mono text-indigo-300">
                <span>Inference Latency</span>
                <span className="font-bold text-emerald-400">~2.2s</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-indigo-300">
                <span>Host Environment</span>
                <span className="font-bold text-white">Local Container</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: FEFO Spoilage Radar & Markdown Discounts */}
      {activeTab === 'radar' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-500" />
                  FEFO Spoilage Prevention Radar
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Real-time monitoring of perishable dairy inventory approaching expiration dates.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                  {radarData?.batches?.length || 0} Batches Monitored
                </span>
                <button
                  onClick={loadRadar}
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                >
                  <RefreshCw className={`w-4 h-4 ${radarLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Batches Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Batch Number</th>
                    <th className="py-3 px-4">Product Name</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Stock on Hand</th>
                    <th className="py-3 px-4">Expiry Date</th>
                    <th className="py-3 px-4">Days Left</th>
                    <th className="py-3 px-4">Risk Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {radarData?.batches?.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        🎉 No batches currently at near-expiry risk.
                      </td>
                    </tr>
                  ) : (
                    radarData?.batches?.map((b: any) => (
                      <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">{b.batchNumber}</td>
                        <td className="py-3 px-4 font-semibold text-slate-800">{b.productName}</td>
                        <td className="py-3 px-4 text-slate-600">{b.category}</td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {b.currentQuantity} {b.unit}
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-mono">{b.expiryDate}</td>
                        <td className="py-3 px-4 font-bold font-mono">
                          <span
                            className={
                              b.daysRemaining <= 2
                                ? 'text-rose-600'
                                : b.daysRemaining <= 5
                                ? 'text-amber-600'
                                : 'text-slate-600'
                            }
                          >
                            {b.daysRemaining} days
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              b.riskLevel === 'CRITICAL'
                                ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                : b.riskLevel === 'WARNING'
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {b.riskLevel}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Markdown Promotions Recommendations */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-1">
              <Percent className="w-5 h-5 text-indigo-600" />
              Dynamic Promotional Markdown Recommendations
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              AI-generated discount recommendations designed to accelerate inventory turnover before expiration without selling below cost.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {radarData?.markdownRecommendations?.length === 0 ? (
                <div className="col-span-full py-6 text-center text-slate-400 text-xs">
                  No promotional markdowns currently required.
                </div>
              ) : (
                radarData?.markdownRecommendations?.map((rec: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-indigo-100 bg-indigo-50/40 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-indigo-950">
                          {rec.batchNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-600 text-white">
                          {rec.discountPercent}% OFF
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 mt-2">{rec.productName}</h4>
                      <p className="text-xs text-slate-600 mt-1">{rec.reason}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-indigo-100/80 flex items-center justify-between text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Regular Price</span>
                        <span className="text-slate-500 line-through">ETB {rec.originalPrice.toFixed(2)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-indigo-600 font-bold block">Promotional Price</span>
                        <span className="text-base font-extrabold text-indigo-950">
                          ETB {rec.discountedPrice.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Executive Morning Brief */}
      {activeTab === 'brief' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-6">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-emerald-600" />
                Executive Daily Operations Briefing
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated executive summary synthesized by local Qwen 1.7B from daily transactions, expenses, and inventory risks.
              </p>
            </div>

            <button
              onClick={generateBrief}
              disabled={briefLoading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${briefLoading ? 'animate-spin' : ''}`} />
              <span>{briefLoading ? 'Generating Brief...' : 'Regenerate Brief'}</span>
            </button>
          </div>

          {briefLoading ? (
            <div className="py-16 flex flex-col items-center justify-center text-center">
              <Bot className="w-10 h-10 text-indigo-600 animate-spin mb-3" />
              <p className="text-sm font-semibold text-slate-700">Synthesizing executive briefing with Qwen 1.7B...</p>
              <p className="text-xs text-slate-400 mt-1">Aggregating sales, expense vouchers, and batch shelf life</p>
            </div>
          ) : (
            <div className="prose prose-slate max-w-none text-xs leading-relaxed">
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 whitespace-pre-wrap font-sans text-slate-800">
                {briefData?.summaryMarkdown || 'No brief generated yet. Click "Regenerate Brief" to compile today\'s executive brief.'}
              </div>

              {briefData?.metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Total Daily Sales</span>
                    <span className="text-lg font-extrabold text-slate-900 font-mono">
                      ETB {(briefData.metrics.sales?.totalAmount || 0).toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      {briefData.metrics.sales?.totalCount || 0} completed orders
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Near-Expiry Batches</span>
                    <span className="text-lg font-extrabold text-amber-600 font-mono">
                      {briefData.metrics.expiringBatchesCount || 0}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      {briefData.metrics.criticalBatchesCount || 0} critical (&le; 48h)
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Operating Expenses</span>
                    <span className="text-lg font-extrabold text-slate-900 font-mono">
                      ETB {(briefData.metrics.expensesTotal || 0).toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">procurement & utilities</span>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Net Cash Flow Balance</span>
                    <span className="text-lg font-extrabold text-indigo-700 font-mono">
                      ETB {(briefData.metrics.cashFlow?.netBalance || 0).toFixed(2)}
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">inflow vs outflow</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
