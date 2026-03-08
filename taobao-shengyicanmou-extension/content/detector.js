/**
 * 智能元素探测模块
 * 自动识别页面中的商品列表、店铺名称等元素
 */

class ElementDetector {
  /**
   * 自动探测商品列表容器
   * @returns {Element|null} 列表容器元素
   */
  static detectListContainer() {
    const candidates = [];

    // 1. 通过常见class名查找（添加更多生意参谋可能的选择器）
    const classSelectors = [
      '.product-list',
      '.product-list-container',
      '.product-discovery-list',
      '[class*="productList"]',
      '[class*="ProductList"]',
      '[class*="goods-list"]',
      '[class*="item-list"]',
      '[class*="cate-list"]',
      '[class*="class-list"]',
      '[class*="analysis-list"]',
      '.ant-list-items',
      '.next-list-items',
      '.rax-view[vfor]',  // Rax框架
      'table[class*="table"] tbody',  // 表格形式
      '.ant-table-tbody',  // Ant Design表格
      '.ant-table-body table',  // Ant Design表格（商品发现页面）
      '[class*="rank-list"]',  // 排行榜形式
      '[class*="rankTable"]',
      '[class*="cateTable"]',
      '.sycm-goods-td',  // 生意参谋商品单元格
    ];

    for (const selector of classSelectors) {
      const el = document.querySelector(selector);
      if (el && el.children.length >= 3) {
        candidates.push({
          element: el,
          score: 100,
          method: 'class'
        });
      }
    }

    // 2. 通过结构特征查找
    document.querySelectorAll('div, ul, tbody').forEach(el => {
      const children = el.children;
      if (children.length < 3) return;

      // 检查子元素是否相似
      let similarCount = 0;
      const firstChild = children[0];
      const firstRect = firstChild.getBoundingClientRect();

      for (let i = 1; i < Math.min(children.length, 6); i++) {
        const child = children[i];
        const rect = child.getBoundingClientRect();

        // 判断是否为相似结构（同类型、相似尺寸）
        if (this.isSimilarStructure(firstChild, child) &&
            Math.abs(firstRect.height - rect.height) < 50) {
          similarCount++;
        }
      }

      if (similarCount >= 2) {
        // 检查是否包含商品特征
        const hasProductFeature = this.hasProductFeature(el);
        candidates.push({
          element: el,
          score: (similarCount * 10) + (hasProductFeature ? 50 : 0),
          method: 'structure'
        });
      }
    });

    // 3. 按分数排序，选择最佳匹配
    candidates.sort((a, b) => b.score - a.score);

    if (candidates.length > 0) {
      console.log('[Detector] 找到列表容器:', candidates[0]);
      return candidates[0].element;
    }

    return null;
  }

  /**
   * 探测商品卡片选择器
   * @param {Element} container 列表容器
   * @returns {string} CSS选择器
   */
  static detectCardSelector(container) {
    // 使用 :scope 来支持直接子元素选择
    const selectors = [
      '.product-card',
      '.product-item',
      '.goods-card',
      '.goods-item',
      '[class*="productCard"]',
      '[class*="ProductCard"]',
      '[class*="goodsCard"]',
      '.ant-list-item',
      '.next-list-item',
      'tr',  // 表格行
      ':scope > div',  // 直接子元素 div
      ':scope > li',   // 直接子元素 li
      ':scope > tr'    // 直接子元素 tr
    ];

    for (const selector of selectors) {
      try {
        const elements = container.querySelectorAll(selector);
        if (elements.length >= 3) {
          // 验证元素是否包含商品信息
          const sample = elements[0];
          if (this.hasProductInfo(sample)) {
            return selector;
          }
        }
      } catch (e) {
        // 忽略无效选择器错误
        console.warn('[Detector] 无效选择器:', selector);
      }
    }

    // 回退到所有直接子元素
    return ':scope > *';
  }

