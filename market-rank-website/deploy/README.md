# Market Rank Website 部署指南

## 目录结构

```
deploy/
├── check-env.sh          # 环境检查脚本
├── deploy.sh             # 一键部署脚本
├── update.sh             # 更新脚本
├── nginx.conf            # Nginx 配置文件
├── ecosystem.config.js   # PM2 配置文件
└── README.md             # 本说明文档
```

## 快速开始

### 1. 上传代码到服务器

将 `market-rank-website` 项目上传到服务器的 `/opt/` 目录：

```bash
# 本地执行
scp -r market-rank-website root@your-server:/opt/
```

或者直接在服务器上拉取代码：

```bash
cd /opt
git clone your-repo-url market-rank-website
```

### 2. 运行环境检查

```bash
cd /opt/market-rank-website/deploy
sudo ./check-env.sh
```

### 3. 执行部署

```bash
sudo ./deploy.sh
```

部署完成后，访问 `http://your-server-ip` 即可看到网站。

---

## 详细部署步骤

### 环境要求

- **操作系统**: Ubuntu 18.04+, CentOS 7+, Debian 9+
- **内存**: 建议 2GB 及以上
- **磁盘**: 建议 10GB 可用空间
- **Node.js**: 18.x 或更高版本
- **Nginx**: 1.18.x 或更高版本

### 手动部署

如果不想使用自动化脚本，可以按以下步骤手动部署：

#### 1. 安装 Node.js 18+

```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# CentOS/RHEL
curl -fsSL https://rpm.nodesource.com/setup_18.x | bash -
sudo yum install -y nodejs
```

#### 2. 安装 PM2

```bash
sudo npm install -g pm2
```

#### 3. 安装 Nginx

```bash
# Ubuntu/Debian
sudo apt-get install nginx

# CentOS/RHEL
sudo yum install epel-release
sudo yum install nginx
```

#### 4. 部署后端

```bash
cd /opt/market-rank-website/server
npm install --production

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，修改 API_KEY 和其他配置
nano .env

# 启动服务
pm2 start server.js --name "market-rank-api"
pm2 save
pm2 startup
```

#### 5. 部署前端

```bash
cd /opt/market-rank-website/web
npm install
npm run build
```

#### 6. 配置 Nginx

```bash
# 复制配置文件
sudo cp /opt/market-rank-website/deploy/nginx.conf /etc/nginx/sites-available/market-rank

# 修改配置中的路径
sudo sed -i 's|/opt/market-rank-website|/opt/market-rank-website|g' /etc/nginx/sites-available/market-rank

# 启用站点
sudo ln -s /etc/nginx/sites-available/market-rank /etc/nginx/sites-enabled/

# 测试配置并重载
sudo nginx -t
sudo systemctl reload nginx
```

---

## 更新代码

当代码有更新时，使用更新脚本：

```bash
cd /opt/market-rank-website/deploy
sudo ./update.sh
```

或者只更新前端或后端：

```bash
# 仅更新前端
sudo ./update.sh -f

# 仅更新后端
sudo ./update.sh -b

# 指定源代码目录
sudo ./update.sh -s /path/to/source
```

---

## 常用命令

### PM2 管理

```bash
# 查看服务状态
pm2 list

# 查看后端日志
pm2 logs market-rank-api

# 重启后端
pm2 restart market-rank-api

# 停止后端
pm2 stop market-rank-api

# 查看后端详细信息
pm2 show market-rank-api
```

### Nginx 管理

```bash
# 测试配置
sudo nginx -t

# 重载配置
sudo systemctl reload nginx

# 重启 Nginx
sudo systemctl restart nginx

# 查看状态
sudo systemctl status nginx
```

---

## 配置说明

### 后端配置 (.env)

```env
# 数据库配置
USE_SQLITE=1                    # 1=使用 SQLite, 0=使用 MySQL
DB_HOST=localhost               # MySQL 主机
DB_PORT=3306                    # MySQL 端口
DB_USER=root                    # MySQL 用户
DB_PASSWORD=                    # MySQL 密码
DB_NAME=market_rank_db          # MySQL 数据库名

# 服务器配置
PORT=3000                       # 服务端口
NODE_ENV=production             # 环境模式

# API 密钥 (用于插件上传数据)
API_KEY=your_secure_api_key

# CORS 配置
ALLOWED_ORIGINS=http://localhost,chrome-extension://*
```

### Nginx 配置

主要配置项说明：

