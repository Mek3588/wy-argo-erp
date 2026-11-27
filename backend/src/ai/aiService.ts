import { AiLlmService, ChatMessage } from './aiLlm';
import { AiToolsService } from './aiTools';

export class AiService {
  private readonly llm: AiLlmService;
  private readonly tools: AiToolsService;

  constructor() {
    this.llm = new AiLlmService();
    this.tools = new AiToolsService();
  }

  /**
   * Main conversational Copilot entrypoint
   */
  async handleChat(
    query: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }> = [],
    userRole = 'MANAGER',
  ) {
    const qLower = query.toLowerCase().trim();
    let category = 'GENERAL_OPERATIONS';
    let toolContextData: Record<string, any> = {};
    const suggestedActions: string[] = [];

    // Robust intent matching
    const isExpiry = /(expir|batch|spoil|shelf|sour|curdl|waste|fefo|rotten|damage)/i.test(qLower);
    const isSales = /(sale|sells|sell|sold|revenue|money|income|turnover|earning|tender|telebirr|ebirr)/i.test(qLower);
    const isExpense = /(expens|voucher|bill|receipt|disburs|payout|petty|cost|procure)/i.test(qLower);
    const isInventory = /(stock|inventor|product|warehouse|depot|quantity|count|available|onhand|shortage)/i.test(qLower);
    const isCashFlow = /(cashflow|cash flow|inflow|outflow|ledger|balance)/i.test(qLower);

    if (isExpiry) {
      category = 'EXPIRY_ALERT';
      const expiring = this.tools.getExpiringBatches(7);
      const promotions = this.tools.recommendMarkdownPromotions();
      toolContextData = { expiringBatches: expiring, markdownRecommendations: promotions };
      suggestedActions.push('Apply near-expiry discount', 'Inspect cold-storage temperatures', 'Prioritize FEFO dispatch');
    } else if (isSales) {
      category = 'SALES_SUMMARY';
      const salesData = this.tools.getSalesSummary();
      toolContextData = salesData;
      suggestedActions.push('View branch revenue', 'Export daily sales report', 'Audit cash vs Telebirr tenders');
    } else if (isExpense) {
      category = 'EXPENSE_AUDIT';
      const expenseData = this.tools.getExpenseSummary();
      toolContextData = expenseData;
      suggestedActions.push('Review milk procurement costs', 'Inspect utility expenses', 'Verify vendor receipts');
    } else if (isInventory) {
      category = 'INVENTORY_LEVELS';
      const inventory = this.tools.getInventoryOverview();
      toolContextData = inventory;
      suggestedActions.push('Restock low-stock products', 'Requisition raw milk', 'Audit warehouse inventory');
    } else if (isCashFlow) {
      category = 'CASH_FLOW';
      const cash = this.tools.getCashFlowSnapshot();
      toolContextData = cash;
      suggestedActions.push('View ledger transactions', 'Reconcile cash balance', 'Audit disbursements');
    } else {
      // General operational snapshot
      const sales = this.tools.getSalesSummary();
      const expiring = this.tools.getExpiringBatches(5);
      const inventory = this.tools.getInventoryOverview();
      toolContextData = {
        todayOverview: {
          totalSalesCount: sales.totalSalesCount,
          totalRevenue: sales.totalAmount,
          tenders: sales.tenders,
          nearExpiryBatchesCount: expiring.length,
          totalActiveProducts: inventory.totalActiveProducts,
          totalStockUnits: inventory.totalStockUnits,
        },
      };
      suggestedActions.push('Check expiring dairy batches', 'Summarize today\'s revenue', 'View low stock products');
    }

    // Format human-readable verified facts for Qwen
    const formattedFacts = this.formatContextForPrompt(category, toolContextData);

    const systemPrompt = `You are the AI Operations Copilot for WY Argo Dairy Industries ERP.
Answer the user's inquiry directly, accurately, and professionally using the verified live operational facts below.

Instructions:
1. State the key figures immediately (e.g. total revenue, transaction count, breakdown).
2. Never ask the user to provide database context or dates. You already have access to the live system data.
3. Be concise (2-4 sentences or a clean bulleted summary).
4. Monetary values are in ETB (Ethiopian Birr).
User Role: ${userRole}

VERIFIED LIVE OPERATIONAL FACTS:
${formattedFacts}`;

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      ...history.slice(-4).map((h) => ({ role: h.role, content: h.content })),
      { role: 'user', content: query },
    ];

    const reply = await this.llm.chatCompletion(messages, { temperature: 0.2 });

    return {
      reply,
      category,
      suggestedActions,
      dataContext: toolContextData,
    };
  }

  /**
   * Daily Executive AI Brief generator
   */
  async getDailyExecutiveBrief(): Promise<{
    date: string;
    summaryMarkdown: string;
    metrics: Record<string, any>;
  }> {
    const today = new Date().toISOString().split('T')[0];
    const sales = this.tools.getSalesSummary(today);
    const expiring = this.tools.getExpiringBatches(5);
    const inventory = this.tools.getInventoryOverview();
    const expenses = this.tools.getExpenseSummary(today);
    const cash = this.tools.getCashFlowSnapshot();

    const metrics = {
      date: today,
      sales: {
        totalAmount: sales.totalAmount,
        totalCount: sales.totalSalesCount,
        tenders: sales.tenders,
      },
      expiringBatchesCount: expiring.length,
      criticalBatchesCount: expiring.filter((b) => b.riskLevel === 'CRITICAL').length,
      lowStockProductsCount: inventory.lowStockItems.length,
      expensesTotal: expenses.totalAmount,
      cashFlow: cash,
    };

    const briefPrompt = `You are the Chief Dairy Operations Analyst. Generate an executive morning brief summarizing daily performance, operational risks, and immediate action items based on the provided metrics. Keep it under 200 words. Format with clean headers and bullet points. Never ask the user to provide data.

Key Metrics for ${today}:
- Sales: ${sales.totalSalesCount} orders, ETB ${sales.totalAmount.toFixed(2)} (Cash: ETB ${sales.tenders.CASH || 0}, Telebirr: ETB ${sales.tenders.TELEBIRR || 0}, Bank: ETB ${sales.tenders.BANK_TRANSFER || 0})
- Batch Expiry Risk: ${expiring.length} batches expiring within 5 days (${metrics.criticalBatchesCount} critical in ≤ 48 hours)
- Low Stock Items: ${inventory.lowStockItems.length} products below min stock
- Today Expenses: ETB ${expenses.totalAmount.toFixed(2)} (${expenses.totalCount} expense vouchers)
- Net Cash Inflow/Outflow: Net Balance ETB ${cash.netBalance.toFixed(2)}`;

    let summaryMarkdown = '';
    try {
      summaryMarkdown = await this.llm.chatCompletion([
        { role: 'system', content: 'You are the Chief Dairy Operations Analyst.' },
        { role: 'user', content: briefPrompt },
      ], { temperature: 0.3 });
    } catch {
      summaryMarkdown = `### 🥛 Executive Dairy Operations Brief (${today})
- **Sales & Revenue**: Recorded **${sales.totalSalesCount}** transactions totaling **ETB ${sales.totalAmount.toFixed(2)}**.
- **Cold Chain & Freshness**: **${expiring.length}** perishable batches approaching expiry. Prioritize FEFO dispatch.
- **Stock Alert**: **${inventory.lowStockItems.length}** items are below safe buffer stock levels.
- **Disbursements**: Operating expenses for today stand at **ETB ${expenses.totalAmount.toFixed(2)}**.`;
    }

    return {
      date: today,
      summaryMarkdown,
      metrics,
    };
  }

  /**
   * Spoilage risk analysis & dynamic markdown promotions
   */
  getSpoilageRiskAudit() {
    const batches = this.tools.getExpiringBatches(7);
    const promotions = this.tools.recommendMarkdownPromotions();
    const highRiskCount = batches.filter((b) => b.riskLevel === 'CRITICAL').length;

    return {
      auditTimestamp: new Date().toISOString(),
      totalMonitoredBatches: batches.length,
      highRiskBatchesCount: highRiskCount,
      batches,
      markdownRecommendations: promotions,
    };
  }

  /**
   * Check LLM health
   */
  async getLlmHealth() {
    return this.llm.checkHealth();
  }

  /**
   * Format structured facts into clear text for Qwen 1.5B/1.7B
   */
  private formatContextForPrompt(category: string, data: Record<string, any>): string {
    const lines: string[] = [];

    if (category === 'SALES_SUMMARY' && data.totalSalesCount !== undefined) {
      lines.push(`TODAY'S SALES & REVENUE DATA:`);
      lines.push(`- Total Completed Transactions: ${data.totalSalesCount}`);
      lines.push(`- Total Net Sales / Revenue: ETB ${(data.totalAmount || 0).toFixed(2)}`);
      lines.push(`- Tender Breakdown:`);
      lines.push(`  * Cash: ETB ${(data.tenders?.CASH || 0).toFixed(2)}`);
      lines.push(`  * Telebirr: ETB ${(data.tenders?.TELEBIRR || 0).toFixed(2)}`);
      lines.push(`  * Bank Transfer: ETB ${(data.tenders?.BANK_TRANSFER || 0).toFixed(2)}`);
      lines.push(`  * Credit / Receivables: ETB ${(data.tenders?.CREDIT || 0).toFixed(2)}`);
      lines.push(`  * Ebirr: ETB ${(data.tenders?.EBIRR || 0).toFixed(2)}`);

      if (data.recentSales && data.recentSales.length > 0) {
        lines.push(`\nRECENT TRANSACTIONS:`);
        data.recentSales.slice(0, 3).forEach((s: any) => {
          lines.push(`- Order ${s.sale_code}: ${s.customer} | ETB ${s.amount} (${s.payment})`);
        });
      }
    } else if (category === 'EXPIRY_ALERT') {
      const batches = data.expiringBatches || [];
      lines.push(`FEFO EXPIRING BATCHES (Next 7 Days):`);
      lines.push(`- Total Expiring Batches: ${batches.length}`);
      batches.forEach((b: any) => {
        lines.push(`- Batch ${b.batchNumber}: ${b.productName} | Qty: ${b.currentQuantity} ${b.unit} | Expires in ${b.daysRemaining} days (${b.expiryDate}) [${b.riskLevel}]`);
      });
      if (data.markdownRecommendations && data.markdownRecommendations.length > 0) {
        lines.push(`\nRECOMMENDED PROMOTIONAL MARKDOWNS:`);
        data.markdownRecommendations.forEach((m: any) => {
          lines.push(`- ${m.productName} (Batch ${m.batchNumber}): Apply ${m.discountPercent}% OFF (New Price: ETB ${m.discountedPrice})`);
        });
      }
    } else if (category === 'EXPENSE_AUDIT') {
      lines.push(`TODAY'S OPERATING EXPENSES:`);
      lines.push(`- Total Expenses: ETB ${(data.totalAmount || 0).toFixed(2)} (${data.totalCount || 0} vouchers)`);
      if (data.categories && data.categories.length > 0) {
        lines.push(`- Category Breakdown:`);
        data.categories.forEach((c: any) => {
          lines.push(`  * ${c.category}: ETB ${c.total.toFixed(2)} (${c.count} items)`);
        });
      }
    } else if (category === 'INVENTORY_LEVELS') {
      lines.push(`DAIRY INVENTORY OVERVIEW:`);
      lines.push(`- Active Products: ${data.totalActiveProducts || 0}`);
      lines.push(`- Total Stock Units: ${data.totalStockUnits || 0}`);
      if (data.lowStockItems && data.lowStockItems.length > 0) {
        lines.push(`- Low Stock Warnings:`);
        data.lowStockItems.forEach((item: any) => {
          lines.push(`  * ${item.name}: ${item.onHand} ${item.unit} (Min: ${item.minLevel})`);
        });
      }
    } else if (category === 'CASH_FLOW') {
      lines.push(`CASH FLOW LEDGER:`);
      lines.push(`- Total Inflow: ETB ${(data.totalInflow || 0).toFixed(2)}`);
      lines.push(`- Total Outflow: ETB ${(data.totalOutflow || 0).toFixed(2)}`);
      lines.push(`- Net Balance: ETB ${(data.netBalance || 0).toFixed(2)}`);
    } else if (data.todayOverview) {
      const o = data.todayOverview;
      lines.push(`ENTERPRISE SNAPSHOT FOR TODAY:`);
      lines.push(`- Total Sales: ${o.totalSalesCount} orders (ETB ${(o.totalRevenue || 0).toFixed(2)})`);
      lines.push(`- Payments: Cash ETB ${o.tenders?.CASH || 0}, Telebirr ETB ${o.tenders?.TELEBIRR || 0}, Bank ETB ${o.tenders?.BANK_TRANSFER || 0}`);
      lines.push(`- Batches Expiring Soon: ${o.nearExpiryBatchesCount}`);
      lines.push(`- Total Stock Units on Hand: ${o.totalStockUnits}`);
    }

    return lines.length > 0 ? lines.join('\n') : JSON.stringify(data, null, 2);
  }
}