  /**
   * 从商品卡片中提取店铺名称
   * @param {Element} card 商品卡片元素
   * @returns {Object} 提取结果
   */
  static extractShopInfo(card) {
    const result = {
      shopName: '',
      shopUrl: '',
      shopId: ''
    };

    // 1. 通过文本特征匹配店铺名
    const textPatterns = [
      /店铺[：:]\s*(.+?)(?:\s|$)/,
      /商家[：:]\s*(.+?)(?:\s|$)/,
      /(.+?旗舰店)/,
      /(.+?专营店)/,
      /(.+?专卖店)/
    ];

    const cardText = card.textContent || '';
    for (const pattern of textPatterns) {
      const match = cardText.match(pattern);
      if (match && match[1] && match[1].length < 30) {
        result.shopName = match[1].trim();
        break;
      }
    }

    // 2. 通过选择器查找店铺元素（适配生意参谋多种页面）
    if (!result.shopName) {
      const shopSelectors = [
        '.shop-name',
        '.store-name',
        '.seller-name',
        '[class*="shopName"]',
        '[class*="ShopName"]',
        '[class*="storeName"]',
        '[class*="sellerName"]',
        '[class*="shop-name"]',
        '[class*="store-name"]',
        '.shop-info .name',
        '.store-info',
        '.seller-info',
        '[data-field="shopName"]',
        '[data-field="sellerName"]',
        '[data-field="storeName"]',
        '[data-spm*="shop"]',
        '[data-spm*="seller"]',
        'a[href*="shop"]',
        'a[href*="store"]',
        'a[href*="seller"]',
        // 表格中的店铺列
        'td:nth-child(2) a',  // 第二列通常是店铺
        'td:nth-child(3) a',  // 第三列也可能是店铺
      ];

      for (const selector of shopSelectors) {
        const el = card.querySelector(selector);
        if (el) {
          const text = el.textContent?.trim();
          if (text && text.length > 0 && text.length < 50) {
            result.shopName = text;
            result.shopUrl = el.href || '';

            // 提取shopId
            const shopMatch = result.shopUrl.match(/shop(\d+)/);
            if (shopMatch) {
              result.shopId = shopMatch[1];
            }
            break;
          }
        }
      }
    }

    // 3. 通过链接域名解析
    if (!result.shopName) {
      const links = card.querySelectorAll('a');
      for (const link of links) {
        const href = link.href || '';
        if (href.includes('shop') || href.includes('store')) {
          // 尝试从title属性获取
          const title = link.getAttribute('title');
          if (title) {
            result.shopName = title.trim();
            result.shopUrl = href;
            break;
          }
        }
      }
    }

    // 4. 图像alt文本（有些店铺logo带alt）
    if (!result.shopName) {
      const shopImg = card.querySelector('img[alt*="店"], img[alt*="旗舰"], img[alt*="专营"]');
      if (shopImg) {
        result.shopName = shopImg.alt.trim();
      }
    }

    return result;
  }

  /**
   * 从商品卡片中提取商品信息（适配生意参谋商品发现表格）
   * @param {Element} card 商品卡片元素
   * @returns {Object} 提取结果
   */
  static extractProductInfo(card) {
    const result = {
      productTitle: '',
      productUrl: '',
      productId: '',
      productImage: ''
    };

    // 特殊情况：生意参谋商品发现表格结构 .sycm-goods-td
    const goodsTd = card.classList?.contains('sycm-goods-td') ? card : card.querySelector('.sycm-goods-td');
    if (goodsTd) {
      // 提取商品图片
      const img = goodsTd.querySelector('.goodsImg img, img.mediaObject');
      if (img) {
        result.productImage = img.src || img.getAttribute('src') || '';
      }

      // 提取商品标题和链接
      const titleLink = goodsTd.querySelector('.singleGoodsName a, .goodsInfo a[href*="detail.tmall.com"]');
      if (titleLink) {
        result.productTitle = titleLink.getAttribute('title') || titleLink.textContent?.trim() || '';
        result.productUrl = this.normalizeUrl(titleLink.href);

        // 提取商品ID
        const idMatch = result.productUrl.match(/[?&]id=(\d+)/);
        if (idMatch) {
          result.productId = idMatch[1];
        }
      }

      // 如果上面没获取到ID，尝试从 goods-subIndex-text 获取
      if (!result.productId) {
        const idEl = goodsTd.querySelector('.goods-subIndex-text');
        if (idEl) {
          result.productId = idEl.textContent?.trim();
        }
      }

      return result;
    }

    // 1. 提取商品链接（通用逻辑）
    const linkSelectors = [
      'a[href*="item.taobao.com"]',
      'a[href*="detail.tmall.com"]',
      'a[href*="tmall.com/item"]',
      '.product-title a',
      '.goods-title a',
      'a[data-spm*="product"]',
      'a[data-spm*="item"]'
    ];

    for (const selector of linkSelectors) {
      const link = card.querySelector(selector);
      if (link) {
        result.productUrl = this.normalizeUrl(link.href);
        result.productTitle = link.textContent?.trim() ||
                             link.getAttribute('title') ||
                             '';

        // 提取商品ID
        const idMatch = result.productUrl.match(/[?&]id=(\d+)/);
        if (idMatch) {
          result.productId = idMatch[1];
        }
        break;
      }
    }

    // 2. 从图片提取标题和图片地址
    if (!result.productTitle) {
      const img = card.querySelector('img[alt]');
      if (img) {
        result.productTitle = img.alt?.trim() || '';
        result.productImage = img.src || '';
      }
    }

    return result;
  }

