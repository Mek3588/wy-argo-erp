import { db } from '../db/database';

export interface DailySalesSummary {
  date: string;
  totalSalesCount: number;
  totalAmount: number;
  subtotal: number;
  discount: number;
  tenders: Record<string, number>;
  topProducts: Array<{ name: string; quantity: number; revenue: number }>;
  recentSales: Array<{ sale_code: string; customer: string; payment: string; amount: number; time: string }>;
}

export interface ExpiringBatchInfo {
  id: number;
  batchNumber: string;
  productId: number;
  productName: string;
  category: string;
  unit: string;
  currentQuantity: number;
  unitPrice: number;
  costPerUnit: number;
  expiryDate: string;
  daysRemaining: number;
  riskLevel: 'CRITICAL' | 'WARNING' | 'MONITORED';
}

export interface MarkdownRecommendation {
  batchId: number;
  batchNumber: string;
  productId: number;
  productName: string;
  daysRemaining: number;
  currentStock: number;
  originalPrice: number;
  discountPercent: number;
  discountedPrice: number;
  reason: string;
}

export interface InventorySnapshot {
  totalActiveProducts: number;
  totalStockUnits: number;
  categories: Array<{ category: string; productCount: number; stockQty: number }>;
  lowStockItems: Array<{ id: number; name: string; category: string; unit: string; minLevel: number; onHand: number }>;
}

export interface ExpenseSnapshot {
  date: string;
  totalCount: number;
  totalAmount: number;
  categories: Array<{ category: string; count: number; total: number }>;
}

export class AiToolsService {
  /**
   * Aggregate sales and payment methods for today or a specific date
   */
  getSalesSummary(dateStr?: string): DailySalesSummary {
    const targetDate = dateStr || new Date().toISOString().split('T')[0];

    const row = db.prepare(`
      SELECT 
        COUNT(*) as total_count,
        COALESCE(SUM(total_amount), 0) as total_amount,
        COALESCE(SUM(subtotal), 0) as subtotal,
        COALESCE(SUM(discount), 0) as discount
      FROM sales 
      WHERE DATE(created_at) = DATE(?)
    `).get(targetDate) as any;

    const paymentRows = db.prepare(`
      SELECT payment_method, COUNT(*) as count, COALESCE(SUM(total_amount), 0) as amount
      FROM sales
      WHERE DATE(created_at) = DATE(?)
      GROUP BY payment_method
    `).all(targetDate) as any[];

    const tenders: Record<string, number> = {
      CASH: 0,
      TELEBIRR: 0,
      BANK_TRANSFER: 0,
      CREDIT: 0,
      EBIRR: 0,
    };
    paymentRows.forEach((p) => {
      tenders[p.payment_method] = Number(p.amount) || 0;
    });

    const topProducts = db.prepare(`
      SELECT p.name as name, SUM(si.quantity) as quantity, SUM(si.subtotal) as revenue
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.id
      JOIN products p ON si.product_id = p.id
      WHERE DATE(s.created_at) = DATE(?)
      GROUP BY si.product_id
      ORDER BY quantity DESC LIMIT 5
    `).all(targetDate) as any[];

    const recentSales = db.prepare(`
      SELECT sale_code, customer_name as customer, payment_method as payment, total_amount as amount, created_at as time
      FROM sales
      WHERE DATE(created_at) = DATE(?)
      ORDER BY id DESC LIMIT 5
    `).all(targetDate) as any[];

    return {
      date: targetDate,
      totalSalesCount: row?.total_count || 0,
      totalAmount: row?.total_amount || 0,
      subtotal: row?.subtotal || 0,
      discount: row?.discount || 0,
      tenders,
      topProducts: topProducts.map((p) => ({
        name: p.name,
        quantity: Number(p.quantity) || 0,
        revenue: Number(p.revenue) || 0,
      })),
      recentSales: recentSales.map((s) => ({
        sale_code: s.sale_code,
        customer: s.customer || 'Walk-in',
        payment: s.payment,
        amount: Number(s.amount) || 0,
        time: s.time,
      })),
    };
  }

  /**
   * Monitor perishable dairy batches nearing expiration (FEFO priority)
   */
  getExpiringBatches(daysAhead = 7): ExpiringBatchInfo[] {
    const rows = db.prepare(`
      SELECT 
        b.id,
        b.batch_number,
        b.current_quantity,
        b.production_date,
        b.expiry_date,
        b.cost_per_unit,
        b.status,
        p.id as product_id,
        p.name as product_name,
        p.category,
        p.unit,
        p.unit_price,
        CAST(ROUND(julianday(b.expiry_date) - julianday('now')) AS INTEGER) as days_remaining
      FROM batches b
      JOIN products p ON b.product_id = p.id
      WHERE b.status = 'ACTIVE' 
        AND b.current_quantity > 0 
        AND b.expiry_date <= DATE('now', '+' || ? || ' days')
      ORDER BY b.expiry_date ASC
    `).all(daysAhead) as any[];

    return rows.map((r) => {
      const days = Number(r.days_remaining) || 0;
      let riskLevel: 'CRITICAL' | 'WARNING' | 'MONITORED' = 'MONITORED';
      if (days <= 2) riskLevel = 'CRITICAL';
      else if (days <= 5) riskLevel = 'WARNING';

      return {
        id: r.id,
        batchNumber: r.batch_number,
        productId: r.product_id,
        productName: r.product_name,
        category: r.category,
        unit: r.unit,
        currentQuantity: Number(r.current_quantity) || 0,
        unitPrice: Number(r.unit_price) || 0,
        costPerUnit: Number(r.cost_per_unit) || 0,
        expiryDate: r.expiry_date,
        daysRemaining: Math.max(0, days),
        riskLevel,
      };
    });
  }

