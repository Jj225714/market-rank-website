module.exports = {
  apps: [
    {
      name: 'market-rank-api',
      script: './server.js',
      cwd: '/opt/market-rank-website/server',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000
      },
      // 日志配置
      log_file: '/opt/market-rank-website/logs/combined.log',
      out_file: '/opt/market-rank-website/logs/out.log',
      error_file: '/opt/market-rank-website/logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      // 重启策略
      min_uptime: '10s',
      max_restarts: 5,
      // 健康检查
      health_check_grace_period: 30000
    }
  ],

  deploy: {
    production: {
      user: 'root',
      host: ['your-server-ip'],
      ref: 'origin/main',
      repo: 'your-git-repo-url',
      path: '/opt/market-rank-website',
      'post-deploy': 'cd server && npm install --production && cd ../web && npm install && npm run build && pm2 reload ecosystem.config.js --env production'
    }
  }
};
