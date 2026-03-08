/**
 * 类目管理路由
 */

const express = require('express');
const { pool } = require('../db');
const router = express.Router();

/**
 * GET /api/v1/categories
 * 获取类目列表
 */
router.get('/', async (req, res) => {
  const { level, parentPath } = req.query;

  try {
    let sql = 'SELECT * FROM categories WHERE 1=1';
    const params = [];

    if (level) {
      sql += ' AND category_level = ?';
      params.push(parseInt(level));
    }

    if (parentPath) {
      sql += ' AND category_path LIKE ?';
      params.push(`${parentPath}%`);
    }

    sql += ' ORDER BY category_path, category_name';

    const [rows] = await pool.execute(sql, params);

    // 构建树形结构
    const buildTree = (categories) => {
      const map = new Map();
      const roots = [];

      categories.forEach(cat => {
        map.set(cat.id, { ...cat, children: [] });
      });

      categories.forEach(cat => {
        const node = map.get(cat.id);
        if (cat.parent_id && map.has(cat.parent_id)) {
          map.get(cat.parent_id).children.push(node);
        } else {
          roots.push(node);
        }
      });

      return roots;
    };

    res.json({
      total: rows.length,
      list: rows,
      tree: buildTree(rows)
    });

  } catch (err) {
    console.error('Categories error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/v1/categories/with-stats
 * 获取类目及其数据统计
 */
router.get('/with-stats', async (req, res) => {
  const { dateRange = 'day', date } = req.query;

  try {
    let dateCondition = '';
    let params = [];

    if (date) {
      dateCondition = 'WHERE b.crawl_date = ?';
      params.push(date);
    } else {
      dateCondition = 'WHERE b.crawl_date = CURDATE()';
    }

    const [rows] = await pool.execute(
      `SELECT
        c.id,
        c.category_name,
        c.category_path,
        c.category_level,
        COUNT(DISTINCT b.id) as batch_count,
        COUNT(DISTINCT p.product_id) as product_count,
        COUNT(DISTINCT p.shop_name) as shop_count,
        MAX(b.crawl_date) as last_update
      FROM categories c
      LEFT JOIN data_batches b ON c.id = b.category_id ${dateCondition}
      LEFT JOIN product_ranks p ON b.id = p.batch_id
      GROUP BY c.id
      ORDER BY product_count DESC`,
      params
    );

    res.json({
      total: rows.length,
      list: rows
    });

  } catch (err) {
    console.error('Categories with stats error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/v1/categories/:id
 * 获取类目详情
 */
router.get('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const [categories] = await pool.execute(
      'SELECT * FROM categories WHERE id = ?',
      [id]
    );

    if (categories.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }

    res.json(categories[0]);

  } catch (err) {
    console.error('Category detail error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
