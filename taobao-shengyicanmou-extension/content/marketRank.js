/**
 * 市场排行-商品排行页面数据提取模块
 * 处理"商品排行"页面的数据提取和展示
 */

window.MarketRank = {
  isCollecting: false,
  allData: [],
  currentPage: 1,
  totalPages: 1,
  collectConfig: {
    delay: 2000,
    maxPages: 15
  },

  /**
   * 检测是否在商品排行页面
   */
  isProductRankPage() {
    // 首先检查是否有店铺排行专属表格
    const shopTable = document.querySelector('.op-market-shop-rank-table');
    if (shopTable) return false;

    // 检查商品排行专属表格
    const productTable = document.querySelector('.op-market-item-rank-table, .refund-item-rank');
    if (productTable) return true;

    // 检查表头
    const headers = document.querySelectorAll('.ant-table-thead th');
    let hasProductColumn = false;
    let hasShopOnlyColumn = false;

    for (const th of headers) {
      const text = th.textContent?.trim() || '';
      // 有"商品"或"产品"列的是商品排行
      if (text.includes('商品') || text.includes('产品')) {
        hasProductColumn = true;
      }
      // 只有"店铺"列没有"商品"列的是店铺排行
      if (text === '店铺' && !hasProductColumn) {
        hasShopOnlyColumn = true;
      }
    }

    if (hasProductColumn) return true;
    if (hasShopOnlyColumn) return false;

    // 检查是否有商品链接（排除店铺链接）
    const productLinks = document.querySelectorAll('a[href*="item"]');
    if (productLinks.length > 3) return true;

    // 检查是否有普通表格（商品排行通常有）
    const anyTable = document.querySelector('.alife-dt-card-common-table');
    if (anyTable) return true;

    return false;
  },

  /**
   * 添加商品排行按钮
   */
  addButton() {
    try {
      if (!this.isProductRankPage()) {
        const existingContainer = document.getElementById('sycm-product-rank-btn-container');
        if (existingContainer) {
          existingContainer.remove();
        }
        return;
      }

      if (document.getElementById('sycm-product-rank-btn-container')) {
        return;
      }

      let targetElement = this.findTargetElement();
      if (!targetElement) {
        console.log('[MarketRank-Product] 未找到目标容器');
        return;
      }

      console.log('[MarketRank-Product] 找到目标元素:', targetElement.tagName);

      const btnContainer = document.createElement('span');
      btnContainer.id = 'sycm-product-rank-btn-container';
      btnContainer.style.cssText = 'display: inline-flex; gap: 8px; margin-left: 12px; vertical-align: middle;';

      // 查看当前页按钮
      const viewBtn = document.createElement('button');
      viewBtn.id = 'sycm-view-product-rank-btn';
      viewBtn.textContent = '👁️ 查看当前页';
      viewBtn.style.cssText = `
        padding: 4px 12px;
        background: linear-gradient(135deg, #52c41a 0%, #73d13d 100%);
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        font-weight: 500;
        z-index: 9999;
      `;

      viewBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log('[MarketRank-Product] 查看当前页按钮被点击');
        this.createModal();
      });

      btnContainer.appendChild(viewBtn);

      if (targetElement.parentNode) {
        try {
          if (targetElement.nextSibling) {
            targetElement.parentNode.insertBefore(btnContainer, targetElement.nextSibling);
          } else {
            targetElement.parentNode.appendChild(btnContainer);
          }
          console.log('[MarketRank-Product] ✅ 商品排行按钮添加成功');
        } catch (insertErr) {
          console.error('[MarketRank-Product] 插入按钮失败:', insertErr);
        }
      }
    } catch (err) {
      console.error('[MarketRank-Product] 添加按钮失败:', err);
    }
  },

  /**
   * 查找目标元素
   */
  findTargetElement() {
    const allElements = document.querySelectorAll('*');
    let bangdanTypeElement = null;

    for (const el of allElements) {
      if (el.textContent && el.textContent.trim() === '榜单类型') {
        bangdanTypeElement = el;
        break;
      }
    }

    if (bangdanTypeElement) {
      const parent = bangdanTypeElement.parentElement;
      if (parent) {
        const youzhiElements = parent.querySelectorAll('*');
        for (const el of youzhiElements) {
          if (el.textContent && el.textContent.trim() === '优质低退') {
            return el;
          }
        }
      }
    }

    for (const el of allElements) {
      if (el.textContent && el.textContent.trim() === '优质低退') {
        return el;
      }
    }

    const labels = document.querySelectorAll('label, span, div, a, button');
    for (const el of labels) {
      if (el.textContent && el.textContent.includes('优质低退')) {
        return el;
      }
    }

    return document.querySelector('.item-custom-search');
  },

  /**
   * 显示抓取设置弹窗
   */
  showCollectModal() {
    const existingModal = document.getElementById('sycm-collect-config-modal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'sycm-collect-config-modal';
    modal.innerHTML = `
      <div id="sycm-collect-config-overlay" style="
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.6);
        z-index: 999999;
        display: flex;
        justify-content: center;
        align-items: center;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      ">
        <div style="
          background: white;
          border-radius: 12px;
          width: 400px;
          padding: 24px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        ">
          <h3 style="margin: 0 0 20px 0; font-size: 18px; color: #333;">📥 抓取全部数据设置</h3>

          <div style="margin-bottom: 16px;">
            <label style="display: block; margin-bottom: 8px; color: #666; font-size: 14px;">翻页延迟（毫秒）</label>
            <input type="number" id="sycm-collect-delay" value="${this.collectConfig.delay}" min="1000" max="10000" step="500" style="
              width: 100%;
              padding: 8px 12px;
              border: 1px solid #d9d9d9;
              border-radius: 4px;
              font-size: 14px;
              box-sizing: border-box;
            ">
            <div style="margin-top: 6px; font-size: 12px; color: #999;">
              建议：2000毫秒（2秒），避免请求过快被限制
            </div>
          </div>

          <div style="margin-bottom: 24px;">
            <label style="display: block; margin-bottom: 8px; color: #666; font-size: 14px;">抓取页数</label>
            <input type="number" id="sycm-collect-pages" value="${this.collectConfig.maxPages}" min="1" max="50" style="
              width: 100%;
              padding: 8px 12px;
              border: 1px solid #d9d9d9;
              border-radius: 4px;
              font-size: 14px;
              box-sizing: border-box;
            ">
            <div style="margin-top: 6px; font-size: 12px; color: #999;">
              每页约20条数据，请根据总页数设置
            </div>
          </div>

          <div style="display: flex; gap: 12px; justify-content: flex-end;">
            <button id="sycm-collect-cancel" style="
              padding: 8px 16px;
              background: #f5f5f5;
              color: #666;
              border: none;
              border-radius: 4px;
              cursor: pointer;
              font-size: 14px;
            ">取消</button>
            <button id="sycm-collect-start" style="
              padding: 8px 16px;
              background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
              color: white;
              border: none;
              border-radius: 4px;
              cursor: pointer;
              font-size: 14px;
              font-weight: 500;
            ">开始抓取</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('sycm-collect-cancel').addEventListener('click', () => {
      modal.remove();
    });

    document.getElementById('sycm-collect-config-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'sycm-collect-config-overlay') {
        modal.remove();
      }
    });

    document.getElementById('sycm-collect-start').addEventListener('click', () => {
      const delay = parseInt(document.getElementById('sycm-collect-delay').value) || 2000;
      const pages = parseInt(document.getElementById('sycm-collect-pages').value) || 15;

      this.collectConfig.delay = delay;
      this.collectConfig.maxPages = pages;

      modal.remove();
      this.startCollectAllData();
    });
  },

  /**
   * 开始抓取全部数据
   */
  async startCollectAllData() {
    if (this.isCollecting) {
      alert('正在抓取数据中，请稍候...');
      return;
    }

    this.isCollecting = true;
    this.allData = [];
    this.currentPage = 1;

    // 显示进度弹窗
    this.showProgressModal();

    try {
      // 获取总页数
      const paginationInfo = this.getPaginationInfo();
      this.totalPages = Math.min(paginationInfo.totalPages || this.collectConfig.maxPages, this.collectConfig.maxPages);

      console.log(`[MarketRank-Product] 开始抓取，总页数: ${this.totalPages}`);

      // 抓取第一页
      await this.collectCurrentPage();

      // 循环抓取剩余页面
      while (this.currentPage < this.totalPages) {
        const hasNext = await this.goToNextPage();
        if (!hasNext) {
          console.log('[MarketRank-Product] 没有下一页了，停止抓取');
          break;
        }

        // 等待页面加载
        await this.sleep(this.collectConfig.delay);

        // 抓取当前页
        await this.collectCurrentPage();
      }

      console.log(`[MarketRank-Product] 抓取完成，共 ${this.allData.length} 条数据`);

      // 关闭进度弹窗，显示结果
      this.closeProgressModal();
      this.showDataModal(this.allData);

    } catch (err) {
      console.error('[MarketRank-Product] 抓取数据出错:', err);
      this.closeProgressModal();
      alert('抓取数据出错: ' + err.message);
    } finally {
      this.isCollecting = false;
    }
  },

  /**
   * 获取分页信息
   */
  getPaginationInfo() {
    const result = { currentPage: 1, totalPages: 1 };

    try {
      // 查找分页组件
      const pagination = document.querySelector('.ant-pagination');
      if (pagination) {
        // 获取当前页
        const currentPageEl = pagination.querySelector('.ant-pagination-item-active');
        if (currentPageEl) {
          result.currentPage = parseInt(currentPageEl.textContent) || 1;
        }

        // 获取总页数（查找最大的页码数字）
        const pageItems = pagination.querySelectorAll('.ant-pagination-item');
        let maxPage = 1;
        pageItems.forEach(item => {
          const pageNum = parseInt(item.textContent);
          if (pageNum && pageNum > maxPage) {
            maxPage = pageNum;
          }
        });
        result.totalPages = maxPage;
      }
    } catch (e) {
      console.error('[MarketRank-Product] 获取分页信息失败:', e);
    }

    return result;
  },

  /**
   * 抓取当前页数据
   */
  async collectCurrentPage() {
    console.log(`[MarketRank-Product] 抓取第 ${this.currentPage} 页数据...`);

    const tableInfo = this.getTableData();
    if (!tableInfo || !tableInfo.data || tableInfo.data.length === 0) {
      console.log(`[MarketRank-Product] 第 ${this.currentPage} 页没有数据`);
      return;
    }

    // 添加页码信息到每条数据
    const pageData = tableInfo.data.map(item => ({
      ...item,
      pageNum: this.currentPage
    }));

    this.allData = this.allData.concat(pageData);

    console.log(`[MarketRank-Product] 第 ${this.currentPage} 页抓取完成，本页 ${pageData.length} 条，总计 ${this.allData.length} 条`);

    // 更新进度
    this.updateProgress(this.currentPage, this.totalPages, this.allData.length);
  },

  /**
   * 点击下一页
   */
  async goToNextPage() {
    return new Promise((resolve) => {
      try {
        const pagination = document.querySelector('.ant-pagination');
        if (!pagination) {
          resolve(false);
          return;
        }

        // 查找下一页按钮
        const nextBtn = pagination.querySelector('.ant-pagination-next');
        if (!nextBtn) {
          resolve(false);
          return;
        }

        // 检查是否禁用
        if (nextBtn.classList.contains('ant-pagination-disabled')) {
          resolve(false);
          return;
        }

        // 点击下一页
        const nextLink = nextBtn.querySelector('a');
        if (nextLink) {
          nextLink.click();
          this.currentPage++;
          console.log(`[MarketRank-Product] 点击下一页，当前页: ${this.currentPage}`);
          resolve(true);
        } else {
          resolve(false);
        }
      } catch (e) {
        console.error('[MarketRank-Product] 点击下一页失败:', e);
        resolve(false);
      }
    });
  },

  /**
   * 显示进度弹窗
   */
  showProgressModal() {
    const existingModal = document.getElementById('sycm-progress-modal');
    if (existingModal) existingModal.remove();

    const modal = document.createElement('div');
    modal.id = 'sycm-progress-modal';
    modal.innerHTML = `
      <div style="
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.6);
        z-index: 999999;
        display: flex;
        justify-content: center;
        align-items: center;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      ">
        <div style="
          background: white;
          border-radius: 12px;
          width: 400px;
          padding: 24px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
          text-align: center;
        ">
          <div style="font-size: 48px; margin-bottom: 16px;">⏳</div>
          <h3 style="margin: 0 0 16px 0; font-size: 18px; color: #333;">正在抓取数据...</h3>
          <div id="sycm-progress-text" style="font-size: 14px; color: #666; margin-bottom: 16px;">
            第 1 / ${this.totalPages} 页
          </div>
          <div id="sycm-progress-count" style="font-size: 14px; color: #1890ff; margin-bottom: 16px;">
            已抓取: 0 条
          </div>
          <div style="width: 100%; height: 8px; background: #f0f0f0; border-radius: 4px; overflow: hidden;">
            <div id="sycm-progress-bar" style="width: 0%; height: 100%; background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%); transition: width 0.3s;"></div>
          </div>
          <button id="sycm-progress-cancel" style="
            margin-top: 20px;
            padding: 8px 24px;
            background: #f5f5f5;
            color: #666;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
          ">取消</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('sycm-progress-cancel').addEventListener('click', () => {
      this.isCollecting = false;
      this.closeProgressModal();
    });
  },

  /**
   * 更新进度
   */
  updateProgress(currentPage, totalPages, totalCount) {
    const progressText = document.getElementById('sycm-progress-text');
    const progressCount = document.getElementById('sycm-progress-count');
    const progressBar = document.getElementById('sycm-progress-bar');

    if (progressText) {
      progressText.textContent = `第 ${currentPage} / ${totalPages} 页`;
    }
    if (progressCount) {
      progressCount.textContent = `已抓取: ${totalCount} 条`;
    }
    if (progressBar) {
      const percentage = (currentPage / totalPages) * 100;
      progressBar.style.width = `${percentage}%`;
    }
  },

  /**
   * 关闭进度弹窗
   */
  closeProgressModal() {
    const modal = document.getElementById('sycm-progress-modal');
    if (modal) {
      modal.remove();
    }
  },

  /**
   * 延迟函数
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  /**
   * 创建数据展示弹窗（查看当前页）
   */
  createModal() {
    const tableInfo = this.getTableData();
    if (!tableInfo || !tableInfo.data || tableInfo.data.length === 0) {
      alert('未找到商品排行数据，请确保表格已加载');
      return;
    }
    this.showDataModal(tableInfo.data);
  },

  /**
   * 获取商品表格数据
   */
  getTableData() {
    console.log('[MarketRank-Product] 开始查找商品表格...');

    const tableContainer = document.querySelector('.op-market-item-rank-table, .alife-dt-card-common-table, .refund-item-rank');
    if (!tableContainer) {
      console.log('[MarketRank-Product] 未找到商品表格容器');
      return null;
    }

    const tbody = tableContainer.querySelector('.ant-table-tbody');
    if (!tbody) {
      console.log('[MarketRank-Product] 未找到表格主体');
      return null;
    }

    const headers = this.getTableHeaders();
    if (!headers) {
      console.log('[MarketRank-Product] 未找到表头');
      return null;
    }

    // 尝试多种行选择器
    let rows = tbody.querySelectorAll('tr.ant-table-row');
    if (rows.length === 0) {
      rows = tbody.querySelectorAll('tr');
    }
    console.log('[MarketRank-Product] 找到商品行数:', rows.length);

    if (rows.length === 0) {
      return null;
    }

    const data = [];
    rows.forEach((row, index) => {
      try {
        const rowData = this.extractRowData(row, headers);
        // 打印第一条数据的详细信息用于调试
        if (index === 0) {
          console.log('[MarketRank-Product] 第一行数据详情:', {
            productId: rowData.productId,
            productTitle: rowData.productTitle,
            productUrl: rowData.productUrl,
            keywords: rowData.keywords,
            shopName: rowData.shopName
          });
          // 打印第一行的HTML结构用于调试
          console.log('[MarketRank-Product] 第一行HTML:', row.outerHTML.substring(0, 2000));
        }
        if (rowData && (rowData.productId || rowData.productTitle)) {
          rowData.index = index + 1;
          data.push(rowData);
        }
      } catch (e) {
        console.error('[MarketRank-Product] 解析商品行数据失败:', e);
      }
    });

    console.log('[MarketRank-Product] 成功提取商品数据条数:', data.length);
    return { tbody, rows, data, headers };
  },

  /**
   * 获取表头信息
   */
  getTableHeaders() {
    const tableContainer = document.querySelector('.op-market-item-rank-table, .alife-dt-card-common-table, .refund-item-rank');
    if (!tableContainer) {
      console.log('[MarketRank-Product] 未找到表格容器');
      return null;
    }

    const thead = tableContainer.querySelector('.ant-table-thead');
    if (!thead) {
      console.log('[MarketRank-Product] 未找到表头元素');
      return null;
    }

    const headers = [];
    const thElements = thead.querySelectorAll('th');

    if (thElements.length === 0) {
      console.log('[MarketRank-Product] 表头中没有th元素');
      return null;
    }

    thElements.forEach((th, index) => {
      const text = th.textContent?.trim() || '';
      const key = this.getColumnKey(text);
      headers.push({
        index,
        text,
        key
      });
      // 打印关键词列的检测
      if (text.includes('关键词')) {
        console.log('[MarketRank-Product] 检测到关键词列:', { index, text, key });
      }
    });

    console.log('[MarketRank-Product] 商品表头结构:', headers);
    return headers;
  },

  /**
   * 根据表头文本获取列标识
   */
  getColumnKey(headerText) {
    if (headerText.includes('排名')) return 'rank';
    // 先检查"商品关键词"，再检查"商品"，避免误判
    if (headerText.includes('关键词')) return 'keywords';
    if (headerText.includes('商品') || headerText.includes('产品')) return 'product';
    if (headerText.includes('店铺')) return 'shop';
    if (headerText.includes('支付金额')) return 'payAmount';
    if (headerText.includes('支付件数')) return 'payItemCount';
    if (headerText.includes('支付买家')) return 'payBuyer';
    if (headerText.includes('访客') || headerText.includes('UV')) return 'uv';
    if (headerText.includes('搜索')) return 'searchUv';
    if (headerText.includes('加购')) return 'cart';
    if (headerText.includes('收藏')) return 'collect';
    if (headerText.includes('退款率')) return 'refundRate';
    if (headerText.includes('亮点')) return 'highlight';
    if (headerText.includes('操作')) return 'action';
    return 'other';
  },

  /**
   * 提取单行数据
   */
  extractRowData(row, headers) {
    const result = {
      rank: '',
      productId: '',
      productTitle: '',
      productUrl: '',
      productImage: '',
      keywords: '',
      shopName: '',
      shopUrl: '',
      payAmount: '',
      payBuyerCount: '',
      uv: '',
      searchUv: '',
      cartBuyerCount: '',
      collectBuyerCount: '',
      refundRate: '',
      highlight: ''
    };

    try {
      const cells = row.querySelectorAll('td');
      if (cells.length < 3) return result;

      headers.forEach((header) => {
        const cell = cells[header.index];
        if (!cell) {
          console.log('[MarketRank-Product] 未找到单元格:', header.index, header.key);
          return;
        }

        switch (header.key) {
          case 'rank':
            // 优先查找current-rank（交易/流量榜单）
            const rankEl = cell.querySelector('.current-rank');
            if (rankEl) {
              const rankImg = rankEl.querySelector('.rank-img');
              if (rankImg) {
                const src = rankImg.src || '';
                if (src.includes('O1CN01DXTKWC')) result.rank = '1';
                else if (src.includes('O1CN01X0pxSi')) result.rank = '2';
                else if (src.includes('O1CN018xH1Ts')) result.rank = '3';
                else result.rank = rankEl.textContent?.trim() || '';
              } else {
                result.rank = rankEl.textContent?.trim() || '';
              }
            }
            // 查找outside-top-three-rank
            if (!result.rank) {
              const rankText = cell.querySelector('.outside-top-three-rank');
              if (rankText) {
                result.rank = rankText.textContent?.trim();
              }
            }
            // 查找优质低退的number-td
            if (!result.rank) {
              const numberTd = cell.querySelector('.alife-dt-card-common-table-number-td');
              if (numberTd) {
                const rankImg = numberTd.querySelector('img');
                if (rankImg) {
                  const src = rankImg.src || '';
                  if (src.includes('O1CN01DXTKWC')) result.rank = '1';
                  else if (src.includes('O1CN01X0pxSi')) result.rank = '2';
                  else if (src.includes('O1CN018xH1Ts')) result.rank = '3';
                } else {
                  result.rank = numberTd.textContent?.trim() || '';
                }
              }
            }
            break;

          case 'product':
            // 1. 首先尝试从 .goodsName a 获取商品标题和链接（标准结构）
            const goodsNameLink = cell.querySelector('.goodsName a');
            if (goodsNameLink) {
              result.productTitle = goodsNameLink.textContent?.trim() || '';
              result.productUrl = goodsNameLink.href || '';
              const idMatch = result.productUrl.match(/id=(\d+)/);
              if (idMatch) result.productId = idMatch[1];
            } else {
              // 2. 尝试从其他链接获取
              let linkEl = cell.querySelector('a[href*="item"]');
              if (linkEl) {
                result.productUrl = linkEl.href || '';
                result.productTitle = linkEl.textContent?.trim() || '';
                const idMatch = result.productUrl.match(/id=(\d+)/);
                if (idMatch) result.productId = idMatch[1];
              }
            }

            // 获取商品图片
            const imgEl = cell.querySelector('img');
            if (imgEl) {
              result.productImage = imgEl.src || '';
            }

            // 优质低退：从goods-subIndex提取商品ID
            if (!result.productId) {
              const subIndexEl = cell.querySelector('.goods-subIndex-text');
              if (subIndexEl) {
                const idMatch = subIndexEl.textContent?.match(/ID:(\d+)/);
                if (idMatch) {
                  result.productId = idMatch[1];
                }
              }
            }
            break;

          case 'keywords':
            // 直接查找关键词项，不依赖于容器
            const keywordItems = cell.querySelectorAll('.keyword-item');
            if (keywordItems.length > 0) {
              const keywords = [];
              keywordItems.forEach(item => {
                const keyword = item.textContent?.trim();
                if (keyword) keywords.push(keyword);
              });
              result.keywords = keywords.join(',');
            }
            break;

          case 'shop':
            // 尝试多种店铺选择器
            const shopSelectors = [
              '.sycm-common-shop-td .shopName a',
              '.low-shop-td-v2 .shopName a',
              '.low-shop-td-v1 .shopName a',
              '.sycm-common-shop-td a',
              '.shopName a'
            ];
            for (const selector of shopSelectors) {
              const shopLink = cell.querySelector(selector);
              if (shopLink) {
                result.shopName = shopLink.textContent?.trim() || '';
                result.shopUrl = shopLink.href || '';
                break;
              }
            }
            // 如果没有找到，尝试直接从单元格提取
            if (!result.shopName) {
              const shopNameEl = cell.querySelector('.shopName, [class*="shop"]');
              if (shopNameEl) {
                result.shopName = shopNameEl.textContent?.trim() || '';
              }
            }
            break;

          case 'payAmount':
            const payContainer = cell.querySelector('.alife-dt-card-common-table-amount, .alife-dt-card-common-table-sortable-td');
            if (payContainer) {
              const payEl = payContainer.querySelector('.alife-dt-card-common-table-ordered-value span, .alife-dt-card-common-table-sortable-value span');
              if (payEl) {
                result.payAmount = payEl.textContent?.trim() || '';
              }
            }
            break;

          case 'payBuyer':
            // 支持sortable和ordered两种结构
            const buyerSelectors = ['.alife-dt-card-common-table-payBuyerCnt', '.alife-dt-card-common-table-payByrCnt', '.alife-dt-card-common-table-sortable-td', '.alife-dt-card-common-table-ordered-td'];
            for (const selector of buyerSelectors) {
              const buyerContainer = cell.querySelector(selector);
              if (buyerContainer) {
                const buyerEl = buyerContainer.querySelector('.alife-dt-card-common-table-ordered-value span, .alife-dt-card-common-table-sortable-value span');
                if (buyerEl) {
                  result.payBuyerCount = buyerEl.textContent?.trim() || '';
                  break;
                }
              }
            }
            break;

          case 'uv':
            // 支持sortable和ordered两种结构
            const uvSelectors = ['.alife-dt-card-common-table-uv', '.alife-dt-card-common-table-sortable-td', '.alife-dt-card-common-table-ordered-td'];
            for (const selector of uvSelectors) {
              const uvContainer = cell.querySelector(selector);
              if (uvContainer) {
                const uvEl = uvContainer.querySelector('.alife-dt-card-common-table-ordered-value span, .alife-dt-card-common-table-sortable-value span');
                if (uvEl) {
                  result.uv = uvEl.textContent?.trim() || '';
                  break;
                }
              }
            }
            break;

          case 'searchUv':
            const searchContainer = cell.querySelector('.alife-dt-card-common-table-searchUv, .alife-dt-card-common-table-sortable-td');
            if (searchContainer) {
              const searchEl = searchContainer.querySelector('.alife-dt-card-common-table-ordered-value span, .alife-dt-card-common-table-sortable-value span');
              if (searchEl) {
                result.searchUv = searchEl.textContent?.trim() || '';
              }
            }
            break;

          case 'cart':
            // 支持sortable和ordered两种结构，以及不同的类名
            const cartSelectors = ['.alife-dt-card-common-table-cartBuyerCnt', '.alife-dt-card-common-table-cartByrCnt', '.alife-dt-card-common-table-sortable-td', '.alife-dt-card-common-table-ordered-td'];
            for (const selector of cartSelectors) {
              const cartContainer = cell.querySelector(selector);
              if (cartContainer) {
                const cartEl = cartContainer.querySelector('.alife-dt-card-common-table-ordered-value span, .alife-dt-card-common-table-sortable-value span');
                if (cartEl) {
                  result.cartBuyerCount = cartEl.textContent?.trim() || '';
                  break;
                }
              }
            }
            break;

          case 'collect':
            // 支持sortable和ordered两种结构，以及不同的类名
            const collectSelectors = ['.alife-dt-card-common-table-collectBuyerCnt', '.alife-dt-card-common-table-cltByrCnt', '.alife-dt-card-common-table-sortable-td', '.alife-dt-card-common-table-ordered-td'];
            for (const selector of collectSelectors) {
              const collectContainer = cell.querySelector(selector);
              if (collectContainer) {
                const collectEl = collectContainer.querySelector('.alife-dt-card-common-table-ordered-value span, .alife-dt-card-common-table-sortable-value span');
                if (collectEl) {
                  result.collectBuyerCount = collectEl.textContent?.trim() || '';
                  break;
                }
              }
            }
            break;

          case 'refundRate':
            const refundContainer = cell.querySelector('.alife-dt-card-common-table-ordRfdRate, .alife-dt-card-common-table-sortable-td');
            if (refundContainer) {
              const refundEl = refundContainer.querySelector('.alife-dt-card-common-table-sortable-value span');
              if (refundEl) {
                result.refundRate = refundEl.textContent?.trim() || '';
              }
            }
            break;

          case 'highlight':
            // 提取商品亮点标签
            const highlightEls = cell.querySelectorAll('span');
            const highlights = [];
            highlightEls.forEach(el => {
              const text = el.textContent?.trim();
              if (text && text.length > 0 && text.length < 20) {
                highlights.push(text);
              }
            });
            if (highlights.length > 0) {
              result.highlight = highlights.join(', ');
            }
            break;
        }
      });

    } catch (e) {
      console.error('[MarketRank-Product] 提取商品行数据出错:', e);
    }

    return result;
  },

  /**
   * 显示数据弹窗
   */
  showDataModal(data) {
    const existingModal = document.getElementById('sycm-market-rank-modal');
    if (existingModal) existingModal.remove();

    const rankType = this.getSelectedRankType();
    const category = this.getCurrentCategory();
    const statDate = this.getStatDate();

    const titleText = rankType
      ? `📊 ${rankType} - ${category.name || '未知类目'} - ${statDate}`
      : `📊 商品排行 - ${category.name || '未知类目'} - ${statDate}`;

    // 分析数据结构
    const hasPayBuyer = data.some(item => item.payBuyerCount);
    const hasUv = data.some(item => item.uv);
    const hasSearchUv = data.some(item => item.searchUv);
    const hasCart = data.some(item => item.cartBuyerCount);
    const hasCollect = data.some(item => item.collectBuyerCount);
    const hasKeywords = data.some(item => item.keywords);
    const hasPageNum = data.some(item => item.pageNum);
    const hasRefundRate = data.some(item => item.refundRate);
    const hasHighlight = data.some(item => item.highlight);

    // 动态生成表头
    let tableHeaders = `
      <th style="padding: 12px; text-align: center; border-bottom: 1px solid #e8e8e8; width: 60px;">排名</th>
      <th style="padding: 12px; text-align: center; border-bottom: 1px solid #e8e8e8; width: 80px;">图片</th>
      <th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8;">商品标题</th>
      <th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8;">店铺</th>
    `;

    if (hasKeywords) {
      tableHeaders += `<th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8; width: 150px;">商品关键词</th>`;
    }
    if (hasPayBuyer) {
      tableHeaders += `<th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8; width: 100px;">支付买家数</th>`;
    }
    if (hasUv) {
      tableHeaders += `<th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8; width: 100px;">访客数</th>`;
    }
    if (hasSearchUv) {
      tableHeaders += `<th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8; width: 100px;">搜索访客</th>`;
    }
    if (hasCart) {
      tableHeaders += `<th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8; width: 100px;">加购人数</th>`;
    }
    if (hasCollect) {
      tableHeaders += `<th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8; width: 100px;">收藏人数</th>`;
    }
    if (hasPageNum) {
      tableHeaders += `<th style="padding: 12px; text-align: center; border-bottom: 1px solid #e8e8e8; width: 80px;">页码</th>`;
    }
    if (hasRefundRate) {
      tableHeaders += `<th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8; width: 100px;">退款率</th>`;
    }
    if (hasHighlight) {
      tableHeaders += `<th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8; width: 150px;">商品亮点</th>`;
    }

    // 生成表格行
    const tableRows = data.map((item, index) => {
      let rowHtml = `
        <td style="padding: 8px 12px; text-align: center; color: #999;">${item.rank || index + 1}</td>
        <td style="padding: 8px 12px; text-align: center;">
          ${item.productImage ? `<img src="${item.productImage}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px; border: 1px solid #e8e8e8;">` : '-'}
        </td>
        <td style="padding: 8px 12px;">
          <a href="${item.productUrl}" target="_blank" style="color: #ff6b00; text-decoration: none; font-weight: 500;">${item.productTitle || '-'}</a>
        </td>
        <td style="padding: 8px 12px;">${item.shopName || '-'}</td>
      `;

      if (hasKeywords) {
        rowHtml += `<td style="padding: 8px 12px; color: #666; font-size: 12px;">${item.keywords || '-'}</td>`;
      }
      if (hasPayBuyer) {
        rowHtml += `<td style="padding: 8px 12px; text-align: right; color: #333;">${item.payBuyerCount || '-'}</td>`;
      }
      if (hasUv) {
        rowHtml += `<td style="padding: 8px 12px; text-align: right; color: #ff6b00;">${item.uv || '-'}</td>`;
      }
      if (hasSearchUv) {
        rowHtml += `<td style="padding: 8px 12px; text-align: right; color: #1890ff;">${item.searchUv || '-'}</td>`;
      }
      if (hasCart) {
        rowHtml += `<td style="padding: 8px 12px; text-align: right; color: #52c41a;">${item.cartBuyerCount || '-'}</td>`;
      }
      if (hasCollect) {
        rowHtml += `<td style="padding: 8px 12px; text-align: right; color: #722ed1;">${item.collectBuyerCount || '-'}</td>`;
      }
      if (hasPageNum) {
        rowHtml += `<td style="padding: 8px 12px; text-align: center; color: #999;">第${item.pageNum}页</td>`;
      }
      if (hasRefundRate) {
        rowHtml += `<td style="padding: 8px 12px; text-align: right; color: #ff4d4f;">${item.refundRate || '-'}</td>`;
      }
      if (hasHighlight) {
        rowHtml += `<td style="padding: 8px 12px; color: #52c41a; font-size: 12px;">${item.highlight || '-'}</td>`;
      }

      return `<tr style="border-bottom: 1px solid #f0f0f0;" data-index="${index}">${rowHtml}</tr>`;
    }).join('');

    const modal = document.createElement('div');
    modal.id = 'sycm-market-rank-modal';
    modal.innerHTML = `
      <div id="sycm-market-rank-overlay" style="
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.6);
        z-index: 999999;
        display: flex;
        justify-content: center;
        align-items: center;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      ">
        <div id="sycm-market-rank-content" style="
          background: white;
          border-radius: 12px;
          width: 90%;
          max-width: 1400px;
          max-height: 85vh;
          display: flex;
          flex-direction: column;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
          overflow: hidden;
        ">
          <div style="
            padding: 20px 24px;
            border-bottom: 1px solid #e8e8e8;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: linear-gradient(135deg, #52c41a 0%, #73d13d 100%);
            color: white;
          ">
            <h2 style="margin: 0; font-size: 18px; font-weight: 600;">${titleText}</h2>
            <button id="sycm-market-rank-close" style="
              background: rgba(255,255,255,0.2);
              border: none;
              color: white;
              width: 32px;
              height: 32px;
              border-radius: 50%;
              cursor: pointer;
              font-size: 18px;
            ">×</button>
          </div>

          <div style="flex: 1; overflow: auto; padding: 0;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <thead style="background: #f8f9fa; position: sticky; top: 0; z-index: 10;">
                <tr>${tableHeaders}</tr>
              </thead>
              <tbody>${tableRows}</tbody>
            </table>
          </div>

          <div style="
            padding: 16px 24px;
            border-top: 1px solid #e8e8e8;
            background: #fafafa;
            display: flex;
            justify-content: space-between;
            align-items: center;
          ">
            <div style="font-size: 13px; color: #666;">
              📁 类目: ${category.path || category.name || '未知'} | 📅 日期: ${statDate} | 共 ${data.length} 条数据
            </div>
            <div style="display: flex; gap: 10px;">
              <button id="sycm-market-rank-collect" style="
                padding: 10px 24px;
                background: linear-gradient(135deg, #fa8c16 0%, #ffa940 100%);
                color: white;
                border: none;
                border-radius: 6px;
                cursor: pointer;
                font-size: 14px;
                font-weight: 500;
              ">📥 抓取全部数据</button>
              <button id="sycm-market-rank-export" style="
                padding: 10px 24px;
                background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
                color: white;
                border: none;
                border-radius: 6px;
                cursor: pointer;
                font-size: 14px;
                font-weight: 500;
              ">📤 导出Excel</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('sycm-market-rank-close').addEventListener('click', () => {
      modal.remove();
    });

    document.getElementById('sycm-market-rank-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'sycm-market-rank-overlay') {
        modal.remove();
      }
    });

    document.getElementById('sycm-market-rank-collect').addEventListener('click', () => {
      this.showCollectModal();
    });

    document.getElementById('sycm-market-rank-export').addEventListener('click', () => {
      this.exportToExcel(data);
    });
  },

  /**
   * 获取当前选中的榜单类型
   */
  getSelectedRankType() {
    const rankTypeContainer = document.querySelector('.option-item');
    if (rankTypeContainer) {
      const titleEl = rankTypeContainer.querySelector('.option-title');
      if (titleEl && titleEl.textContent.includes('榜单类型')) {
        const checkedLabel = rankTypeContainer.querySelector('.ant-radio-wrapper-checked, .ant-radio-checked');
        if (checkedLabel) {
          const textSpan = checkedLabel.closest('.ant-radio-wrapper')?.querySelector('span:not(.ant-radio)');
          if (textSpan) {
            let text = textSpan.textContent?.trim();
            text = text.replace(/New/g, '').trim();
            if (text) return text;
          }
        }
      }
    }

    const allRadios = document.querySelectorAll('.ant-radio-input[value]');
    for (const radio of allRadios) {
      if (radio.checked) {
        const value = radio.value;
        const valueMap = {
          'gmv': '交易总量',
          'growth': '交易增速'
        };
        if (valueMap[value]) {
          return valueMap[value];
        }

        const label = radio.closest('.ant-radio-wrapper');
        if (label) {
          let text = label.textContent?.trim().replace(/New/g, '').trim();
          if (text) return text;
        }
      }
    }

    return '';
  },

  /**
   * 获取当前类目信息
   */
  getCurrentCategory() {
    const result = { name: '', path: '', level: 1 };

    try {
      const shortNameEl = document.querySelector('.item-cate .short-name, .common-picker-header .short-name');
      if (shortNameEl) {
        const text = shortNameEl.textContent?.trim();
        if (text) {
          const cleanText = text.replace(/^\s+/, '');
          const parts = cleanText.split(/\s*[>＞]\s*/).filter(p => p);
          if (parts.length > 0) {
            result.name = parts[parts.length - 1];
            result.path = parts.join('>');
            result.level = parts.length;
            return result;
          }
        }
      }

      const pickerHeader = document.querySelector('.common-picker-header[title]');
      if (pickerHeader) {
        const title = pickerHeader.getAttribute('title')?.trim();
        if (title) {
          const parts = title.split(/\s*[>＞]\s*/).filter(p => p);
          if (parts.length > 0) {
            result.name = parts[parts.length - 1];
            result.path = parts.join('>');
            result.level = parts.length;
            return result;
          }
        }
      }
    } catch (e) {
      console.error('[MarketRank-Product] 获取类目信息失败:', e);
    }

    return result;
  },

  /**
   * 获取统计时间
   */
  getStatDate() {
    try {
      const datePickerEl = document.querySelector('.oui-date-picker-current-date, .item-date .oui-date-picker-menu-v2');
      if (datePickerEl) {
        const text = datePickerEl.textContent?.trim();
        const match = text.match(/统计时间\s*(\d{4}-\d{2}-\d{2})/);
        if (match) {
          return match[1];
        }
      }

      const allElements = document.querySelectorAll('.item-date, .oui-date-picker, [class*="date"]');
      for (const el of allElements) {
        const text = el.textContent?.trim();
        if (text && text.includes('统计时间')) {
          const match = text.match(/(\d{4}-\d{2}-\d{2})/);
          if (match) {
            return match[1];
          }
        }
      }
    } catch (e) {
      console.error('[MarketRank-Product] 获取统计时间失败:', e);
    }

    return new Date().toISOString().slice(0, 10);
  },

  /**
   * 导出数据到Excel
   */
  exportToExcel(data) {
    if (typeof XLSX === 'undefined') {
      alert('Excel库未加载');
      return;
    }

    const hasPayBuyer = data.some(item => item.payBuyerCount);
    const hasUv = data.some(item => item.uv);
    const hasSearchUv = data.some(item => item.searchUv);
    const hasCart = data.some(item => item.cartBuyerCount);
    const hasCollect = data.some(item => item.collectBuyerCount);
    const hasKeywords = data.some(item => item.keywords);
    const hasPageNum = data.some(item => item.pageNum);
    const hasRefundRate = data.some(item => item.refundRate);
    const hasHighlight = data.some(item => item.highlight);

    const exportData = data.map(item => {
      const row = {
        '排名': item.rank || '',
        '商品ID': item.productId || '',
        '商品标题': item.productTitle || '',
        '商品链接': item.productUrl || '',
        '店铺名称': item.shopName || ''
      };

      if (hasKeywords) row['商品关键词'] = item.keywords || '';
      if (hasPayBuyer) row['支付买家数'] = item.payBuyerCount || '';
      if (hasUv) row['访客数'] = item.uv || '';
      if (hasSearchUv) row['搜索访客'] = item.searchUv || '';
      if (hasCart) row['加购人数'] = item.cartBuyerCount || '';
      if (hasCollect) row['收藏人数'] = item.collectBuyerCount || '';
      if (hasPageNum) row['页码'] = item.pageNum || '';
      if (hasRefundRate) row['退款率'] = item.refundRate || '';
      if (hasHighlight) row['商品亮点'] = item.highlight || '';

      return row;
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportData);

    const cols = [
      { wch: 8 },
      { wch: 15 },
      { wch: 40 },
      { wch: 40 },
      { wch: 25 }
    ];

    if (hasKeywords) cols.push({ wch: 25 });
    if (hasPayBuyer) cols.push({ wch: 15 });
    if (hasUv) cols.push({ wch: 15 });
    if (hasSearchUv) cols.push({ wch: 15 });
    if (hasCart) cols.push({ wch: 15 });
    if (hasCollect) cols.push({ wch: 15 });
    if (hasPageNum) cols.push({ wch: 8 });
    if (hasRefundRate) cols.push({ wch: 12 });
    if (hasHighlight) cols.push({ wch: 30 });

    ws['!cols'] = cols;

    XLSX.utils.book_append_sheet(wb, ws, '商品排行');

    const rankType = this.getSelectedRankType();
    const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = rankType ? `${rankType}_商品排行_${timestamp}.xlsx` : `商品排行_${timestamp}.xlsx`;
    XLSX.writeFile(wb, filename);
  },

  /**
   * 上传数据
   */
  async uploadData(data) {
    const CONFIG = {
      apiUrl: 'https://your-website.com/api/v1/upload',
      apiKey: 'YOUR_API_KEY_HERE'
    };

    if (!CONFIG.apiUrl.includes('your-website.com')) {
      const category = this.getCurrentCategory();
      const statDate = this.getStatDate();

      const payload = {
        rankType: this.getSelectedRankType() || '商品排行',
        categoryName: category.name || '未知类目',
        categoryPath: category.path || category.name || '未知类目',
        categoryLevel: category.level || 1,
        crawlDate: statDate,
        totalCount: data.length,
        type: 'product',
        products: data
      };

      console.log('[MarketRank-Product] 准备上传数据:', payload);

      try {
        alert('数据已准备好，请配置API地址后上传');
      } catch (err) {
        console.error('[MarketRank-Product] 上传失败:', err);
        alert('上传失败，请检查网络连接和API配置');
      }
    } else {
      alert('请先配置网站API地址！');
    }
  }
};

console.log('[MarketRank] 商品排行模块已加载');
