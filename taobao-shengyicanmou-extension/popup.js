// 全局状态
let isRunning = false;
let extractedData = [];

// DOM元素
const elements = {
  btnStart: document.getElementById('btnStart'),
  btnStop: document.getElementById('btnStop'),
  btnExport: document.getElementById('btnExport'),
  btnClear: document.getElementById('btnClear'),
  maxPages: document.getElementById('maxPages'),
  waitTime: document.getElementById('waitTime'),
  exportExcel: document.getElementById('exportExcel'),
  copyClipboard: document.getElementById('copyClipboard'),
  includeHeaders: document.getElementById('includeHeaders'),
  statusPanel: document.getElementById('statusPanel'),
  statusText: document.getElementById('statusText'),
  progressCurrent: document.getElementById('progressCurrent'),
  progressTotal: document.getElementById('progressTotal'),
  progressFill: document.getElementById('progressFill'),
  dataPreview: document.getElementById('dataPreview')
};

// 初始化
document.addEventListener('DOMContentLoaded', async () => {
  await loadSavedData();
  bindEvents();
  checkCurrentTab();
});

// 绑定事件
function bindEvents() {
  elements.btnStart.addEventListener('click', startExtraction);
  elements.btnStop.addEventListener('click', stopExtraction);
  elements.btnExport.addEventListener('click', exportData);
  elements.btnClear.addEventListener('click', clearData);
}

// 检查当前标签页
async function checkCurrentTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url.includes('sycm.taobao.com')) {
      showError('请在生意参谋页面使用此插件');
      elements.btnStart.disabled = true;
    }
  } catch (err) {
    console.error('检查标签页失败:', err);
  }
}

// 开始抓取
async function startExtraction() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.url.includes('sycm.taobao.com')) {
      showError('请在生意参谋页面使用此插件');
      return;
    }

    // 检查页面是否可访问
    try {
      await chrome.tabs.sendMessage(tab.id, { action: 'PING' });
    } catch {
      showError('无法访问页面，请刷新后重试');
      return;
    }

    const config = {
      maxPages: parseInt(elements.maxPages.value) || 5,
      waitTime: parseInt(elements.waitTime.value) || 2000
    };

    isRunning = true;
    updateUI();
    showStatus('正在初始化...', 0);

    const response = await chrome.tabs.sendMessage(tab.id, {
      action: 'START_EXTRACTION',
      config: config
    });

    if (!response || !response.success) {
      throw new Error(response?.error || '启动失败');
    }

  } catch (err) {
    console.error('开始抓取失败:', err);
    showError(err.message || '开始抓取失败');
    isRunning = false;
    updateUI();
  }
}

// 停止抓取
async function stopExtraction() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      await chrome.tabs.sendMessage(tab.id, { action: 'STOP_EXTRACTION' });
    }
  } catch (err) {
    console.error('停止抓取失败:', err);
  }

  isRunning = false;
  updateUI();
  showStatus('已停止', 0);
}

// 导出数据
async function exportData() {
  if (extractedData.length === 0) {
    showError('没有可导出的数据');
    return;
  }

  try {
    // 导出Excel
    if (elements.exportExcel.checked) {
      await exportToExcel(extractedData);
    }

    // 复制到剪贴板
    if (elements.copyClipboard.checked) {
      await copyToClipboard(extractedData);
    }

    showStatus('导出完成！', 100);
  } catch (err) {
    console.error('导出失败:', err);
    showError('导出失败: ' + err.message);
  }
}

// 清空数据
async function clearData() {
  if (extractedData.length > 0 && !confirm('确定要清空所有数据吗？')) {
    return;
  }

  extractedData = [];
  await chrome.storage.local.set({ extractedData: [] });

  elements.btnExport.disabled = true;
  elements.dataPreview.classList.add('hidden');
  elements.dataPreview.innerHTML = '';

  showStatus('数据已清空', 0);
  setTimeout(() => {
    elements.statusPanel.classList.remove('active');
  }, 1000);
}

