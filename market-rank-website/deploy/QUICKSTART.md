# 快速部署指南

## 5 分钟完成部署

### 1. 上传代码（本地执行）

```bash
# 将整个项目上传到服务器
scp -r market-rank-website root@你的服务器IP:/opt/
```

### 2. SSH 登录服务器并执行部署

```bash
ssh root@你的服务器IP

cd /opt/market-rank-website/deploy

# 第一步：环境检查（可选）
./check-env.sh

# 第二步：一键部署
./deploy.sh
```

### 3. 访问网站

打开浏览器访问：`http://你的服务器IP`

---

## 常用操作

### 查看服务状态
```bash
./health-check.sh
```

### 更新代码
```bash
# 上传新代码后执行
./update.sh
```

### 管理后端服务
```bash
# 查看状态
pm2 status

# 查看日志
pm2 logs market-rank-api

# 重启
pm2 restart market-rank-api
```

---

## 配置修改

### 修改 API 密钥

```bash
nano /opt/market-rank-website/server/.env
# 修改 API_KEY=你的新密钥

pm2 restart market-rank-api
```

### 启用 HTTPS

```bash
# 安装证书（需要有域名指向服务器）
certbot --nginx -d 你的域名.com
```

---

## 目录结构

```
/opt/market-rank-website/
├── server/              # 后端代码
│   ├── data.db         # SQLite 数据库
│   └── .env            # 配置文件
├── web/                # 前端代码
│   └── dist/           # 构建后的文件
├── logs/               # 日志文件
└── deploy/             # 部署脚本
```

---

## 故障排查

| 问题 | 解决方法 |
|------|----------|
| 网站打不开 | 检查 Nginx: `systemctl status nginx` |
| API 无响应 | 检查后端: `pm2 logs market-rank-api` |
| 插件上传失败 | 检查 API_KEY 和防火墙 |

---

更多详细信息请查看 [README.md](./README.md)
