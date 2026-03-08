/**
 * 数据上传路由 - 接收插件上传的数据
 */

const express = require('express');
const { pool } = require('../db');
const router = express.Router();

/**
 * POST /api/v1/upload
 * 接收插件上传的排行数据
 */
router.post('/', async (req, res) => {
  const { rankType, categoryName, categoryPath, categoryLevel, crawlDate, products } = req.body;

  // 验证必填字段
  if (!rankType || !products || !Array.isArray(products)) {
    return res.status(400).json({
      error: 'Invalid data',
      message: 'rankType and products are required'
    });
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. 查找或创建类目
    let categoryId = null;
    if (categoryName) {
      const [categories] = await conn.execute(
        'SELECT id FROM categories WHERE category_name = ?',
        [categoryName]
      );

      if (categories.length > 0) {
        categoryId = categories[0].id;
      } else {
        const [result] = await conn.execute(
          'INSERT INTO categories (category_name, category_path, category_level) VALUES (?, ?, ?)',
          [categoryName, categoryPath || categoryName, categoryLevel || 1]
        );
        categoryId = result.insertId;
      }
    }

    // 2. 创建数据批次
    const crawlDateStr = crawlDate || new Date().toISOString().slice(0, 10);
    const [batchResult] = await conn.execute(
      `INSERT INTO data_batches (rank_type, category_id, category_name, category_path, crawl_date, total_count)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [rankType, categoryId, categoryName || '未知类目', categoryPath || categoryName || '未知类目', crawlDateStr, products.length]
    );
    const batchId = batchResult.insertId;

    // 3. 批量插入商品数据
    const productValues = [];
    const productParams = [];

    for (const product of products) {
      productValues.push('(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      productParams.push(
        batchId,
        product.rank || product.index || 0,
        product.productId || '',
        product.productTitle || '',
        product.productUrl || '',
        product.productImage || '',
        product.keywords || '',
        product.shopName || '',
        product.shopUrl || '',
        product.payBuyerCount || '',
        product.payAmount || '',
        product.uv || '',
        product.searchUv || '',
        product.cartBuyerCount || '',
        product.collectBuyerCount || ''
      );
    }

    if (productValues.length > 0) {
      const insertSql = `
        INSERT INTO product_ranks
        (batch_id, rank_num, product_id, product_title, product_url, product_image,
         keywords, shop_name, shop_url, pay_buyer_count, pay_amount, uv, search_uv,
         cart_buyer_count, collect_buyer_count)
        VALUES ${productValues.join(', ')}
      `;
      await conn.execute(insertSql, productParams);
    }

    // 4. 分析关键词
    await analyzeKeywords(conn, batchId, products);

    // 5. 更新店铺统计（异步，不阻塞响应）
    updateShopStats(conn, batchId, crawlDateStr).catch(console.error);

    await conn.commit();

    res.json({
      success: true,
      batchId,
      message: `成功上传 ${products.length} 条数据`,
      categoryId,
      crawlDate: crawlDateStr
    });

  } catch (err) {
    await conn.rollback();
    console.error('Upload error:', err);
    res.status(500).json({
      error: 'Upload failed',
      message: err.message
    });
  } finally {
    conn.release();
  }
});

/**
 * 分析关键词
 */
async function analyzeKeywords(conn, batchId, products) {
  const keywordMap = new Map();

  for (const product of products) {
    if (!product.keywords) continue;

    const keywordList = product.keywords.split(/[,，]/).map(k => k.trim()).filter(k => k);

    for (const keyword of keywordList) {
      if (!keywordMap.has(keyword)) {
        keywordMap.set(keyword, {
          appearCount: 0,
          productIds: [],
          ranks: []
        });
      }
      const data = keywordMap.get(keyword);
      data.appearCount++;
      data.productIds.push(product.productId);
      data.ranks.push(parseInt(product.rank) || 999);
    }
  }

  for (const [keyword, data] of keywordMap) {
    const avgRank = data.ranks.reduce((a, b) => a + b, 0) / data.ranks.length;
    await conn.execute(
      `INSERT INTO keyword_stats (batch_id, keyword, appear_count, product_ids, avg_rank)
       VALUES (?, ?, ?, ?, ?)`,
      [batchId, keyword, data.appearCount, data.productIds.join(','), avgRank]
    );
  }
}

/**
 * 更新店铺统计
 */
async function updateShopStats(conn, batchId, crawlDate) {
  const [shopStats] = await conn.execute(
    `SELECT
      shop_name,
      COUNT(*) as product_count,
      AVG(rank_num) as avg_rank,
      MIN(rank_num) as best_rank,
      SUM(CASE WHEN rank_num <= 3 THEN 1 ELSE 0 END) as top3_count,
      SUM(CASE WHEN rank_num <= 10 THEN 1 ELSE 0 END) as top10_count
    FROM product_ranks
    WHERE batch_id = ?
    GROUP BY shop_name`,
    [batchId]
  );

  for (const stat of shopStats) {
    await conn.execute(
      `INSERT INTO shop_daily_stats
       (shop_name, stat_date, stat_type, product_count, avg_rank, best_rank, top3_count, top10_count)
       VALUES (?, ?, 'day', ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       product_count = VALUES(product_count),
       avg_rank = VALUES(avg_rank),
       best_rank = VALUES(best_rank),
       top3_count = VALUES(top3_count),
       top10_count = VALUES(top10_count)`,
      [stat.shop_name, crawlDate, stat.product_count, stat.avg_rank, stat.best_rank, stat.top3_count, stat.top10_count]
    );
  }
}

module.exports = router;
