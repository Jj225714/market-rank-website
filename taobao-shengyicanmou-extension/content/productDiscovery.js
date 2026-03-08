/**
 * 商品发现弹窗功能模块
 * 处理"商品发现"弹窗的数据提取和展示
 */

// 商品发现相关函数挂载到全局，方便 content.js 调用
window.ProductDiscovery = {
  /**
   * 在"商品发现"弹窗标题后添加按钮
   */
  addButton() {
    try {
      if (document.getElementById('sycm-view-data-btn-title')) {
        return;
      }

      const titleEl = document.querySelector('.ant-drawer-title');
      if (!titleEl) return;

      const titleText = titleEl.textContent || '';
      if (!titleText.includes('商品发现')) return;

      console.log('[ProductDiscovery] 找到商品发现标题:', titleText);

      const btn = document.createElement('button');
      btn.id = 'sycm-view-data-btn-title';
      btn.textContent = '👁️ 查看数据';
      btn.style.cssText = `
        margin-left: 12px;
        padding: 4px 12px;
        background: linear-gradient(135deg, #52c41a 0%, #73d13d 100%);
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        font-weight: 500;
        vertical-align: middle;
        z-index: 9999;
      `;

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        console.log('[ProductDiscovery] 标题查看数据按钮被点击');
        this.createModal();
      });

      titleEl.appendChild(btn);
      console.log('[ProductDiscovery] ✅ 已在商品发现标题后添加按钮');
    } catch (err) {
      console.error('[ProductDiscovery] 添加标题按钮失败:', err);
    }
  },

  /**
   * 获取商品发现弹窗内的表格数据
   */
  getTableData() {
    console.log('[ProductDiscovery] 开始查找弹窗和表格...');

    let drawer = document.querySelector('.ant-drawer-content, .ant-drawer-open');
    if (!drawer) {
      console.log('[ProductDiscovery] 未找到弹窗');
      return null;
    }

    const title = drawer.querySelector('.ant-drawer-title');
    if (!title || !title.textContent.includes('商品发现')) {
      console.log('[ProductDiscovery] 弹窗不是商品发现');
      return null;
    }

    console.log('[ProductDiscovery] 找到商品发现弹窗');

    let tbody = drawer.querySelector('.ant-table-tbody');
    if (!tbody) {
      const table = drawer.querySelector('table tbody');
      if (table) tbody = table;
    }

    if (!tbody) {
      console.error('[ProductDiscovery] 弹窗内未找到表格');
      return null;
    }

    const rows = tbody.querySelectorAll('tr.ant-table-row');
    console.log('[ProductDiscovery] 弹窗内找到行数:', rows.length);

    const data = [];
    rows.forEach((row) => {
      const rowData = window.ElementDetector.extractTableRowData(row);
      if (rowData.productId || rowData.productTitle) {
        data.push(rowData);
      }
    });

    return { tbody, rows, data };
  },

  /**
   * 创建商品发现弹窗的数据展示
   */
  createModal() {
    const existingModal = document.getElementById('sycm-data-modal');
    if (existingModal) existingModal.remove();

    const tableInfo = this.getTableData();
    if (!tableInfo || !tableInfo.data || tableInfo.data.length === 0) {
      alert('未找到商品数据，请确保已打开「商品发现」弹窗且表格已加载');
      return;
    }

    // 调用通用弹窗函数创建商品数据弹窗
    window.createDataModalFromData(tableInfo.data, '商品数据', 'product');
  }
};

console.log('[ProductDiscovery] 模块已加载');