```nginx
# 前端静态文件路径
root /opt/market-rank-website/web/dist;

# 后端 API 代理地址
proxy_pass http://127.0.0.1:3000;
```

---

## 数据库

### SQLite (默认)

- 数据库文件：`server/data.db`
- 无需额外配置
- 适合数据量不大的场景

### MySQL

1. 安装 MySQL：

```bash
# Ubuntu/Debian
sudo apt-get install mysql-server

# CentOS/RHEL
sudo yum install mysql-server
```

2. 创建数据库和用户：

```bash
sudo mysql -u root -p
```

```sql
CREATE DATABASE market_rank_db CHARACTER SET utf8mb4;
CREATE USER 'sycm_user'@'localhost' IDENTIFIED BY 'your_password';
GRANT ALL PRIVILEGES ON market_rank_db.* TO 'sycm_user'@'localhost';
FLUSH PRIVILEGES;
```

3. 修改 `.env`：

```env
USE_SQLITE=0
DB_HOST=localhost
DB_PORT=3306
DB_USER=sycm_user
DB_PASSWORD=your_password
DB_NAME=market_rank_db
```

4. 运行迁移：

```bash
cd /opt/market-rank-website/server
node migrate-platform.js
```

---

## HTTPS 配置

### 使用 Certbot (Let's Encrypt)

```bash
# 安装 Certbot
# Ubuntu/Debian
sudo apt-get install certbot python3-certbot-nginx

# CentOS/RHEL
sudo yum install certbot python3-certbot-nginx

# 获取证书
sudo certbot --nginx -d your-domain.com

# 自动续期测试
sudo certbot renew --dry-run
```

### 手动配置 HTTPS

编辑 Nginx 配置文件，取消 HTTPS 部分的注释并修改域名：

```bash
sudo nano /etc/nginx/sites-available/market-rank
```

---

## 备份与恢复

### 备份数据

```bash
# 备份 SQLite 数据库
cp /opt/market-rank-website/server/data.db /backup/data_$(date +%Y%m%d).db

# 备份配置
cp /opt/market-rank-website/server/.env /backup/env_$(date +%Y%m%d)
```

### 恢复数据

```bash
# 恢复数据库
cp /backup/data_20240101.db /opt/market-rank-website/server/data.db

# 重启服务
pm2 restart market-rank-api
```

---

## 故障排查

### 后端无法启动

1. 检查端口占用：
```bash
netstat -tuln | grep 3000
```

2. 查看日志：
```bash
pm2 logs market-rank-api
```

3. 检查环境变量：
```bash
cat /opt/market-rank-website/server/.env
```

### 前端无法访问

1. 检查 Nginx 状态：
```bash
sudo systemctl status nginx
```

2. 检查前端文件是否存在：
```bash
ls -la /opt/market-rank-website/web/dist
```

3. 检查 Nginx 配置：
```bash
sudo nginx -t
```

### 插件无法上传数据

1. 检查 API 密钥：
```bash
cat /opt/market-rank-website/server/.env | grep API_KEY
```

2. 检查 CORS 配置：
```bash
cat /opt/market-rank-website/server/.env | grep ALLOWED_ORIGINS
```

3. 查看后端日志：
```bash
pm2 logs market-rank-api --lines 100
```

---

## 安全建议

1. **修改默认 API_KEY**：
   - 生成强随机密钥：`openssl rand -hex 32`
   - 更新 `.env` 文件

2. **配置防火墙**：
```bash
# UFW
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# Firewalld
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

3. **禁用 root 登录**：建议创建普通用户运行服务

4. **配置 HTTPS**：生产环境务必使用 HTTPS

---

## 性能优化

### Nginx 优化

在 `nginx.conf` 的 `server` 块中添加：

```nginx
# Gzip 压缩
gzip on;
gzip_vary on;
gzip_proxied any;
gzip_comp_level 6;
gzip_types text/plain text/css text/xml application/json application/javascript application/rss+xml application/atom+xml image/svg+xml;

# 客户端缓存
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
    expires 6M;
    access_log off;
}
```

### Node.js 优化

使用 `ecosystem.config.js` 中的集群模式：

```javascript
module.exports = {
  apps: [{
    script: './server.js',
    instances: 'max',  // 使用所有 CPU 核心
    exec_mode: 'cluster'
  }]
};
```

---

## 支持

如有问题，请检查：
1. 日志文件：`/opt/market-rank-website/logs/`
2. PM2 日志：`pm2 logs market-rank-api`
3. Nginx 日志：`/var/log/nginx/`
