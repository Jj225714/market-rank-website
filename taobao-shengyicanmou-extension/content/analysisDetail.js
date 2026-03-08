/**
 * 分析明细页面功能模块
 * 处理"分析明细"页面的数据提取和展示
 */

window.AnalysisDetail = {
  /**
   * 在"分析明细"后添加查看数据按钮
   */
  addButton() {
    try {
      if (document.getElementById('sycm-view-data-btn-detail')) {
        return;
      }

      const url = window.location.href;
      const isAnalysisPage = url.includes('class_analysis') ||
                            document.querySelector('.class_analysis_attribute_table') !== null;

      if (!isAnalysisPage) {
        return;
      }

      let targetContainer = null;
      const allElements = document.querySelectorAll('*');
      for (const el of allElements) {
        if (el.childNodes.length > 0) {
          for (const node of el.childNodes) {
            if (node.nodeType === Node.TEXT_NODE && node.textContent.includes('分析明细')) {
              targetContainer = el;
              break;
            }
          }
        }
        if (targetContainer) break;
      }

      if (!targetContainer) {
        const radioContainers = document.querySelectorAll('.low-radio-container, .ant-radio-group');
        for (const container of radioContainers) {
          const parent = container.parentElement;
          if (parent && parent.textContent.includes('分析明细')) {
            targetContainer = parent;
            break;
          }
        }
      }

      if (!targetContainer) return;

      const btn = document.createElement('button');
      btn.id = 'sycm-view-data-btn-detail';
      btn.textContent = '👁️ 查看数据';
      btn.style.cssText = `
        margin-left: 12px;
        padding: 4px 12px;
        background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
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
        this.createModal();
      });

      targetContainer.appendChild(btn);
      console.log('[AnalysisDetail] ✅ 已在"分析明细"页面添加按钮');
    } catch (err) {
      console.error('[AnalysisDetail] 添加按钮失败:', err);
    }
  },

  /**
   * 获取"分析明细"页面的数据
   */
  getTableData() {
    console.log('[AnalysisDetail] 开始获取分析明细页面数据...');

    const tableContainer = document.querySelector('.class_analysis_attribute_table') ||
                          document.querySelector('[class*="class_analysis_attribute"]') ||
                          document.querySelector('[card-uid*="分析明细"]');

    let tbody = null;
    if (tableContainer) {
      tbody = tableContainer.querySelector('.ant-table-tbody') ||
              tableContainer.querySelector('table tbody');
    }

    if (!tbody) {
      tbody = document.querySelector('.ant-table-tbody');
    }

    if (!tbody) {
      console.error('[AnalysisDetail] 未找到分析明细页面的表格');
      return null;
    }

    console.log('[AnalysisDetail] 找到分析明细表格');

    const rows = tbody.querySelectorAll('tr.ant-table-row');
    console.log('[AnalysisDetail] 分析明细页面找到行数:', rows.length);

    if (rows.length === 0) {
      console.error('[AnalysisDetail] 表格中没有数据行');
      return null;
    }

    const data = [];
    rows.forEach((row, index) => {
      const rowData = this.extractRow(row, index);
      if (rowData.brandName) {
        data.push(rowData);
      }
    });

    console.log('[AnalysisDetail] 分析明细页面提取完成，共', data.length, '条数据');
    return { tbody, rows, data };
  },

  /**
   * 提取分析明细页面的一行数据
   */
  extractRow(row, index) {
    const result = {
      index: index + 1,
      brandName: '',
      payBuyerCount: '',
      payAmountRate: '',
      payAmountGrowth: '',
      dynamicSaleRate: ''
    };

    const cells = row.querySelectorAll('td');
    if (cells.length === 0) return result;

    const firstCell = cells[0];
    const brandDiv = firstCell.querySelector('div');
    result.brandName = brandDiv ? brandDiv.textContent?.trim() : firstCell.textContent?.trim();

    if (cells.length >= 2) {
      const cell = cells[1];
      const valueEl = cell.querySelector('.alife-dt-card-common-table-sortable-value span');
      result.payBuyerCount = valueEl ? valueEl.textContent?.trim() : cell.textContent?.trim();
    }

    if (cells.length >= 3) {
      const cell = cells[2];
      const valueEl = cell.querySelector('.alife-dt-card-common-table-sortable-value span');
      result.payAmountRate = valueEl ? valueEl.textContent?.trim() : cell.textContent?.trim();
    }

    if (cells.length >= 4) {
      const cell = cells[3];
      const valueEl = cell.querySelector('.alife-dt-card-common-table-sortable-value span');
      result.payAmountGrowth = valueEl ? valueEl.textContent?.trim() : cell.textContent?.trim();
    }

    if (cells.length >= 5) {
      const cell = cells[4];
      const valueEl = cell.querySelector('.alife-dt-card-common-table-sortable-value span');
      result.dynamicSaleRate = valueEl ? valueEl.textContent?.trim() : cell.textContent?.trim();
    }

    return result;
  },

  /**
   * 创建分析明细页面的数据展示弹窗
   */
  createModal() {
    const existingModal = document.getElementById('sycm-data-modal');
    if (existingModal) existingModal.remove();

    const tableInfo = this.getTableData();
    if (!tableInfo || !tableInfo.data || tableInfo.data.length === 0) {
      alert('未找到分析明细页面的数据，请确保页面已加载完成');
      return;
    }

    window.createDataModalFromData(tableInfo.data, '分析明细数据', 'analysis');
  }
};

console.log('[AnalysisDetail] 模块已加载');