  /**
   * Dynamic FEFO promotional discount recommendations
   */
  recommendMarkdownPromotions(): MarkdownRecommendation[] {
    const batches = this.getExpiringBatches(5);

    return batches.map((b) => {
      let discountPercent = 10;
      let reason = 'Batches nearing shelf-life limit (4-5 days): gentle promotional discount to accelerate turnover.';

      if (b.daysRemaining <= 1) {
        discountPercent = 35;
        reason = 'URGENT: Shelf-life expires within 24 hours. Deep clearance discount recommended to avert zero-salvage spoilage write-off.';
      } else if (b.daysRemaining <= 3) {
        discountPercent = 25;
        reason = 'HIGH RISK: 2-3 days until expiry. Apply 25% promotional markdown under FEFO clearance policy.';
      }

      const discountedPrice = Math.max(b.costPerUnit, Math.round(b.unitPrice * (1 - discountPercent / 100) * 100) / 100);

      return {
        batchId: b.id,
        batchNumber: b.batchNumber,
        productId: b.productId,
        productName: b.productName,
        daysRemaining: b.daysRemaining,
        currentStock: b.currentQuantity,
        originalPrice: b.unitPrice,
        discountPercent,
        discountedPrice,
        reason,
      };
    });
  }

  /**
   * General inventory health and low-stock overview
   */
  getInventoryOverview(): InventorySnapshot {
    const totalActiveProducts = (db.prepare(`SELECT COUNT(*) as count FROM products WHERE is_active = 1`).get() as any)?.count || 0;
    const totalStockUnits = (db.prepare(`SELECT COALESCE(SUM(current_quantity), 0) as units FROM batches WHERE status = 'ACTIVE'`).get() as any)?.units || 0;

    const categories = db.prepare(`
      SELECT p.category, COUNT(DISTINCT p.id) as productCount, COALESCE(SUM(b.current_quantity), 0) as stockQty
      FROM products p
      LEFT JOIN batches b ON p.id = b.product_id AND b.status = 'ACTIVE'
      WHERE p.is_active = 1
      GROUP BY p.category
    `).all() as any[];

    const lowStockItems = db.prepare(`
      SELECT p.id, p.name, p.category, p.unit, p.min_stock_level as minLevel, COALESCE(SUM(b.current_quantity), 0) as onHand
      FROM products p
      LEFT JOIN batches b ON p.id = b.product_id AND b.status = 'ACTIVE'
      WHERE p.is_active = 1
      GROUP BY p.id
      HAVING onHand <= p.min_stock_level
      ORDER BY onHand ASC
    `).all() as any[];

    return {
      totalActiveProducts,
      totalStockUnits: Number(totalStockUnits) || 0,
      categories: categories.map((c) => ({
        category: c.category,
        productCount: Number(c.productCount) || 0,
        stockQty: Number(c.stockQty) || 0,
      })),
      lowStockItems: lowStockItems.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        unit: item.unit,
        minLevel: Number(item.minLevel) || 0,
        onHand: Number(item.onHand) || 0,
      })),
    };
  }

  /**
   * Daily Operating Expense Summary
   */
  getExpenseSummary(dateStr?: string): ExpenseSnapshot {
    const targetDate = dateStr || new Date().toISOString().split('T')[0];

    const row = db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total
      FROM expenses
      WHERE DATE(expense_date) = DATE(?)
    `).get(targetDate) as any;

    const categories = db.prepare(`
      SELECT category, COUNT(*) as count, COALESCE(SUM(amount), 0) as total
      FROM expenses
      WHERE DATE(expense_date) = DATE(?)
      GROUP BY category
      ORDER BY total DESC
    `).all(targetDate) as any[];

    return {
      date: targetDate,
      totalCount: row?.count || 0,
      totalAmount: Number(row?.total) || 0,
      categories: categories.map((c) => ({
        category: c.category,
        count: Number(c.count) || 0,
        total: Number(c.total) || 0,
      })),
    };
  }

  /**
   * Cash Flow summary snapshot
   */
  getCashFlowSnapshot() {
    const row = db.prepare(`
      SELECT 
        COALESCE(SUM(CASE WHEN type = 'IN' THEN amount ELSE 0 END), 0) as total_in,
        COALESCE(SUM(CASE WHEN type = 'OUT' THEN amount ELSE 0 END), 0) as total_out
      FROM cash_transactions
    `).get() as any;

    const totalIn = Number(row?.total_in) || 0;
    const totalOut = Number(row?.total_out) || 0;

    return {
      totalInflow: totalIn,
      totalOutflow: totalOut,
      netBalance: totalIn - totalOut,
    };
  }
}
