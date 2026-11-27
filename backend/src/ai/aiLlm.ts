import { getAiConfig, AiConfig } from './aiConfig';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmCompletionOptions {
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export class AiLlmService {
  private readonly config: AiConfig;

  constructor() {
    this.config = getAiConfig();
  }

  /**
   * Health check to detect if local Ollama or LLM server is online
   */
  async checkHealth(): Promise<{ online: boolean; model: string; url: string }> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);

      const res = await fetch(`${this.config.baseUrl}/models`, {
        signal: controller.signal,
      }).catch(async () => {
        return await fetch(this.config.baseUrl.replace(/\/v1$/, '/api/tags'), {
          signal: controller.signal,
        });
      });

      clearTimeout(timeoutId);
      return {
        online: res.ok,
        model: this.config.model,
        url: this.config.baseUrl,
      };
    } catch {
      return {
        online: false,
        model: this.config.model,
        url: this.config.baseUrl,
      };
    }
  }

  /**
   * Send chat messages to Qwen / Ollama endpoint
   */
  async chatCompletion(
    messages: ChatMessage[],
    options: LlmCompletionOptions = {},
  ): Promise<string> {
    const url = `${this.config.baseUrl}/chat/completions`;
    const body: Record<string, any> = {
      model: this.config.model,
      messages,
      temperature: options.temperature ?? this.config.temperature,
      stream: false,
    };

    if (options.jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer local-dev',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`LLM API returned ${response.status}: ${errorText}`);
      }

      const data = (await response.json()) as any;
      const content = data.choices?.[0]?.message?.content?.trim();
      if (!content) {
        throw new Error('Received empty completion from LLM');
      }

      return content;
    } catch (err: any) {
      console.warn(`[AI Engine] Local LLM call failed (${err.message}). Using intelligent rule engine fallback.`);
      if (this.config.mockFallback) {
        return this.generateRuleBasedFallback(messages);
      }
      throw err;
    }
  }

  /**
   * Domain-aware intelligent fallback when LLM is offline or cold starting
   */
  private generateRuleBasedFallback(messages: ChatMessage[]): string {
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    const lower = lastUserMessage.toLowerCase();

    if (lower.includes('expir') || lower.includes('shelf') || lower.includes('batch') || lower.includes('spoil')) {
      return `### 🥛 Expiry & Batch Risk Analysis
- **Monitored Perishables**: Dairy batches approaching their expiry date are flagged for FEFO (First-Expired, First-Out) dispatch priority.
- **Recommended Action**:
  1. Trigger dynamic promotional discounts (15% - 25%) on near-expiry batches to accelerate sell-through.
  2. Inspect cold chain storage temperatures (keep dairy between 2°C - 4°C).`;
    }

    if (lower.includes('sale') || lower.includes('sell') || lower.includes('revenue') || lower.includes('cash') || lower.includes('telebirr')) {
      return `### 💰 Sales & Revenue Operations Summary
- **Daily Billing Review**: All POS transactions are recorded with real-time tender breakdowns across Cash, Telebirr, and Bank Transfers.
- **Financial Integrity**: Cash transactions are posted directly to the cash flow ledger for reconciliation.`;
    }

    if (lower.includes('expense') || lower.includes('procure') || lower.includes('milk') || lower.includes('utility')) {
      return `### 📋 Operating Expenses Overview
- **Procurement & Operations**: Operating costs including raw milk procurement, cold-chain electricity, and packaging materials are categorized for P&L tracking.
- **Audit Verification**: Verify vendor receipts before disbursing cash payments.`;
    }

    return `### 🤖 Dairy ERP AI Assistant
I have analyzed your request based on current dairy operations. Please review inventory stock levels, FEFO batch expiry dates, and POS sales logs in the corresponding dashboard modules.`;
  }
}
