/**
 * Content Script 主入口
 * 加载各功能模块并初始化
 */

// 简化的 XLSX 实现
if (typeof window.XLSX === 'undefined') {
  window.XLSX = {
    utils: {
      aoa_to_sheet: function(data) { return { data: data }; },
      json_to_sheet: function(data) {
        if (!data || data.length === 0) return { data: [] };
        var keys = Object.keys(data[0]);
        var rows = data.map(function(row) {
          return keys.map(function(k) { return row[k]; });
        });
        rows.unshift(keys);
        return { data: rows };
      },
      book_new: function() { return { Sheets: {}, SheetNames: [] }; },
      book_append_sheet: function(wb, ws, name) {
        wb.Sheets[name] = ws;
        wb.SheetNames.push(name);
      }
    },
    writeFile: function(wb, filename) {
      var sheetName = wb.SheetNames[0];
      var sheet = wb.Sheets[sheetName];
      if (!sheet || !sheet.data) { console.error('No data'); return; }
      var csv = '';
      sheet.data.forEach(function(row) {
        csv += row.map(function(cell) {
          return '"' + String(cell || '').replace(/"/g, '""') + '"';
        }).join(',') + '\n';
      });
      var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      var link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename.replace('.xlsx', '.csv');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };
}

(function() {
  'use strict';

  console.log('[Content] 产品发现助手已加载');

  // 初始化
  function init() {
    console.log('[Content] 初始化...');

    // 定期检查两个功能模块的按钮
    observeAndAddButtons();

    console.log('[Content] 初始化完成');
  }

  /**
   * 定期检查并添加按钮
   */
  function observeAndAddButtons() {
    // 立即检查一次
    addAllButtons();

    // 定时检查
    const checkInterval = setInterval(() => {
      addAllButtons();
    }, 1000);

    // DOM变化监听
    const observer = new MutationObserver(() => {
      addAllButtons();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // 10分钟后停止
    setTimeout(() => {
      clearInterval(checkInterval);
      observer.disconnect();
    }, 600000);
  }

  /**
   * 添加所有按钮
   */
  function addAllButtons() {
    // 商品发现弹窗按钮
    if (window.ProductDiscovery) {
      window.ProductDiscovery.addButton();
    }

    // 分析明细页面按钮
    if (window.AnalysisDetail) {
      window.AnalysisDetail.addButton();
    }

    // 商品排行页面按钮
    if (window.MarketRank) {
      window.MarketRank.addButton();
    }
  }

  /**
   * 为弹窗中的商品批量获取店铺名
   * @param {Array} data - 商品数据数组
   */
  function fetchShopNamesForModal(data) {
    if (!window.Utils) return;

    // 找出没有店铺名的商品
    const itemsWithoutShopName = data.filter(item => !item.shopName && item.productUrl);
    if (itemsWithoutShopName.length === 0) return;

    console.log('[Content] 开始获取店铺名，共', itemsWithoutShopName.length, '个商品');

    // 逐个获取店铺名（限制并发）
    let index = 0;
    const batchSize = 3; // 每批3个

    async function fetchBatch() {
      const batch = itemsWithoutShopName.slice(index, index + batchSize);
      if (batch.length === 0) return;

      const promises = batch.map(async (item) => {
        try {
          const shopName = await window.Utils.fetchShopName(item.productUrl);
          if (shopName) {
            item.shopName = shopName;
            // 更新表格中的店铺名显示
            updateShopNameInModal(item.productId, shopName);
          }
        } catch (e) {
          console.error('[Content] 获取店铺名失败:', e);
        }
      });

      await Promise.all(promises);
      index += batchSize;

      // 延迟后继续下一批
      if (index < itemsWithoutShopName.length) {
        setTimeout(fetchBatch, 500);
      } else {
        console.log('[Content] 店铺名获取完成');
      }
    }

    fetchBatch();
  }

  /**
   * 更新弹窗中指定商品的店铺名显示
   * @param {string} productId - 商品ID
   * @param {string} shopName - 店铺名
   */
  function updateShopNameInModal(productId, shopName) {
    const cell = document.querySelector(`td[data-product-id="${productId}"]`);
    if (cell) {
      cell.innerHTML = `<span style="color: #52c41a;">${shopName}</span>`;
    }
  }

  /**
   * 通用弹窗创建函数
   * @param {Array} data - 数据数组
   * @param {string} title - 弹窗标题
   * @param {string} type - 'product' 或 'analysis'
   */
  window.createDataModalFromData = function(data, title, type) {
    console.log('[Content] 创建弹窗，类型:', type, '数据条数:', data.length);

    const existingModal = document.getElementById('sycm-data-modal');
    if (existingModal) existingModal.remove();

    const isAnalysis = type === 'analysis';

    // 生成表格内容
    let tableHeaders = '';
    let tableRows = '';

    if (isAnalysis) {
      tableHeaders = `
        <tr>
          <th style="padding: 12px; text-align: center; border-bottom: 1px solid #e8e8e8; width: 60px;">序号</th>
          <th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8;">品牌名/属性值</th>
          <th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8;">支付买家数</th>
          <th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8;">支付金额占比</th>
          <th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8;">支付金额环比增速</th>
          <th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8;">动销商品环比增速</th>
        </tr>
      `;
      tableRows = data.map((item, index) => `
        <tr style="border-bottom: 1px solid #f0f0f0;" data-index="${index}">
          <td style="padding: 8px 12px; text-align: center;">${item.index || index + 1}</td>
          <td style="padding: 8px 12px; font-weight: 500;">${item.brandName || '-'}</td>
          <td style="padding: 8px 12px; text-align: right; color: #666;">${item.payBuyerCount || '-'}</td>
          <td style="padding: 8px 12px; text-align: right; color: #1890ff;">${item.payAmountRate || '-'}</td>
          <td style="padding: 8px 12px; text-align: right; color: ${item.payAmountGrowth && item.payAmountGrowth.includes('-') ? '#52c41a' : '#ff4d4f'};">${item.payAmountGrowth || '-'}</td>
          <td style="padding: 8px 12px; text-align: right; color: #666;">${item.dynamicSaleRate || '-'}</td>
        </tr>
      `).join('');
    } else {
      tableHeaders = `
        <tr>
          <th style="padding: 12px; text-align: center; border-bottom: 1px solid #e8e8e8; width: 50px;">序号</th>
          <th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8; width: 60px;">图片</th>
          <th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8;">商品标题</th>
          <th style="padding: 12px; text-align: center; border-bottom: 1px solid #e8e8e8; width: 120px;">商品ID</th>
          <th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8; width: 100px;">支付单量</th>
          <th style="padding: 12px; text-align: right; border-bottom: 1px solid #e8e8e8; width: 100px;">件单价</th>
          <th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8; width: 150px;">店铺名</th>
        </tr>
      `;
      tableRows = data.map((item, index) => `
        <tr style="border-bottom: 1px solid #f0f0f0;" data-index="${index}">
          <td style="padding: 8px 12px; text-align: center; color: #999;">${index + 1}</td>
          <td style="padding: 8px 12px;">
            ${item.productImage ? `<img src="${item.productImage}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 4px; border: 1px solid #e8e8e8;">` : '-'}
          </td>
          <td style="padding: 8px 12px; max-width: 300px;">
            <div style="overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 1.4;">${item.productTitle || '-'}</div>
          </td>
          <td style="padding: 8px 12px; text-align: center;">
            <a href="${item.productUrl}" target="_blank" style="color: #ff6b00; text-decoration: none; font-weight: 500;">${item.productId}</a>
          </td>
          <td style="padding: 8px 12px; text-align: right; color: #666;">${item.payOrderVolume || item.sales || '-'}</td>
          <td style="padding: 8px 12px; text-align: right; color: #ff6b00; font-weight: 500;">${item.perItemPrice || item.price || '-'}</td>
          <td style="padding: 8px 12px;" class="shop-name-cell" data-product-url="${item.productUrl}" data-product-id="${item.productId}">
            ${item.shopName ? `<span style="color: #52c41a;">${item.shopName}</span>` : `<span style="color: #999;">-</span>`}
          </td>
        </tr>
      `).join('');
    }

    const modal = document.createElement('div');
    modal.id = 'sycm-data-modal';
    modal.innerHTML = `
      <div id="sycm-modal-overlay" style="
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
        <div id="sycm-modal-content" style="
          background: white;
          border-radius: 12px;
          width: 90%;
          max-width: 1200px;
          max-height: 85vh;
          display: flex;
          flex-direction: column;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        ">
          <div style="
            padding: 20px 24px;
            border-bottom: 1px solid #e8e8e8;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: linear-gradient(135deg, #ff6b00 0%, #ff8533 100%);
            border-radius: 12px 12px 0 0;
          ">
            <h2 style="margin: 0; color: white; font-size: 18px;">📊 ${title || '数据'} (${data.length}条)</h2>
            <div style="display: flex; gap: 10px;">
              <button id="sycm-export-btn" style="
                padding: 8px 16px;
                background: white;
                color: #ff6b00;
                border: none;
                border-radius: 6px;
                cursor: pointer;
                font-weight: 500;
              ">导出Excel</button>
              <button id="sycm-close-btn" style="
                padding: 8px 16px;
                background: rgba(255,255,255,0.2);
                color: white;
                border: none;
                border-radius: 6px;
                cursor: pointer;
                font-size: 18px;
              ">✕</button>
            </div>
          </div>

          <div style="flex: 1; overflow: auto; padding: 0;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <thead style="position: sticky; top: 0; background: #fafafa; z-index: 10;">
                ${tableHeaders}
              </thead>
              <tbody>${tableRows}</tbody>
            </table>
          </div>

          <div style="
            padding: 12px 24px;
            border-top: 1px solid #e8e8e8;
            background: #fafafa;
            border-radius: 0 0 12px 12px;
            font-size: 12px;
            color: #666;
          ">
            ${isAnalysis
              ? '💡 分析明细数据：包含品牌名、支付买家数、支付金额占比等指标'
              : '💡 商品发现数据：包含商品信息、支付单量、件单价等数据'
            }
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // 自动获取店铺名
    if (window.Utils && type === 'product') {
      fetchShopNamesForModal(data);
    }

    // 绑定事件
    document.getElementById('sycm-close-btn').addEventListener('click', () => {
      modal.remove();
    });

    document.getElementById('sycm-modal-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'sycm-modal-overlay') {
        modal.remove();
      }
    });

    document.getElementById('sycm-export-btn').addEventListener('click', () => {
      if (window.Utils) {
        window.Utils.exportToExcel(data);
      }
    });
  };

  // 调试工具
  window.SYCMHelper = {
    detect() {
      console.log('[SYCMHelper] 页面信息:', {
        url: location.href,
        pathname: location.pathname
      });
    },

    openProductModal() {
      if (window.ProductDiscovery) {
        window.ProductDiscovery.createModal();
      }
    },

    openAnalysisModal() {
      if (window.AnalysisDetail) {
        window.AnalysisDetail.createModal();
      }
    },

    addButtons() {
      addAllButtons();
    }
  };

  // 页面加载完成后初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  console.log('[Content] 模块加载完成，可用模块:', {
    ProductDiscovery: !!window.ProductDiscovery,
    AnalysisDetail: !!window.AnalysisDetail,
    MarketRank: !!window.MarketRank,
    Utils: !!window.Utils,
    ElementDetector: !!window.ElementDetector
  });

})();
