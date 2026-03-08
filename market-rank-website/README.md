# 生意参谋数据分析平台

一个用于展示和分析生意参谋排行数据的数据可视化网站。

## 项目结构

```
market-rank-website/
├── server/                 # Node.js 后端 API
│   ├── server.js          # 主服务入口
│   ├── db.js              # 数据库连接
│   ├── .env.example       # 环境变量模板
│   ├── package.json
│   └── routes/
│       ├── upload.js      # 数据上传接口
│       ├── dashboard.js   # 数据展示接口
│       └── categories.js  # 类目管理接口
├── database/
│   └── schema.sql         # 数据库结构
├── web/                   # Vue3 前端
│   ├── index.html
│   ├── vite.config.js
│   ├── package.json
│   └── src/
│       ├── main.js
│       ├── App.vue
│       ├── style.css
│       ├── router/
│       ├── components/
│       ├── views/
│       └── utils/
└── README.md
```

## 快速开始

### 1. 安装数据库

```bash
# 导入数据库结构
mysql -u root -p < database/schema.sql
```

### 2. 启动后端服务

```bash
cd server
cp .env.example .env
# 编辑 .env 配置数据库连接
npm install
npm start
```

后端服务将在 http://localhost:3000 启动

### 3. 启动前端

```bash
cd web
npm install
npm run dev
```

前端将在 http://localhost:5173 启动

## 功能特性

- **数据概览**: 总览数据统计、热门关键词、排名分布
- **热销商品**: 商品排行展示、趋势对比、关键词分析
- **热销店铺**: 店铺排行、商品统计、最佳商品展示
- **关键词排行**: 热门关键词云、出现频率分析
- **趋势分析**: 店铺/商品历史趋势图表

## 数据上传

插件上传数据接口:

```bash
POST http://localhost:3000/api/v1/upload
Authorization: Bearer your_api_key
Content-Type: application/json

{
  "rankType": "交易",
  "categoryName": "手机",
  "categoryPath": "数码/手机",
  "crawlDate": "2024-01-01",
  "products": [...]
}
```

## 技术栈

- **后端**: Node.js + Express + MySQL
- **前端**: Vue 3 + Element Plus + ECharts
- **构建工具**: Vite