  /**
   * 从表格行提取完整数据（适配生意参谋商品发现页面）
   * @param {Element} row 表格行元素
   * @returns {Object} 提取结果
   */
  static extractTableRowData(row) {
    const result = {
      productTitle: '',
      productUrl: '',
      productId: '',
      productImage: '',
      shopName: '',
      payOrderVolume: '',  // 支付单量
      perItemPrice: '',    // 件单价
      sales: '',
      price: ''
    };

    // 获取所有单元格
    const cells = row.querySelectorAll('td');
    if (cells.length === 0) return result;

    // 第一个单元格通常是商品信息
    const firstCell = cells[0];

    // 尝试多种方式查找商品信息容器
    let goodsContainer = firstCell.querySelector('.sycm-goods-td');
    if (!goodsContainer) {
      goodsContainer = firstCell.querySelector('.low-goods-td-v1');
    }
    if (!goodsContainer) {
      goodsContainer = firstCell;
    }

    // 提取商品图片
    const img = goodsContainer.querySelector('.goodsImg img, img.mediaObject, img');
    if (img) {
      result.productImage = img.src || img.getAttribute('src') || '';
    }

    // 提取商品标题和链接（适配弹窗内表格）
    const titleLink = goodsContainer.querySelector('.singleGoodsName a') ||
                      goodsContainer.querySelector('a[href*="detail.tmall.com"]') ||
                      goodsContainer.querySelector('a[href*="item.taobao.com"]') ||
                      goodsContainer.querySelector('a[href*="item.htm"]');

    if (titleLink) {
      result.productTitle = titleLink.getAttribute('title') || titleLink.textContent?.trim() || '';
      result.productUrl = this.normalizeUrl(titleLink.href);

      // 提取商品ID
      const idMatch = result.productUrl.match(/[?\u0026]id=(\d+)/);
      if (idMatch) {
        result.productId = idMatch[1];
      }
    }

    // 备用ID提取 - 从 goods-subIndex-text
    if (!result.productId) {
      const idEl = goodsContainer.querySelector('.goods-subIndex-text');
      if (idEl) {
        result.productId = idEl.textContent?.trim();
      }
    }

    // 尝试获取店铺名（可能为空）
    const shopEl = goodsContainer.querySelector('.goodsShopName');
    if (shopEl) {
      result.shopName = shopEl.textContent?.trim();
    }

    // 提取其他列数据（支付单量、件单价等）
    // 第二列通常是支付单量，第三列是件单价
    if (cells.length >= 2) {
      // 第二列 - 支付单量
      const payCell = cells[1];
      const payValueEl = payCell.querySelector('.alife-dt-card-common-table-sortable-value span');
      if (payValueEl) {
        result.payOrderVolume = payValueEl.textContent?.trim();
        result.sales = result.payOrderVolume;
      } else {
        result.payOrderVolume = payCell.textContent?.trim();
        result.sales = result.payOrderVolume;
      }
    }

    if (cells.length >= 3) {
      // 第三列 - 件单价
      const priceCell = cells[2];
      const priceValueEl = priceCell.querySelector('.alife-dt-card-common-table-sortable-value span');
      if (priceValueEl) {
        result.perItemPrice = priceValueEl.textContent?.trim();
        result.price = result.perItemPrice;
      } else {
        result.perItemPrice = priceCell.textContent?.trim();
        result.price = result.perItemPrice;
      }
    }

    return result;
  }

  /**
   * 提取价格和销量
   * @param {Element} card 商品卡片元素
   * @returns {Object} 提取结果
   */
  static extractMetrics(card) {
    const result = {
      price: '',
      sales: ''
    };

    // 价格选择器
    const priceSelectors = [
      '.price',
      '.price-current',
      '[class*="price"]',
      '[class*="Price"]',
      '[data-field="price"]',
      '.amount',
      '.c-price'
    ];

    for (const selector of priceSelectors) {
      const el = card.querySelector(selector);
      if (el) {
        const text = el.textContent?.trim();
        if (text && (text.includes('¥') || text.includes('元') || /\d/.test(text))) {
          result.price = this.parsePrice(text);
          break;
        }
      }
    }

    // 销量选择器
    const salesSelectors = [
      '.sales',
      '.sold',
      '[class*="sales"]',
      '[class*="Sales"]',
      '[class*="sold"]',
      '[data-field="sales"]',
      '[data-field="sold"]'
    ];

    for (const selector of salesSelectors) {
      const el = card.querySelector(selector);
      if (el) {
        const text = el.textContent?.trim();
        if (text && (text.includes('销') || text.includes('售') || text.includes('人') || /\d/.test(text))) {
          result.sales = this.parseNumber(text);
          break;
        }
      }
    }

    return result;
  }