// 导出Excel
async function exportToExcel(data) {
  // 确保XLSX库已加载
  if (typeof XLSX === 'undefined') {
    throw new Error('Excel库未加载，请刷新页面重试');
  }

  const headers = elements.includeHeaders.checked ? [
    '商品标题', '商品链接', '店铺名称', '价格', '销量', '类目', '提取时间'
  ] : [];

  const rows = data.map(item => [
    item.productTitle || '',
    item.productUrl || '',
    item.shopName || '',
    item.price || '',
    item.sales || '',
    item.category || '',
    item.extractTime || ''
  ]);

  const wsData = headers.length > 0 ? [headers, ...rows] : rows;
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // 设置列宽
  ws['!cols'] = [
    { wch: 40 },  // 商品标题
    { wch: 50 },  // 商品链接
    { wch: 20 },  // 店铺名称
    { wch: 10 },  // 价格
    { wch: 10 },  // 销量
    { wch: 15 },  // 类目
    { wch: 20 }   // 提取时间
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '产品发现数据');

  const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
  const filename = `产品发现数据_${timestamp}.xlsx`;

  // 使用chrome.downloads API下载
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);

  await chrome.downloads.download({
    url: url,
    filename: filename,
    saveAs: true
  });

  URL.revokeObjectURL(url);
}

// 复制到剪贴板
async function copyToClipboard(data) {
  const lines = data.map(item =>
    `${item.productTitle || ''}\t${item.productUrl || ''}\t${item.shopName || ''}`
  );

  const text = elements.includeHeaders.checked
    ? '商品标题\t商品链接\t店铺名称\n' + lines.join('\n')
    : lines.join('\n');

  await navigator.clipboard.writeText(text);

  // 显示提示
  const originalText = elements.btnExport.textContent;
  elements.btnExport.textContent = '✓ 已复制';
  setTimeout(() => {
    elements.btnExport.textContent = originalText;
  }, 1500);
}

// 更新UI状态
function updateUI() {
  elements.btnStart.classList.toggle('hidden', isRunning);
  elements.btnStop.classList.toggle('hidden', !isRunning);
  elements.maxPages.disabled = isRunning;
  elements.waitTime.disabled = isRunning;
}

// 显示状态
function showStatus(text, percent, current = 0, total = 0, count = 0) {
  elements.statusPanel.classList.remove('error');
  elements.statusPanel.classList.add('active');
  elements.statusText.textContent = text;
  elements.progressFill.style.width = percent + '%';
  elements.progressCurrent.textContent = current > 0 ? `第 ${current} 页` : '准备中';
  elements.progressTotal.textContent = count > 0 ? `共 ${count} 条数据` : '';
}

// 显示错误
function showError(text) {
  elements.statusPanel.classList.add('active', 'error');
  elements.statusText.textContent = text;
  elements.progressFill.style.width = '0%';
}

// 更新数据预览
function updateDataPreview(data) {
  if (data.length === 0) return;

  const previewData = data.slice(0, 5);
  const html = previewData.map(item => `
    <div class="data-preview-item">
      ${item.shopName || '未知店铺'} | ${item.productTitle?.slice(0, 20) || ''}...
    </div>
  `).join('');

  elements.dataPreview.innerHTML = html + (data.length > 5 ?
    `<div class="data-preview-item">...还有 ${data.length - 5} 条数据</div>` : '');
  elements.dataPreview.classList.remove('hidden');
}

// 加载保存的数据
async function loadSavedData() {
  try {
    const result = await chrome.storage.local.get(['extractedData']);
    if (result.extractedData && result.extractedData.length > 0) {
      extractedData = result.extractedData;
      elements.btnExport.disabled = false;
      showStatus(`已加载 ${extractedData.length} 条历史数据`, 100);
      updateDataPreview(extractedData);
    }
  } catch (err) {
    console.error('加载数据失败:', err);
  }
}

// 监听来自content script的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'PROGRESS_UPDATE':
      const { current, total, count, status } = message.data;
      const percent = total > 0 ? (current / total) * 100 : 0;
      showStatus(status, percent, current, total, count);
      break;

    case 'EXTRACTION_COMPLETE':
      isRunning = false;
      updateUI();
      extractedData = message.data || [];
      elements.btnExport.disabled = extractedData.length === 0;
      showStatus(`✓ 完成！共提取 ${extractedData.length} 条数据`, 100);
      updateDataPreview(extractedData);
      chrome.storage.local.set({ extractedData: extractedData });
      break;

    case 'EXTRACTION_ERROR':
      isRunning = false;
      updateUI();
      showError(message.error || '提取失败');
      break;

    case 'PAGE_DATA':
      // 实时更新预览
      if (message.data && message.data.length > 0) {
        updateDataPreview(message.data);
      }
      break;
  }
});
