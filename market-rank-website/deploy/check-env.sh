#!/bin/bash

# Market Rank Website 环境检查脚本
# 检查服务器是否满足部署条件

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

CHECKS_PASSED=0
CHECKS_TOTAL=0

print_ok() {
    echo -e "${GREEN}✓${NC} $1"
    ((CHECKS_PASSED++))
    ((CHECKS_TOTAL++))
}

print_fail() {
    echo -e "${RED}✗${NC} $1"
    ((CHECKS_TOTAL++))
}

print_warn() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

echo "========================================"
echo "Market Rank Website 环境检查"
echo "========================================"
echo ""

# 1. 检查操作系统
echo "【操作系统】"
if [ -f /etc/os-release ]; then
    . /etc/os-release
    print_ok "操作系统: $NAME $VERSION_ID"
else
    print_fail "无法识别操作系统"
fi
echo ""

# 2. 检查系统架构
echo "【系统架构】"
ARCH=$(uname -m)
print_ok "架构: $ARCH"
echo ""

# 3. 检查内存
echo "【内存】"
if command -v free &> /dev/null; then
    MEM_TOTAL=$(free -m | awk 'NR==2{printf "%.1fGB", $2/1024}')
    MEM_AVAILABLE=$(free -m | awk 'NR==2{printf "%.1fGB", $7/1024}')

    if [ $(free -m | awk 'NR==2{print $2}') -gt 1024 ]; then
        print_ok "总内存: $MEM_TOTAL (可用: $MEM_AVAILABLE)"
    else
        print_fail "总内存: $MEM_TOTAL (建议至少 2GB)"
    fi
else
    print_warn "无法检测内存信息"
fi
echo ""

# 4. 检查磁盘空间
echo "【磁盘空间】"
DISK_INFO=$(df -h / | awk 'NR==2 {print $4}')
DISK_AVAIL=$(df -m / | awk 'NR==2 {print $4}')
if [ $DISK_AVAIL -gt 5120 ]; then  # 5GB
    print_ok "根分区可用空间: $DISK_INFO"
else
    print_fail "根分区可用空间: $DISK_INFO (建议至少 5GB)"
fi
echo ""

# 5. 检查 Node.js
echo "【Node.js】"
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version | cut -d'v' -f2)
    NODE_MAJOR=$(echo $NODE_VERSION | cut -d'.' -f1)

    if [ "$NODE_MAJOR" -ge 18 ]; then
        print_ok "Node.js $NODE_VERSION"
    else
        print_fail "Node.js $NODE_VERSION (需要 18+)"
    fi

    # 检查 npm
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm --version)
        print_ok "npm $NPM_VERSION"
    else
        print_fail "npm 未安装"
    fi
else
    print_fail "Node.js 未安装 (需要 18+)"
fi
echo ""

# 6. 检查 PM2
echo "【PM2】"
if command -v pm2 &> /dev/null; then
    PM2_VERSION=$(pm2 --version)
    print_ok "PM2 $PM2_VERSION"
else
    print_fail "PM2 未安装 (将自动安装)"
fi
echo ""

# 7. 检查 Nginx
echo "【Nginx】"
if command -v nginx &> /dev/null; then
    NGINX_VERSION=$(nginx -v 2>&1 | head -n1 | cut -d'/' -f2)
    print_ok "Nginx $NGINX_VERSION"

    # 检查 Nginx 状态
    if systemctl is-active --quiet nginx 2>/dev/null || service nginx status &> /dev/null; then
        print_ok "Nginx 运行中"
    else
        print_warn "Nginx 已安装但未运行"
    fi
else
    print_fail "Nginx 未安装 (将自动安装)"
fi
echo ""

# 8. 检查网络
echo "【网络】"
# 检查外网连接
if ping -c 1 -W 2 223.5.5.5 &> /dev/null || ping -c 1 -W 2 8.8.8.8 &> /dev/null; then
    print_ok "外网连接正常"
else
    print_warn "外网连接异常 (可能影响 npm 下载)"
fi

# 获取 IP 地址
IP_ADDR=$(hostname -I | awk '{print $1}')
if [ -n "$IP_ADDR" ]; then
    print_ok "本机 IP: $IP_ADDR"
fi
echo ""

# 9. 检查端口
echo "【端口检查】"
# 检查 3000 端口是否被占用
if netstat -tuln 2>/dev/null | grep -q ':3000 '; then
    print_warn "3000 端口已被占用"
else
    print_ok "3000 端口可用"
fi

# 检查 80 端口是否被占用
if netstat -tuln 2>/dev/null | grep -q ':80 '; then
    print_warn "80 端口已被占用"
else
    print_ok "80 端口可用"
fi
echo ""

# 10. 检查防火墙
echo "【防火墙】"
if command -v ufw &> /dev/null; then
    UFW_STATUS=$(ufw status | head -n1)
    if [[ "$UFW_STATUS" == *"active"* ]]; then
        print_warn "UFW 防火墙已启用，请确保开放 80/443 端口"
    else
        print_ok "UFW 防火墙未启用"
    fi
elif command -v firewall-cmd &> /dev/null; then
    if firewall-cmd --state 2>/dev/null | grep -q "running"; then
        print_warn "Firewalld 防火墙已启用，请确保开放 80/443 端口"
    else
        print_ok "Firewalld 防火墙未启用"
    fi
else
    print_info "未检测到防火墙"
fi
echo ""

# 11. 检查目录权限
echo "【目录权限】"
if [ -w "/opt" ]; then
    print_ok "/opt 目录可写"
else
    if [ -w "$HOME" ]; then
        print_ok "$HOME 目录可写 (将安装到此处)"
    else
        print_fail "没有找到可写的安装目录"
    fi
fi
echo ""

# 12. 检查必要的命令
echo "【必要命令】"
for cmd in curl wget git tar; do
    if command -v $cmd &> /dev/null; then
        print_ok "$cmd"
    else
        print_warn "$cmd 未安装"
    fi
done
echo ""

# 总结
echo "========================================"
print_info "检查完成: $CHECKS_PASSED / $CHECKS_TOTAL 项通过"
echo "========================================"
echo ""

if [ $CHECKS_PASSED -eq $CHECKS_TOTAL ]; then
    echo -e "${GREEN}✓ 环境检查全部通过，可以开始部署${NC}"
    echo ""
    echo "执行以下命令开始部署:"
    echo "  sudo ./deploy.sh"
    exit 0
else
    echo -e "${YELLOW}⚠ 环境检查有未通过项${NC}"
    echo ""
    echo "建议:"
    echo "  1. 未安装的项目将在部署时自动安装"
    echo "  2. 端口冲突请手动解决或修改配置"
    echo "  3. 防火墙请确保开放必要的端口"
    echo ""
    read -p "是否继续部署? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        exit 0
    else
        exit 1
    fi
fi
