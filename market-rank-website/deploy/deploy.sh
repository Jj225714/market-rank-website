#!/bin/bash

# Market Rank Website 部署脚本
# 使用方法: ./deploy.sh [环境]
# 示例: ./deploy.sh production

set -e  # 遇到错误立即退出

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 配置变量
APP_NAME="market-rank"
DEPLOY_DIR="/opt/market-rank-website"
BACKEND_PORT=3000
NODE_VERSION="18"

# 打印带颜色的信息
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查是否为 root 用户
check_root() {
    if [[ $EUID -ne 0 ]]; then
        print_error "请使用 sudo 或 root 用户运行此脚本"
        exit 1
    fi
}

# 检查系统类型
check_system() {
    if [ -f /etc/os-release ]; then
        . /etc/os-release
        OS=$NAME
        VERSION=$VERSION_ID
    else
        print_error "无法检测操作系统类型"
        exit 1
    fi
    print_info "检测到操作系统: $OS $VERSION"
}

# 安装 Node.js
install_nodejs() {
    if command -v node &> /dev/null; then
        CURRENT_NODE=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$CURRENT_NODE" -ge "$NODE_VERSION" ]; then
            print_info "Node.js 已安装: $(node --version)"
            return
        fi
    fi

    print_info "正在安装 Node.js ${NODE_VERSION}..."

    if [[ "$OS" == *"Ubuntu"* ]] || [[ "$OS" == *"Debian"* ]]; then
        curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
        apt-get install -y nodejs
    elif [[ "$OS" == *"CentOS"* ]] || [[ "$OS" == *"Red Hat"* ]]; then
        curl -fsSL https://rpm.nodesource.com/setup_${NODE_VERSION}.x | bash -
        yum install -y nodejs
    else
        print_error "不支持的操作系统，请手动安装 Node.js ${NODE_VERSION}+"
        exit 1
    fi

    print_info "Node.js 安装完成: $(node --version)"
}

# 安装 PM2
install_pm2() {
    if command -v pm2 &> /dev/null; then
        print_info "PM2 已安装: $(pm2 --version)"
    else
        print_info "正在安装 PM2..."
        npm install -g pm2
        print_info "PM2 安装完成"
    fi
}

# 安装 Nginx
install_nginx() {
    if command -v nginx &> /dev/null; then
        print_info "Nginx 已安装: $(nginx -v 2>&1 | head -n1)"
    else
        print_info "正在安装 Nginx..."
        if [[ "$OS" == *"Ubuntu"* ]] || [[ "$OS" == *"Debian"* ]]; then
            apt-get update
            apt-get install -y nginx
        elif [[ "$OS" == *"CentOS"* ]] || [[ "$OS" == *"Red Hat"* ]]; then
            yum install -y epel-release
            yum install -y nginx
            systemctl enable nginx
        fi
        print_info "Nginx 安装完成"
    fi
}

# 创建部署目录
create_deploy_dir() {
    print_info "创建部署目录: $DEPLOY_DIR"
    mkdir -p $DEPLOY_DIR
    mkdir -p $DEPLOY_DIR/logs
    mkdir -p $DEPLOY_DIR/backup
}

# 部署后端
deploy_backend() {
    print_info "部署后端..."

    BACKEND_DIR="$DEPLOY_DIR/server"

    # 如果是本地部署，复制代码
    if [ -d "../server" ]; then
        print_info "复制后端代码..."
        rm -rf $BACKEND_DIR
        cp -r ../server $BACKEND_DIR
    fi

    cd $BACKEND_DIR

    # 安装依赖
    print_info "安装后端依赖..."
    npm install --production

    # 创建环境配置文件
    if [ ! -f ".env" ]; then
        print_info "创建环境配置文件..."
        cat > .env << EOF
# 数据库配置 (SQLite 模式)
USE_SQLITE=1

# 服务器配置
PORT=$BACKEND_PORT
NODE_ENV=production

# API Key (请修改为安全的随机字符串)
API_KEY=$(openssl rand -hex 16)

# CORS 配置
ALLOWED_ORIGINS=http://localhost,http://127.0.0.1,chrome-extension://*
EOF
        print_warn "请检查并修改 $BACKEND_DIR/.env 文件中的配置"
    fi

    # 使用 PM2 启动/重启
    print_info "启动后端服务..."
    if pm2 list | grep -q "$APP_NAME-api"; then
        pm2 reload $APP_NAME-api --update-env
    else
        pm2 start server.js --name "$APP_NAME-api" --cwd $BACKEND_DIR
    fi

    # 保存 PM2 配置
    pm2 save

    print_info "后端部署完成，运行在端口 $BACKEND_PORT"
}

