import { db, initializeDatabase } from './database';

export function seedDemoData() {
  initializeDatabase();

  const productCount = (db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number }).count;
  if (productCount > 0) {
    console.log('ℹ️ Products already exist. Skipping demo product seeding.');
    return;
  }

  console.log('🌱 Seeding demo products, batches, sales, and expenses for WY Argo Dairy ERP...');

  const insertProduct = db.prepare(`
    INSERT INTO products (sku, name, category, unit, min_stock_level, unit_cost, unit_price, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const pMilk = insertProduct.run('MILK-1L', 'Fresh Pasteurized Whole Milk 1L', 'Milk', 'Bottle', 20, 65, 90, 'Grade-A chilled pasteurized fresh cow milk').lastInsertRowid as number;
  const pButter = insertProduct.run('BUTTER-500G', 'Pure Churned Dairy Butter 500g', 'Butter', 'Pack', 10, 240, 340, 'Traditional salted table butter').lastInsertRowid as number;
  const pYogurt = insertProduct.run('YOGURT-500ML', 'Natural Probiotic Plain Yogurt 500ml', 'Yogurt', 'Bottle', 15, 60, 95, 'Creamy fermented probiotic yogurt').lastInsertRowid as number;
  const pCheese = insertProduct.run('AYIB-1KG', 'Fresh Traditional Ayib Cottage Cheese 1kg', 'Cheese', 'Kg', 10, 180, 260, 'Traditional Ethiopian soft cottage cheese').lastInsertRowid as number;

  console.log('✅ Seeded 4 dairy products');

  // Batches
  const exp2Days = new Date();
  exp2Days.setDate(exp2Days.getDate() + 2);
  const exp6Days = new Date();
  exp6Days.setDate(exp6Days.getDate() + 6);
  const exp4Days = new Date();
  exp4Days.setDate(exp4Days.getDate() + 4);
  const exp14Days = new Date();
  exp14Days.setDate(exp14Days.getDate() + 14);

  const insertBatch = db.prepare(`
    INSERT INTO batches (product_id, batch_number, initial_quantity, current_quantity, production_date, expiry_date, cost_per_unit, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
  `);

  const bMilk1 = insertBatch.run(pMilk, 'BATCH-M01', 50, 35, new Date().toISOString().split('T')[0], exp2Days.toISOString().split('T')[0], 65).lastInsertRowid as number;
  insertBatch.run(pMilk, 'BATCH-M02', 120, 120, new Date().toISOString().split('T')[0], exp6Days.toISOString().split('T')[0], 65);
  const bYogurt1 = insertBatch.run(pYogurt, 'BATCH-Y01', 60, 50, new Date().toISOString().split('T')[0], exp4Days.toISOString().split('T')[0], 60).lastInsertRowid as number;
  const bButter1 = insertBatch.run(pButter, 'BATCH-B01', 40, 35, new Date().toISOString().split('T')[0], exp14Days.toISOString().split('T')[0], 240).lastInsertRowid as number;
  insertBatch.run(pCheese, 'BATCH-C01', 25, 20, new Date().toISOString().split('T')[0], exp4Days.toISOString().split('T')[0], 180);

  console.log('✅ Seeded 5 active batches (including 2-day FEFO high-risk batch BATCH-M01)');

  // Sales for today
  const adminUser = db.prepare('SELECT id FROM users WHERE username = ?').get('admin') as { id: number };
  const userId = adminUser?.id || 1;

  const insertSale = db.prepare(`
    INSERT INTO sales (sale_code, customer_name, payment_method, payment_status, subtotal, discount, total_amount, paid_amount, due_amount, recorded_by_user_id)
    VALUES (?, ?, ?, 'PAID', ?, 0, ?, ?, 0, ?)
  `);

  const insertSaleItem = db.prepare(`
    INSERT INTO sale_items (sale_id, product_id, batch_id, quantity, unit_price, subtotal)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  // Sale 1: Walk-in Cash
  const s1 = insertSale.run('SO-DEMO-001', 'Walk-in Customer', 'CASH', 450, 450, 450, userId).lastInsertRowid as number;
  insertSaleItem.run(s1, pMilk, bMilk1, 5, 90, 450);

  // Sale 2: Hotel Telebirr
  const s2 = insertSale.run('SO-DEMO-002', 'Bole Sky Hotel & Restaurant', 'TELEBIRR', 3500, 3500, 3500, userId).lastInsertRowid as number;
  insertSaleItem.run(s2, pMilk, bMilk1, 10, 90, 900);
  insertSaleItem.run(s2, pButter, bButter1, 5, 340, 1700);
  insertSaleItem.run(s2, pYogurt, bYogurt1, 10, 90, 900);

  // Sale 3: Supermarket Bank Transfer
  const s3 = insertSale.run('SO-DEMO-003', 'Fresh Corner Supermarket', 'BANK_TRANSFER', 950, 950, 950, userId).lastInsertRowid as number;
  insertSaleItem.run(s3, pYogurt, bYogurt1, 10, 95, 950);

  console.log('✅ Seeded 3 sales orders for today totaling ETB 4,900.00 (Cash ETB 450, Telebirr ETB 3,500, Bank Transfer ETB 950)');

  // Expenses for today
  const insertExpense = db.prepare(`
    INSERT INTO expenses (expense_code, title, category, amount, expense_date, payment_method, vendor_name, recorded_by_user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertExpense.run('EXP-DEMO-001', 'Morning Raw Whole Milk Procurement (130L)', 'RAW_MILK_PROCUREMENT', 8450, new Date().toISOString().split('T')[0], 'BANK_TRANSFER', 'Sululta Dairy Farmers Co-op', userId);
  insertExpense.run('EXP-DEMO-002', 'Cold Chain Chiller Electricity Tariff', 'COLD_CHAIN_ELECTRICITY', 2150, new Date().toISOString().split('T')[0], 'TELEBIRR', 'Ethiopian Electric Utility', userId);
  insertExpense.run('EXP-DEMO-003', 'Milk Pouch Tamper-Evident Seals (Roll)', 'PACKAGING_MATERIALS', 1200, new Date().toISOString().split('T')[0], 'CASH', 'Ethio Pack & Print Ltd', userId);

  console.log('✅ Seeded 3 operating expenses for today totaling ETB 11,800.00');

  // Cash Ledger Entries
  const insertCash = db.prepare(`
    INSERT INTO cash_transactions (type, source, amount, payment_method, description, recorded_by_user_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertCash.run('IN', 'SALE', 450, 'CASH', 'Cash counter retail sale SO-DEMO-001', userId);
  insertCash.run('IN', 'SALE', 3500, 'TELEBIRR', 'Telebirr merchant payment SO-DEMO-002', userId);
  insertCash.run('IN', 'SALE', 950, 'BANK_TRANSFER', 'CBE Direct transfer SO-DEMO-003', userId);
  insertCash.run('OUT', 'EXPENSE', 1200, 'CASH', 'Disbursement for packaging materials EXP-DEMO-003', userId);
  insertCash.run('OUT', 'EXPENSE', 2150, 'TELEBIRR', 'Utility payment for cold chain chiller EXP-DEMO-002', userId);
  insertCash.run('OUT', 'EXPENSE', 8450, 'BANK_TRANSFER', 'Supplier bank wire for raw milk EXP-DEMO-001', userId);

  console.log('✅ Seeded cash flow transactions');
}

if (require.main === module) {
  seedDemoData();
}
