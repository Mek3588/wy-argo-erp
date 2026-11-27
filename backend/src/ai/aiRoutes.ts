import { Router, Request, Response } from 'express';
import { AiService } from './aiService';

const router = Router();
const aiService = new AiService();

/**
 * POST /api/ai/chat
 * Conversational operations copilot
 */
router.post('/chat', async (req: Request, res: Response): Promise<void> => {
  try {
    const { query, history } = req.body;
    if (!query || typeof query !== 'string') {
      res.status(400).json({ error: 'Query string is required' });
      return;
    }

    const userRole = (req as any).user?.role || 'MANAGER';
    const result = await aiService.handleChat(query, history || [], userRole);
    res.json(result);
  } catch (error: any) {
    console.error('Error in /api/ai/chat:', error);
    res.status(500).json({ error: error.message || 'Internal AI error' });
  }
});

/**
 * GET /api/ai/daily-brief
 * Morning executive brief
 */
router.get('/daily-brief', async (_req: Request, res: Response): Promise<void> => {
  try {
    const brief = await aiService.getDailyExecutiveBrief();
    res.json(brief);
  } catch (error: any) {
    console.error('Error in /api/ai/daily-brief:', error);
    res.status(500).json({ error: error.message || 'Failed to generate brief' });
  }
});

/**
 * GET /api/ai/spoilage-risk
 * Spoilage risk radar & discount markdown promotions
 */
router.get('/spoilage-risk', (_req: Request, res: Response): void => {
  try {
    const audit = aiService.getSpoilageRiskAudit();
    res.json(audit);
  } catch (error: any) {
    console.error('Error in /api/ai/spoilage-risk:', error);
    res.status(500).json({ error: error.message || 'Failed to audit spoilage risk' });
  }
});

/**
 * GET /api/ai/status
 * AI engine health check
 */
router.get('/status', async (_req: Request, res: Response): Promise<void> => {
  try {
    const health = await aiService.getLlmHealth();
    res.json(health);
  } catch (error: any) {
    res.status(500).json({ online: false, error: error.message });
  }
});

export default router;