# 部署前端
deploy_frontend() {
    print_info "部署前端..."

    FRONTEND_DIR="$DEPLOY_DIR/web"

    # 如果是本地部署，复制代码
    if [ -d "../web" ]; then
        print_info "复制前端代码..."
        rm -rf $FRONTEND_DIR
        cp -r ../web $FRONTEND_DIR
    fi

    cd $FRONTEND_DIR

    # 安装依赖
    print_info "安装前端依赖..."
    npm install

    # 创建生产环境配置
    print_info "创建生产环境配置..."
    cat > .env.production << EOF
VITE_API_BASE_URL=/api/v1
EOF

    # 修改 vite.config.js 添加 base 配置
    if ! grep -q "base:" "vite.config.js"; then
        sed -i "/plugins:/a\\  base: '/'," vite.config.js
    fi

    # 构建
    print_info "构建前端..."
    npm run build

    print_info "前端构建完成"
}

# 配置 Nginx
configure_nginx() {
    print_info "配置 Nginx..."

    # 复制配置文件
    NGINX_CONF="/etc/nginx/sites-available/$APP_NAME"
    cp nginx.conf $NGINX_CONF

    # 修改配置文件中的路径
    sed -i "s|/opt/market-rank-website|$DEPLOY_DIR|g" $NGINX_CONF
    sed -i "s|server_name _;|server_name _;|g" $NGINX_CONF

    # 创建软链接
    if [ -L "/etc/nginx/sites-enabled/$APP_NAME" ]; then
        rm /etc/nginx/sites-enabled/$APP_NAME
    fi
    ln -s $NGINX_CONF /etc/nginx/sites-enabled/$APP_NAME

    # 测试配置
    nginx -t

    # 重启 Nginx
    if command -v systemctl &> /dev/null; then
        systemctl restart nginx
        systemctl enable nginx
    else
        service nginx restart
    fi

    print_info "Nginx 配置完成"
}

# 配置防火墙
configure_firewall() {
    print_info "配置防火墙..."

    if command -v ufw &> /dev/null; then
        ufw allow 80/tcp
        ufw allow 443/tcp
        print_info "UFW 防火墙规则已添加"
    elif command -v firewall-cmd &> /dev/null; then
        firewall-cmd --permanent --add-service=http
        firewall-cmd --permanent --add-service=https
        firewall-cmd --reload
        print_info "Firewalld 防火墙规则已添加"
    fi
}

# 显示部署信息
show_info() {
    echo ""
    echo "=========================================="
    print_info "部署完成！"
    echo "=========================================="
    echo ""
    echo "访问地址:"
    echo "  - 网站: http://$(hostname -I | awk '{print $1}')"
    echo "  - API: http://$(hostname -I | awk '{print $1}')/api/v1"
    echo ""
    echo "服务状态:"
    pm2 list | grep "$APP_NAME"
    echo ""
    echo "常用命令:"
    echo "  查看后端日志: pm2 logs $APP_NAME-api"
    echo "  重启后端: pm2 restart $APP_NAME-api"
    echo "  停止后端: pm2 stop $APP_NAME-api"
    echo "  查看 Nginx 状态: systemctl status nginx"
    echo ""
    echo "配置文件位置:"
    echo "  - 后端配置: $DEPLOY_DIR/server/.env"
    echo "  - Nginx 配置: /etc/nginx/sites-available/$APP_NAME"
    echo ""
    print_warn "请修改 API_KEY 为安全的随机字符串！"
    echo "=========================================="
}

# 备份函数
backup() {
    if [ -d "$DEPLOY_DIR" ]; then
        BACKUP_FILE="$DEPLOY_DIR/backup/backup_$(date +%Y%m%d_%H%M%S).tar.gz"
        print_info "创建备份: $BACKUP_FILE"
        tar -czf $BACKUP_FILE -C $DEPLOY_DIR server/data.db server/.env 2>/dev/null || true
    fi
}

# 主函数
main() {
    echo "=========================================="
    echo "Market Rank Website 部署脚本"
    echo "=========================================="
    echo ""

    # 检查 root 权限
    check_root

    # 检查系统
    check_system

    # 备份（如果是更新）
    backup

    # 安装依赖
    install_nodejs
    install_pm2
    install_nginx

    # 创建目录
    create_deploy_dir

    # 部署
    deploy_backend
    deploy_frontend
    configure_nginx
    configure_firewall

    # 显示信息
    show_info
}

# 运行主函数
main
