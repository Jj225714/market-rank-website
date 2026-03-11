#!/bin/bash

# Market Rank Website 健康检查脚本

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

DEPLOY_DIR="/opt/market-rank-website"
API_URL="http://localhost:3000"

echo "========================================"
echo "Market Rank Website 健康检查"
echo "========================================"
echo ""

# 检查后端服务
echo "【后端服务】"
if pm2 list | grep -q "market-rank-api"; then
    STATUS=$(pm2 jlist | grep -o '"status":"[^"]*"' | grep -o '[^"]*online[^"]*' || echo "offline")
    if [ "$STATUS" = "online" ]; then
        echo -e "${GREEN}✓${NC} 后端服务运行中"
        # 显示运行时间
        pm2 show market-rank-api | grep " uptime " || true
    else
        echo -e "${RED}✗${NC} 后端服务未运行"
    fi
else
    echo -e "${RED}✗${NC} 后端服务未注册到 PM2"
fi
echo ""

# 检查 API 响应
echo "【API 接口】"
if command -v curl &> /dev/null; then
    HEALTH_STATUS=$(curl -s -o /dev/null -w "%{http_code}" $API_URL/health 2>/dev/null || echo "000")
    if [ "$HEALTH_STATUS" = "200" ]; then
        echo -e "${GREEN}✓${NC} 健康检查接口正常 (HTTP 200)"
        # 显示数据库状态
        curl -s $API_URL/health | grep -o '"database":"[^"]*"' || true
    else
        echo -e "${RED}✗${NC} 健康检查接口异常 (HTTP $HEALTH_STATUS)"
    fi
else
    echo "未安装 curl，跳过 API 检查"
fi
echo ""

# 检查 Nginx
echo "【Nginx 服务】"
if command -v systemctl &> /dev/null; then
    if systemctl is-active --quiet nginx; then
        echo -e "${GREEN}✓${NC} Nginx 运行中"
    else
        echo -e "${RED}✗${NC} Nginx 未运行"
    fi
elif command -v service &> /dev/null; then
    if service nginx status &> /dev/null; then
        echo -e "${GREEN}✓${NC} Nginx 运行中"
    else
        echo -e "${RED}✗${NC} Nginx 未运行"
    fi
fi

# 检查 Nginx 配置
if nginx -t &> /dev/null; then
    echo -e "${GREEN}✓${NC} Nginx 配置正确"
else
    echo -e "${RED}✗${NC} Nginx 配置有误"
fi
echo ""

# 检查端口
echo "【端口监听】"
for port in 3000 80; do
    if netstat -tuln 2>/dev/null | grep -q ":$port "; then
        echo -e "${GREEN}✓${NC} 端口 $port 正在监听"
    else
        echo -e "${YELLOW}⚠${NC} 端口 $port 未监听"
    fi
done
echo ""

# 检查文件
echo "【文件检查】"
if [ -f "$DEPLOY_DIR/server/data.db" ]; then
    DB_SIZE=$(ls -lh $DEPLOY_DIR/server/data.db | awk '{print $5}')
    echo -e "${GREEN}✓${NC} 数据库文件存在 (大小: $DB_SIZE)"
else
    echo -e "${YELLOW}⚠${NC} 数据库文件不存在"
fi

if [ -d "$DEPLOY_DIR/web/dist" ]; then
    echo -e "${GREEN}✓${NC} 前端构建文件存在"
else
    echo -e "${RED}✗${NC} 前端构建文件不存在"
fi

if [ -f "$DEPLOY_DIR/server/.env" ]; then
    echo -e "${GREEN}✓${NC} 后端配置文件存在"
else
    echo -e "${RED}✗${NC} 后端配置文件不存在"
fi
echo ""

# 检查磁盘空间
echo "【磁盘空间】"
DISK_USAGE=$(df -h / | awk 'NR==2 {print $5}' | sed 's/%//')
DISK_AVAIL=$(df -h / | awk 'NR==2 {print $4}')
if [ "$DISK_USAGE" -lt 80 ]; then
    echo -e "${GREEN}✓${NC} 磁盘使用正常 (${DISK_USAGE}%, 可用: $DISK_AVAIL)"
else
    echo -e "${YELLOW}⚠${NC} 磁盘使用率较高 (${DISK_USAGE}%, 可用: $DISK_AVAIL)"
fi
echo ""

# 检查内存
echo "【内存使用】"
if command -v free &> /dev/null; then
    MEM_USAGE=$(free | grep Mem | awk '{printf "%.0f", $3/$2 * 100}')
    MEM_AVAIL=$(free -h | grep Mem | awk '{print $7}')
    if [ "$MEM_USAGE" -lt 80 ]; then
        echo -e "${GREEN}✓${NC} 内存使用正常 (${MEM_USAGE}%, 可用: $MEM_AVAIL)"
    else
        echo -e "${YELLOW}⚠${NC} 内存使用率较高 (${MEM_USAGE}%, 可用: $MEM_AVAIL)"
    fi
fi
echo ""

# 最近日志
echo "【最近错误】"
if [ -f "$DEPLOY_DIR/logs/error.log" ]; then
    ERROR_COUNT=$(tail -n 100 $DEPLOY_DIR/logs/error.log 2>/dev/null | grep -c "ERROR" || echo "0")
    if [ "$ERROR_COUNT" -eq 0 ]; then
        echo -e "${GREEN}✓${NC} 最近 100 行日志无错误"
    else
        echo -e "${YELLOW}⚠${NC} 最近 100 行日志有 $ERROR_COUNT 个错误"
        echo "  查看最新错误: tail -f $DEPLOY_DIR/logs/error.log"
    fi
else
    echo "未找到错误日志文件"
fi
echo ""

echo "========================================"
echo "检查完成"
echo "========================================"
echo ""
echo "查看详细日志:"
echo "  后端日志: pm2 logs market-rank-api"
echo "  Nginx 日志: tail -f /var/log/nginx/market-rank-error.log"
echo ""
