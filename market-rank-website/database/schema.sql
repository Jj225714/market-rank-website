-- 生意参谋数据展示网站数据库结构
-- Market Rank Data Visualization Database Schema

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 创建数据库
CREATE DATABASE IF NOT EXISTS market_rank_db
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE market_rank_db;

-- 类目表
DROP TABLE IF EXISTS `categories`;
CREATE TABLE `categories` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `category_name` varchar(255) NOT NULL COMMENT '类目名称',
  `category_path` varchar(500) DEFAULT NULL COMMENT '类目路径',
  `category_level` int(11) DEFAULT 1 COMMENT '类目级别',
  `parent_id` int(11) DEFAULT NULL COMMENT '父类目ID',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_category_name` (`category_name`),
  KEY `idx_parent_id` (`parent_id`),
  KEY `idx_level` (`category_level`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='类目表';

-- 数据批次表
DROP TABLE IF EXISTS `data_batches`;
CREATE TABLE `data_batches` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `rank_type` varchar(50) NOT NULL COMMENT '榜单类型(交易/流量)',
  `category_id` int(11) DEFAULT NULL COMMENT '类目ID',
  `category_name` varchar(255) DEFAULT NULL COMMENT '类目名称(冗余存储)',
  `category_path` varchar(500) DEFAULT NULL COMMENT '类目路径',
  `crawl_date` date NOT NULL COMMENT '抓取日期',
  `crawl_month` varchar(7) GENERATED ALWAYS AS (date_format(`crawl_date`,'%Y-%m')) STORED COMMENT '抓取月份',
  `crawl_year` int(4) GENERATED ALWAYS AS (year(`crawl_date`)) STORED COMMENT '抓取年份',
  `total_count` int(11) NOT NULL DEFAULT 0 COMMENT '数据条数',
  `source` varchar(50) DEFAULT 'plugin' COMMENT '数据来源',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_batch` (`rank_type`,`category_id`,`crawl_date`),
  KEY `idx_date` (`crawl_date`),
  KEY `idx_month` (`crawl_month`),
  KEY `idx_year` (`crawl_year`),
  KEY `idx_category` (`category_id`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数据批次表';

-- 商品排行表
DROP TABLE IF EXISTS `product_ranks`;
CREATE TABLE `product_ranks` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `batch_id` int(11) NOT NULL COMMENT '批次ID',
  `rank_num` int(11) NOT NULL COMMENT '排名',
  `product_id` varchar(100) NOT NULL COMMENT '商品ID',
  `product_title` varchar(500) DEFAULT NULL COMMENT '商品标题',
  `product_url` varchar(1000) DEFAULT NULL COMMENT '商品链接',
  `product_image` varchar(1000) DEFAULT NULL COMMENT '商品主图',
  `keywords` text COMMENT '引流关键词',
  `shop_name` varchar(255) DEFAULT NULL COMMENT '店铺名称',
  `shop_url` varchar(1000) DEFAULT NULL COMMENT '店铺链接',
  `pay_buyer_count` varchar(50) DEFAULT NULL COMMENT '支付买家数',
  `pay_amount` varchar(50) DEFAULT NULL COMMENT '支付金额',
  `uv` varchar(50) DEFAULT NULL COMMENT '访客数',
  `search_uv` varchar(50) DEFAULT NULL COMMENT '搜索访客数',
  `cart_buyer_count` varchar(50) DEFAULT NULL COMMENT '加购人数',
  `collect_buyer_count` varchar(50) DEFAULT NULL COMMENT '收藏人数',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_product_rank` (`batch_id`,`product_id`),
  KEY `idx_batch` (`batch_id`),
  KEY `idx_product` (`product_id`),
  KEY `idx_shop` (`shop_name`),
  KEY `idx_rank` (`rank_num`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='商品排行表';

-- 关键词统计表
DROP TABLE IF EXISTS `keyword_stats`;
CREATE TABLE `keyword_stats` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `batch_id` int(11) NOT NULL COMMENT '批次ID',
  `keyword` varchar(255) NOT NULL COMMENT '关键词',
  `appear_count` int(11) NOT NULL DEFAULT 1 COMMENT '出现次数',
  `product_ids` text COMMENT '关联商品ID列表',
  `avg_rank` decimal(10,2) DEFAULT NULL COMMENT '平均排名',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_keyword_batch` (`batch_id`,`keyword`),
  KEY `idx_batch` (`batch_id`),
  KEY `idx_keyword` (`keyword`),
  KEY `idx_count` (`appear_count`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='关键词统计表';

-- 店铺日统计表
DROP TABLE IF EXISTS `shop_daily_stats`;
CREATE TABLE `shop_daily_stats` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `shop_name` varchar(255) NOT NULL COMMENT '店铺名称',
  `stat_date` date NOT NULL COMMENT '统计日期',
  `stat_type` varchar(20) DEFAULT 'day' COMMENT '统计类型(day/week/month)',
  `product_count` int(11) DEFAULT 0 COMMENT '商品数量',
  `avg_rank` decimal(10,2) DEFAULT NULL COMMENT '平均排名',
  `best_rank` int(11) DEFAULT NULL COMMENT '最佳排名',
  `top3_count` int(11) DEFAULT 0 COMMENT 'TOP3数量',
  `top10_count` int(11) DEFAULT 0 COMMENT 'TOP10数量',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_shop_date` (`shop_name`,`stat_date`,`stat_type`),
  KEY `idx_shop` (`shop_name`),
  KEY `idx_date` (`stat_date`),
  KEY `idx_avg_rank` (`avg_rank`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='店铺日统计表';

-- 恢复外键检查
SET FOREIGN_KEY_CHECKS = 1;

-- 初始化数据
-- 添加默认类目
INSERT INTO `categories` (`category_name`, `category_path`, `category_level`) VALUES
('数码', '数码', 1),
('手机', '数码/手机', 2),
('电脑', '数码/电脑', 2),
('家居', '家居', 1),
('服装', '服装', 1),
('食品', '食品', 1)
ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP;
