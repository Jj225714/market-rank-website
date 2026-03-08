/**
 * 数据提取器模块
 * 负责从产品发现页面提取商品和店铺数据
 */

class ProductDiscoveryExtractor {
  constructor() {
    this.data = [];
    this.isRunning = false;
    this.currentPage = 1;
    this.config = {
      maxPages: 5,
      waitTime: 2000
    };
    this.listContainer = null;
    this.cardSelector = '';
    this.observer = null;
  }

  /**
   * 检查是否在正确的页面
   */
  isTargetPage() {
    const hash = window.location.hash;
    const pathname = window.location.pathname;
    const url = window.location.href;

    // 检查URL特征 - 适配多种页面路径
    const isMarketPage = hash.includes('/market') ||
                        hash.includes('/category') ||
                        hash.includes('/product/discovery') ||
                        pathname.includes('/market') ||
                        pathname.includes('/class_analysis') ||      // 类目属性分析
                        pathname.includes('/mc/free/class') ||       // 免费版类目分析
                        url.includes('cateId=');                      // 带类目ID的页面

    // 检查页面特征 - 更广泛的商品列表选择器
    const hasProductList = document.querySelector(
      '.product-list, [class*="productList"], [class*="ProductList"], ' +
      '[class*="goods-list"], [class*="item-list"], [class*="cate-list"], ' +
      '.ant-list-items, .next-list-items, [class*="table"]'
    ) !== null;

    return isMarketPage || hasProductList;
  }

  /**
   * 初始化提取器
   */
  async initialize() {
    console.log('[Extractor] 初始化...');

    // 探测列表容器
    this.listContainer = ElementDetector.detectListContainer();
    if (!this.listContainer) {
      throw new Error('未找到商品列表容器，请确保在产品发现页面');
    }

    // 探测卡片选择器
    this.cardSelector = ElementDetector.detectCardSelector(this.listContainer);

    console.log('[Extractor] 初始化完成:', {
      container: this.listContainer,
      cardSelector: this.cardSelector
    });

    return true;
  }

  /**
   * 等待页面加载完成
   */
  async waitForLoad(timeout = 10000) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();

      const check = () => {
        // 检查是否有商品卡片
        const cards = this.listContainer?.querySelectorAll(this.cardSelector);
        if (cards && cards.length > 0) {
          resolve();
          return;
        }

        // 检查是否有加载指示器
        const loading = document.querySelector('.loading, .ant-spin, [class*="loading"], [class*="Loading"]');
        if (loading && Date.now() - startTime < timeout) {
          setTimeout(check, 500);
          return;
        }

        if (Date.now() - startTime < timeout) {
          setTimeout(check, 500);
        } else {
          reject(new Error('等待页面加载超时'));
        }
      };

