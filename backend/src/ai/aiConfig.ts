export interface AiConfig {
  baseUrl: string;
  model: string;
  temperature: number;
  timeoutMs: number;
  mockFallback: boolean;
}

export const getAiConfig = (): AiConfig => ({
  baseUrl: process.env.LLM_BASE_URL || 'http://localhost:11434/v1',
  model: process.env.LLM_MODEL || 'qwen2.5:1.5b',
  temperature: parseFloat(process.env.LLM_TEMPERATURE || '0.2'),
  timeoutMs: parseInt(process.env.LLM_TIMEOUT_MS || '45000', 10),
  mockFallback: process.env.LLM_MOCK_FALLBACK !== 'false',
});
