import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initializeDatabase } from './db/database';
import authRoutes from './routes/authRoutes';
import userRoutes from './routes/userRoutes';
import inventoryRoutes from './routes/inventoryRoutes';
import salesRoutes from './routes/salesRoutes';
import expenseRoutes from './routes/expenseRoutes';
import cashflowRoutes from './routes/cashflowRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import supplierRoutes from './routes/supplierRoutes';
import customerRoutes from './routes/customerRoutes';
import aiRoutes from './ai/aiRoutes';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Request logger middleware
app.use((req, res, next) => {
  const start = Date.now();
  const timestamp = new Date().toISOString();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '-';
    console.log(`[${timestamp}] ${req.method} ${req.originalUrl} ${res.statusCode} (${duration}ms) [${ip}]`);
  });
  next();
});

// Middleware
app.use(cors());
app.use(express.json());

// Initialize DB schema & seed data
initializeDatabase();

// Route Handlers
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/cashflow', cashflowRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/ai', aiRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'WY Argo Dairy ERP API',
    aiEnabled: true,
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🥛 [STARTUP] WY Argo Dairy ERP Backend running on http://0.0.0.0:${PORT}`);
  console.log(`✅ [READY] Database initialized and routes mounted.`);
  console.log(`🤖 [AI] Local AI Copilot routes mounted at /api/ai`);
  console.log(`📡 [LOGGING] Request logger active.`);
});