      check();
    });
  }

  /**
   * 等待指定时间
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 提取单页数据
   */
  extractPageData() {
    const cards = this.listContainer.querySelectorAll(this.cardSelector);
    const pageData = [];

    console.log(`[Extractor] 找到 ${cards.length} 个商品卡片`);

    cards.forEach((card, index) => {
      try {
        const item = this.parseCard(card);
        if (item && (item.productUrl || item.shopName)) {
          pageData.push(item);
        }
      } catch (err) {
        console.warn(`[Extractor] 解析第 ${index + 1} 个卡片失败:`, err);
      }
    });

    console.log(`[Extractor] 成功提取 ${pageData.length} 条数据`);
    return pageData;
  }

  /**
   * 解析单个商品卡片
   */
  parseCard(card) {
    const result = {
      productTitle: '',
      productUrl: '',
      productId: '',
      shopName: '',
      shopUrl: '',
      shopId: '',
      price: '',
      sales: '',
      category: this.getCurrentCategory(),
      extractTime: new Date().toLocaleString('zh-CN'),
      page: this.currentPage
    };

    // 提取商品信息
    const productInfo = ElementDetector.extractProductInfo(card);
    Object.assign(result, productInfo);

    // 提取店铺信息
    const shopInfo = ElementDetector.extractShopInfo(card);
    Object.assign(result, shopInfo);

    // 提取价格和销量
    const metrics = ElementDetector.extractMetrics(card);
    Object.assign(result, metrics);

    // 数据清洗
    result.productTitle = this.cleanText(result.productTitle);
    result.shopName = this.cleanText(result.shopName);

    return result;
  }

  /**
   * 获取当前类目
   */
  getCurrentCategory() {
    // 尝试从页面获取当前选中的类目
    const categorySelectors = [
      '.category-select .ant-select-selection-selected-value',
      '.category-select .next-select-text',
      '[class*="category"] [class*="selected"]',
      '.breadcrumb-item:last-child',
      '.current-category'
    ];

    for (const selector of categorySelectors) {
      const el = document.querySelector(selector);
      if (el) {
        return el.textContent?.trim() || '';
      }
    }

    // 从URL参数获取
    const hash = window.location.hash;
    const categoryMatch = hash.match(/category[=/]([^/&]+)/);
    if (categoryMatch) {
      return decodeURIComponent(categoryMatch[1]);
    }

    return '';
  }

  /**
   * 文本清洗
   */
  cleanText(text) {
    if (!text) return '';
    return text
      .replace(/\s+/g, ' ')
      .replace(/[\n\r\t]/g, '')
      .trim();
  }

  /**
   * 翻页
   */
  async goToPage(pageNum) {
    console.log(`[Extractor] 翻页到第 ${pageNum} 页`);

    // 方法1: 通过分页控件点击
    const pagination = ElementDetector.detectPagination();
    if (pagination) {
      // 尝试找到对应页码的按钮
      const pageButton = pagination.pageButtons?.[pageNum - 1];
      if (pageButton) {
        pageButton.click();
        this.currentPage = pageNum;
        await this.delay(this.config.waitTime);
        await this.waitForLoad();
        return true;
      }

      // 尝试点击下一页
      if (pagination.nextButton && pageNum === this.currentPage + 1) {
        pagination.nextButton.click();
        this.currentPage = pageNum;
        await this.delay(this.config.waitTime);
        await this.waitForLoad();
        return true;
      }
    }

    // 方法2: 通过URL参数翻页
    const url = new URL(window.location.href);
    const hash = window.location.hash;

    // 检查URL中是否有page参数
    if (hash.includes('page=') || url.searchParams.has('page')) {
      const newHash = hash.replace(/page=\d+/, `page=${pageNum}`);
      window.location.hash = newHash;
      this.currentPage = pageNum;
      await this.delay(this.config.waitTime);
      await this.waitForLoad();
      return true;
    }

    // 方法3: 滚动加载（无限滚动）
    const scrollResult = await this.scrollToLoad();
    if (scrollResult) {
      this.currentPage = pageNum;
      return true;
    }

    console.warn(`[Extractor] 无法翻页到第 ${pageNum} 页`);
    return false;
  }

  /**
   * 滚动加载（适用于无限滚动页面）
   */
  async scrollToLoad() {
    const previousCardCount = this.listContainer.querySelectorAll(this.cardSelector).length;

    // 滚动到底部
    window.scrollTo(0, document.body.scrollHeight);
    await this.delay(1000);

    // 检查是否有新内容加载
    const newCardCount = this.listContainer.querySelectorAll(this.cardSelector).length;

    if (newCardCount > previousCardCount) {
      await this.waitForLoad();
      return true;
    }

    return false;
  }

  /**
   * 开始批量提取
   */
  async extractAllPages(config = {}) {
    this.config = { ...this.config, ...config };
    this.isRunning = true;
    this.data = [];
    this.currentPage = 1;

    // 初始化
    await this.initialize();
    await this.waitForLoad();

    // 提取第一页
    const firstPageData = this.extractPageData();
    this.data.push(...firstPageData);

    this.sendProgress({
      current: 1,
      total: this.config.maxPages,
      count: this.data.length,
      status: `正在提取第 1 页，已获取 ${this.data.length} 条数据`
    });

    // 翻页提取
    for (let page = 2; page <= this.config.maxPages; page++) {
      if (!this.isRunning) {
        console.log('[Extractor] 提取已停止');
        break;
      }

      // 尝试翻页
      const hasNextPage = await this.goToPage(page);
      if (!hasNextPage) {
        console.log('[Extractor] 已到达最后一页');
        break;
      }

      // 重新初始化（页面可能变化）
      await this.initialize();
      await this.waitForLoad();

      // 提取数据
      const pageData = this.extractPageData();
      this.data.push(...pageData);

      this.sendProgress({
        current: page,
        total: this.config.maxPages,
        count: this.data.length,
        status: `正在提取第 ${page} 页，已获取 ${this.data.length} 条数据`
      });

      // 发送实时数据更新
      this.sendPageData(pageData);
    }

    this.isRunning = false;
    return this.data;
  }

  /**
   * 停止提取
   */
  stop() {
    this.isRunning = false;
  }

  /**
   * 发送进度更新
   */
  sendProgress(progress) {
    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.sendMessage({
        type: 'PROGRESS_UPDATE',
        data: progress
      }).catch(err => console.log('[Extractor] 发送进度失败:', err));
    }
  }

  /**
   * 发送页面数据
   */
  sendPageData(data) {
    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.sendMessage({
        type: 'PAGE_DATA',
        data: data
      }).catch(err => {});
    }
  }

  /**
   * 发送完成通知
   */
  sendComplete() {
    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.sendMessage({
        type: 'EXTRACTION_COMPLETE',
        data: this.data
      }).catch(err => console.log('[Extractor] 发送完成通知失败:', err));
    }
  }

  /**
   * 发送错误通知
   */
  sendError(error) {
    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.sendMessage({
        type: 'EXTRACTION_ERROR',
        error: error.message || String(error)
      }).catch(err => console.log('[Extractor] 发送错误通知失败:', err));
    }
  }

  /**
   * 导出Excel
   */
  exportToExcel() {
    if (typeof XLSX === 'undefined') {
      throw new Error('Excel库未加载');
    }

    const headers = ['商品标题', '商品链接', '店铺名称', '店铺链接', '价格', '销量', '类目', '页码', '提取时间'];
    const rows = this.data.map(item => [
      item.productTitle,
      item.productUrl,
      item.shopName,
      item.shopUrl,
      item.price,
      item.sales,
      item.category,
      item.page,
      item.extractTime
    ]);

    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);

    // 设置列宽
    ws['!cols'] = [
      { wch: 40 },
      { wch: 50 },
      { wch: 20 },
      { wch: 30 },
      { wch: 10 },
      { wch: 10 },
      { wch: 15 },
      { wch: 8 },
      { wch: 20 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '产品发现数据');

    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    const filename = `产品发现数据_${timestamp}.xlsx`;

    XLSX.writeFile(wb, filename);
  }
}

// 导出模块
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ProductDiscoveryExtractor;
}