  /**
   * 判断两个元素结构是否相似
   */
  static isSimilarStructure(el1, el2) {
    if (!el1 || !el2) return false;
    if (el1.tagName !== el2.tagName) return false;

    // 检查class相似度
    const classes1 = Array.from(el1.classList).sort();
    const classes2 = Array.from(el2.classList).sort();

    if (classes1.length > 0 && classes2.length > 0) {
      const common = classes1.filter(c => classes2.includes(c));
      if (common.length > 0) return true;
    }

    // 检查子元素结构
    const children1 = el1.children;
    const children2 = el2.children;

    if (Math.abs(children1.length - children2.length) <= 1) {
      return true;
    }

    return false;
  }

  /**
   * 检查元素是否包含商品特征
   */
  static hasProductFeature(element) {
    const text = element.textContent || '';
    const html = element.innerHTML || '';

    const indicators = [
      /¥|\$/,
      /price|价格/i,
      /shop|店铺|商家/i,
      /item\.taobao\.com/,
      /detail\.tmall\.com/,
      /销量|已售|月销/
    ];

    return indicators.some(pattern => pattern.test(text) || pattern.test(html));
  }

  /**
   * 检查元素是否包含商品信息
   */
  static hasProductInfo(element) {
    // 检查是否有链接
    const hasLink = element.querySelector('a[href*="item"], a[href*="detail"]') !== null;

    // 检查是否有图片
    const hasImage = element.querySelector('img') !== null;

    // 检查是否有价格特征
    const text = element.textContent || '';
    const hasPrice = /¥|\d+元|price/i.test(text);

    return hasLink || (hasImage && hasPrice);
  }

  /**
   * 标准化URL
   */
  static normalizeUrl(url) {
    if (!url) return '';

    try {
      const urlObj = new URL(url);

      // 只保留必要的参数
      const keepParams = ['id', 'spm', 'skuId'];
      const searchParams = new URLSearchParams();

      keepParams.forEach(param => {
        if (urlObj.searchParams.has(param)) {
          searchParams.set(param, urlObj.searchParams.get(param));
        }
      });

      urlObj.search = searchParams.toString();
      return urlObj.toString();
    } catch {
      return url;
    }
  }

  /**
   * 解析价格文本
   */
  static parsePrice(text) {
    if (!text) return '';

    // 提取数字
    const match = text.match(/[\d,]+\.?\d*/);
    if (match) {
      return parseFloat(match[0].replace(/,/g, ''));
    }

    return text;
  }

  /**
   * 解析数字文本（处理万、K等单位）
   */
  static parseNumber(text) {
    if (!text) return '';

    // 提取数字部分
    const numMatch = text.match(/[\d.]+/);
    if (!numMatch) return text;

    let num = parseFloat(numMatch[0]);

    // 处理单位
    if (text.includes('万') || text.includes('w') || text.includes('W')) {
      num *= 10000;
    } else if (text.includes('千') || text.includes('k') || text.includes('K')) {
      num *= 1000;
    } else if (text.includes('百万')) {
      num *= 1000000;
    } else if (text.includes('亿')) {
      num *= 100000000;
    }

    return Math.floor(num);
  }

  /**
   * 探测分页控件
   */
  static detectPagination() {
    const selectors = [
      '.ant-pagination',
      '.next-pagination',
      '.pagination',
      '[class*="pagination"]',
      '[class*="Pagination"]',
      '.page-nav',
      '.pager'
    ];

    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el) {
        return {
          container: el,
          nextButton: el.querySelector('.ant-pagination-next, .next-pagination-item.next, .next-btn'),
          pageButtons: el.querySelectorAll('.ant-pagination-item, .next-pagination-item')
        };
      }
    }

    return null;
  }

  /**
   * 获取当前页码
   */
  static getCurrentPage() {
    const activeSelectors = [
      '.ant-pagination-item-active',
      '.next-pagination-item.current',
      '.active',
      '[class*="active"]'
    ];

    for (const selector of activeSelectors) {
      const el = document.querySelector(selector);
      if (el) {
        const text = el.textContent?.trim();
        const page = parseInt(text);
        if (!isNaN(page)) return page;
      }
    }

    return 1;
  }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ElementDetector;
}

// 挂载到 window 对象，供其他脚本使用
if (typeof window !== 'undefined') {
  window.ElementDetector = ElementDetector;
}
