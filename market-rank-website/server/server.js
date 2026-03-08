/**
 * Market Rank Data Visualization Website - Server
 * 生意参谋数据展示网站后端
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
require('dotenv').config();

const { testConnection } = require('./db');
const uploadRoutes = require('./routes/upload');
const dashboardRoutes = require('./routes/dashboard');
const categoryRoutes = require('./routes/categories');

const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(helmet()); // 安全头
app.use(compression()); // 压缩
app.use(morgan('dev')); // 日志
app.use(express.json({ limit: '10mb' })); // JSON解析
app.use(express.urlencoded({ extended: true }));

// CORS配置
const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:5173'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
};
app.use(cors(corsOptions));

// API密钥验证中间件
const apiKeyAuth = (req, res, next) => {
  // 公开接口跳过验证
  const publicPaths = ['/api/v1/dashboard', '/api/v1/categories'];
  if (publicPaths.some(path => req.path.startsWith(path))) {
    return next();
  }

  const apiKey = req.headers.authorization?.replace('Bearer ', '');
  if (!apiKey || apiKey !== process.env.API_KEY) {
    return res.status(401).json({ error: 'Unauthorized: Invalid API Key' });
  }
  next();
};
app.use('/api/v1', apiKeyAuth);

// 路由
app.use('/api/v1/upload', uploadRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/categories', categoryRoutes);

// 健康检查
app.get('/health', async (req, res) => {
  const dbConnected = await testConnection();
  res.json({
    status: dbConnected ? 'ok' : 'error',
    timestamp: new Date().toISOString(),
    database: dbConnected ? 'connected' : 'disconnected'
  });
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 启动服务器
async function start() {
  const dbConnected = await testConnection();
  if (!dbConnected) {
    console.warn('⚠️ 数据库连接失败，服务器将继续运行...');
  }

  app.listen(PORT, () => {
    console.log(`
🚀 Server running on http://localhost:${PORT}

📚 API Endpoints:
  POST  /api/v1/upload         - 上传数据（插件用）
  GET   /api/v1/dashboard/hot-products   - 热销商品
  GET   /api/v1/dashboard/hot-shops      - 热销店铺
  GET   /api/v1/dashboard/keywords       - 关键词排行
  GET   /api/v1/dashboard/overview       - 数据概览
  GET   /api/v1/categories               - 类目列表
    `);
  });
}

start();
