#!/bin/bash

# Market Rank Website 更新脚本
# 用于更新已部署的代码

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

APP_NAME="market-rank"
DEPLOY_DIR="/opt/market-rank-website"
SOURCE_DIR=""

print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 显示使用帮助
show_help() {
    echo "使用方法: $0 [选项]"
    echo ""
    echo "选项:"
    echo "  -s, --source    源代码目录 (默认: ../)"
    echo "  -f, --frontend  仅更新前端"
    echo "  -b, --backend   仅更新后端"
    echo "  -h, --help      显示帮助"
    echo ""
    echo "示例:"
    echo "  $0                    # 更新全部"
    echo "  $0 -f                 # 仅更新前端"
    echo "  $0 -s /home/user/code # 指定源代码目录"
}

# 解析参数
UPDATE_FRONTEND=true
UPDATE_BACKEND=true

while [[ $# -gt 0 ]]; do
    case $1 in
        -s|--source)
            SOURCE_DIR="$2"
            shift 2
            ;;
        -f|--frontend)
            UPDATE_BACKEND=false
            shift
            ;;
        -b|--backend)
            UPDATE_FRONTEND=false
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        *)
            print_error "未知选项: $1"
            show_help
            exit 1
            ;;
    esac
done

# 检查 root
if [[ $EUID -ne 0 ]]; then
    print_error "请使用 sudo 运行"
    exit 1
fi

# 设置默认源代码目录
if [ -z "$SOURCE_DIR" ]; then
    SOURCE_DIR="$(dirname "$0")/.."
fi

print_info "源代码目录: $SOURCE_DIR"

# 备份数据
backup() {
    BACKUP_DIR="$DEPLOY_DIR/backup/backup_$(date +%Y%m%d_%H%M%S)"
    mkdir -p $BACKUP_DIR
    print_info "创建备份: $BACKUP_DIR"

    if [ -f "$DEPLOY_DIR/server/data.db" ]; then
        cp $DEPLOY_DIR/server/data.db $BACKUP_DIR/
    fi
    if [ -f "$DEPLOY_DIR/server/.env" ]; then
        cp $DEPLOY_DIR/server/.env $BACKUP_DIR/
    fi
}

# 更新后端
update_backend() {
    print_info "更新后端..."

    # 停止服务
    pm2 stop $APP_NAME-api 2>/dev/null || true

    # 备份并复制代码
    if [ -d "$SOURCE_DIR/server" ]; then
        # 保留 .env 和 data.db
        mv $DEPLOY_DIR/server/.env $DEPLOY_DIR/server/.env.bak 2>/dev/null || true
        mv $DEPLOY_DIR/server/data.db $DEPLOY_DIR/server/data.db.bak 2>/dev/null || true

        # 删除旧代码
        rm -rf $DEPLOY_DIR/server

        # 复制新代码
        cp -r $SOURCE_DIR/server $DEPLOY_DIR/server

        # 恢复 .env 和 data.db
        mv $DEPLOY_DIR/server/.env.bak $DEPLOY_DIR/server/.env 2>/dev/null || true
        mv $DEPLOY_DIR/server/data.db.bak $DEPLOY_DIR/server/data.db 2>/dev/null || true
    fi

    cd $DEPLOY_DIR/server

    # 安装依赖
    npm install --production

    # 启动服务
    pm2 start $APP_NAME-api || pm2 start server.js --name "$APP_NAME-api"

    print_info "后端更新完成"
}

# 更新前端
update_frontend() {
    print_info "更新前端..."

    if [ -d "$SOURCE_DIR/web" ]; then
        # 删除旧代码
        rm -rf $DEPLOY_DIR/web

        # 复制新代码
        cp -r $SOURCE_DIR/web $DEPLOY_DIR/web
    fi

    cd $DEPLOY_DIR/web

    # 安装依赖
    npm install

    # 创建生产环境配置
    cat > .env.production << EOF
VITE_API_BASE_URL=/api/v1
EOF

    # 构建
    npm run build

    # 重载 Nginx
    nginx -t && systemctl reload nginx

    print_info "前端更新完成"
}

# 主流程
echo "=========================================="
print_info "开始更新 Market Rank Website"
echo "=========================================="

backup

if [ "$UPDATE_BACKEND" = true ]; then
    update_backend
fi

if [ "$UPDATE_FRONTEND" = true ]; then
    update_frontend
fi

pm2 save

echo ""
echo "=========================================="
print_info "更新完成！"
echo "=========================================="
echo ""
pm2 list | grep "$APP_NAME"
