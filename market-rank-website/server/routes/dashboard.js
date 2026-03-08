/**
 * 数据看板路由 - 热销商品、热销店铺、关键词排行
 */

const express = require('express');
const { pool } = require('../db');
const router = express.Router();

/**
 * 构建日期筛选条件
 */
function buildDateCondition(dateRange, date, month, year) {
  let condition = '';
  let params = [];

  switch (dateRange) {
    case 'day':
      if (date) {
        condition = 'AND b.crawl_date = ?';
        params.push(date);
      } else {
        condition = 'AND b.crawl_date = CURDATE()';
      }
      break;
    case 'month':
      if (month) {
        condition = 'AND b.crawl_month = ?';
        params.push(month);
      } else {
        condition = 'AND b.crawl_month = DATE_FORMAT(CURDATE(), "%Y-%m")';
      }
      break;
    case 'year':
      if (year) {
        condition = 'AND b.crawl_year = ?';
        params.push(year);
      } else {
        condition = 'AND b.crawl_year = YEAR(CURDATE())';
      }
      break;
    default:
      condition = 'AND b.crawl_date = CURDATE()';
  }

  return { condition, params };
}

/**
 * GET /api/v1/dashboard/overview
 * 数据概览
 */
router.get('/overview', async (req, res) => {
  const { dateRange = 'day', date, month, year, categoryId } = req.query;
  const { condition, params } = buildDateCondition(dateRange, date, month, year);

  try {
    // 数据概览统计
    const [overview] = await pool.execute(
      `SELECT
        COUNT(DISTINCT p.id) as total_products,
        COUNT(DISTINCT p.shop_name) as total_shops,
        COUNT(DISTINCT b.category_id) as total_categories
      FROM product_ranks p
      JOIN data_batches b ON p.batch_id = b.id
      WHERE 1=1 ${condition}
      ${categoryId ? 'AND b.category_id = ?' : ''}`,
      categoryId ? [...params, categoryId] : params
    );

    // 热门关键词TOP3
    const [hotKeywords] = await pool.execute(
      `SELECT k.keyword, SUM(k.appear_count) as count
       FROM keyword_stats k
       JOIN data_batches b ON k.batch_id = b.id
       WHERE 1=1 ${condition}
       ${categoryId ? 'AND b.category_id = ?' : ''}
       GROUP BY k.keyword
       ORDER BY count DESC
       LIMIT 3`,
      categoryId ? [...params, categoryId] : params
    );

    // 榜首店铺
    const [topShop] = await pool.execute(
      `SELECT p.shop_name, COUNT(*) as product_count
       FROM product_ranks p
       JOIN data_batches b ON p.batch_id = b.id
       WHERE 1=1 ${condition}
       ${categoryId ? 'AND b.category_id = ?' : ''}
       GROUP BY p.shop_name
       ORDER BY product_count DESC
       LIMIT 1`,
      categoryId ? [...params, categoryId] : params
    );

    // 排名分布
    const [rankDist] = await pool.execute(
      `SELECT
        SUM(CASE WHEN p.rank_num <= 10 THEN 1 ELSE 0 END) as top10,
        SUM(CASE WHEN p.rank_num <= 50 THEN 1 ELSE 0 END) as top50,
        SUM(CASE WHEN p.rank_num <= 100 THEN 1 ELSE 0 END) as top100
      FROM product_ranks p
      JOIN data_batches b ON p.batch_id = b.id
      WHERE 1=1 ${condition}
      ${categoryId ? 'AND b.category_id = ?' : ''}`,
      categoryId ? [...params, categoryId] : params
    );

    res.json({
      totalProducts: overview[0].total_products,
      totalShops: overview[0].total_shops,
      totalCategories: overview[0].total_categories,
      hotKeywords: hotKeywords.map(k => k.keyword),
      topShop: topShop[0]?.shop_name || '-',
      rankDistribution: rankDist[0]
    });

  } catch (err) {
    console.error('Overview error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/v1/dashboard/hot-products
 * 热销商品排行
 */
router.get('/hot-products', async (req, res) => {
  const { dateRange = 'day', date, month, year, categoryId, rankType, limit = 20 } = req.query;
  const { condition, params } = buildDateCondition(dateRange, date, month, year);

  try {
    let sql = `
      SELECT
        p.rank_num as rank,
        p.product_id,
        p.product_title,
        p.product_image,
        p.shop_name,
        p.keywords,
        p.uv,
        p.search_uv,
        p.pay_buyer_count,
        b.crawl_date,
        b.rank_type
      FROM product_ranks p
      JOIN data_batches b ON p.batch_id = b.id
      WHERE 1=1 ${condition}
    `;

    const queryParams = [...params];

    if (categoryId) {
      sql += ' AND b.category_id = ?';
      queryParams.push(categoryId);
    }

    if (rankType) {
      sql += ' AND b.rank_type = ?';
      queryParams.push(rankType);
    }

    sql += ' ORDER BY b.crawl_date DESC, p.rank_num ASC LIMIT ?';
    queryParams.push(parseInt(limit));

    const [rows] = await pool.execute(sql, queryParams);

    // 计算趋势（对比前一天）
    const productsWithTrend = await Promise.all(rows.map(async (product) => {
      const [prevData] = await pool.execute(
        `SELECT rank_num FROM product_ranks p
         JOIN data_batches b ON p.batch_id = b.id
         WHERE p.product_id = ? AND b.crawl_date = DATE_SUB(?, INTERVAL 1 DAY)
         ORDER BY b.crawl_date DESC LIMIT 1`,
        [product.product_id, product.crawl_date]
      );

      let trend = 'flat';
      let rankChange = 0;

      if (prevData.length > 0) {
        rankChange = prevData[0].rank_num - product.rank;
        if (rankChange > 0) trend = 'up';
        else if (rankChange < 0) trend = 'down';
      }

      return {
        ...product,
        trend,
        rankChange
      };
    }));

    res.json({
      total: rows.length,
      dateRange,
      list: productsWithTrend
    });

  } catch (err) {
    console.error('Hot products error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/v1/dashboard/hot-shops
 * 热销店铺排行
 */
router.get('/hot-shops', async (req, res) => {
  const { dateRange = 'day', date, month, year, categoryId, sortBy = 'productCount', limit = 20 } = req.query;
  const { condition, params } = buildDateCondition(dateRange, date, month, year);

  try {
    let orderBy = 'product_count DESC';
    if (sortBy === 'avgRank') orderBy = 'avg_rank ASC';
    if (sortBy === 'top3Count') orderBy = 'top3_count DESC';

    const [rows] = await pool.execute(
      `SELECT
        p.shop_name,
        COUNT(DISTINCT p.product_id) as product_count,
        AVG(p.rank_num) as avg_rank,
        MIN(p.rank_num) as best_rank,
        SUM(CASE WHEN p.rank_num <= 3 THEN 1 ELSE 0 END) as top3_count,
        SUM(CASE WHEN p.rank_num <= 10 THEN 1 ELSE 0 END) as top10_count,
        MAX(p.product_image) as shop_logo
      FROM product_ranks p
      JOIN data_batches b ON p.batch_id = b.id
      WHERE 1=1 ${condition}
      ${categoryId ? 'AND b.category_id = ?' : ''}
      GROUP BY p.shop_name
      ORDER BY ${orderBy}
      LIMIT ?`,
      categoryId ? [...params, categoryId, parseInt(limit)] : [...params, parseInt(limit)]
    );

    // 查询每个店铺的最佳商品
    const shopsWithBestProduct = await Promise.all(rows.map(async (shop) => {
      const [bestProduct] = await pool.execute(
        `SELECT
          p.product_id,
          p.product_title,
          p.rank_num,
          p.product_image
        FROM product_ranks p
        JOIN data_batches b ON p.batch_id = b.id
        WHERE p.shop_name = ? ${condition}
        ORDER BY p.rank_num ASC
        LIMIT 1`,
        [shop.shop_name, ...params]
      );

      return {
        ...shop,
        bestProduct: bestProduct[0] || null
      };
    }));

    res.json({
      total: rows.length,
      dateRange,
      list: shopsWithBestProduct
    });

  } catch (err) {
    console.error('Hot shops error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/v1/dashboard/keywords
 * 关键词排行
 */
router.get('/keywords', async (req, res) => {
  const { dateRange = 'day', date, month, year, categoryId, limit = 50 } = req.query;
  const { condition, params } = buildDateCondition(dateRange, date, month, year);

  try {
    const [rows] = await pool.execute(
      `SELECT
        k.keyword,
        SUM(k.appear_count) as appear_count,
        COUNT(DISTINCT p.product_id) as product_count,
        AVG(k.avg_rank) as avg_rank,
        GROUP_CONCAT(DISTINCT p.product_id ORDER BY p.rank_num ASC LIMIT 5) as sample_products
      FROM keyword_stats k
      JOIN data_batches b ON k.batch_id = b.id
      LEFT JOIN product_ranks p ON k.batch_id = p.batch_id AND FIND_IN_SET(p.product_id, k.product_ids)
      WHERE 1=1 ${condition}
      ${categoryId ? 'AND b.category_id = ?' : ''}
      GROUP BY k.keyword
      ORDER BY appear_count DESC, product_count DESC
      LIMIT ?`,
      categoryId ? [...params, categoryId, parseInt(limit)] : [...params, parseInt(limit)]
    );

    res.json({
      total: rows.length,
      dateRange,
      list: rows
    });

  } catch (err) {
    console.error('Keywords error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/v1/dashboard/trends
 * 趋势分析
 */
router.get('/trends', async (req, res) => {
  const { type, targetId, days = 30 } = req.query;

  if (!type || !targetId) {
    return res.status(400).json({ error: 'type and targetId are required' });
  }

  try {
    let sql = '';

    if (type === 'shop') {
      sql = `
        SELECT
          b.crawl_date,
          COUNT(*) as product_count,
          AVG(p.rank_num) as avg_rank,
          MIN(p.rank_num) as best_rank,
          SUM(CASE WHEN p.rank_num <= 10 THEN 1 ELSE 0 END) as top10_count
        FROM product_ranks p
        JOIN data_batches b ON p.batch_id = b.id
        WHERE p.shop_name = ?
          AND b.crawl_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        GROUP BY b.crawl_date
        ORDER BY b.crawl_date ASC
      `;
    } else if (type === 'product') {
      sql = `
        SELECT
          b.crawl_date,
          p.rank_num,
          p.uv,
          p.pay_buyer_count,
          p.shop_name
        FROM product_ranks p
        JOIN data_batches b ON p.batch_id = b.id
        WHERE p.product_id = ?
          AND b.crawl_date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        ORDER BY b.crawl_date ASC
      `;
    }

    const [rows] = await pool.execute(sql, [targetId, parseInt(days)]);

    res.json({
      type,
      targetId,
      days: parseInt(days),
      data: rows
    });

  } catch (err) {
    console.error('Trends error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
